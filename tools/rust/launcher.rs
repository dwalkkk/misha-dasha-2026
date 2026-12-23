//! Loopback-only static game launcher. Browser and saves stay on the original origin.
use axum::{
    Router,
    body::Body,
    extract::{Request, State},
    http::{HeaderValue, Method, StatusCode, header},
    response::{IntoResponse, Response},
};
use percent_encoding::percent_decode_str;
use serde_json::{Value, json};
use std::{
    env, fs,
    io::{Read, Write},
    net::{Ipv4Addr, SocketAddr, TcpStream},
    path::{Path, PathBuf},
    sync::Arc,
    time::Duration,
};
use tokio::io::{AsyncReadExt, AsyncSeekExt};
use tokio_util::io::ReaderStream;

const PREFIX: &str = "/misha-dasha-2026";
const PORT: u16 = 8104;
type Result<T> = std::result::Result<T, Box<dyn std::error::Error + Send + Sync>>;

#[derive(Clone)]
struct Game {
    root: PathBuf,
    port: u16,
}

fn parse_build(html: &[u8]) -> Result<String> {
    let html = std::str::from_utf8(html)?;
    for tag in html.split("<script").skip(1) {
        let start = tag.split('>').next().unwrap_or_default();
        if let Some(value) = start.trim_start().strip_prefix("src=\"app.js?v=")
            && let Some((version, _)) = value.split_once('"')
            && !version.is_empty()
            && version
                .bytes()
                .all(|c| c.is_ascii_alphanumeric() || b"._-".contains(&c))
        {
            return Ok(version.to_owned());
        }
    }
    Err("Cannot identify the app build in index.html".into())
}

fn current_build(root: &Path) -> Result<String> {
    parse_build(&fs::read(root.join("index.html"))?)
}

fn clean_root(path: &Path) -> Result<PathBuf> {
    Ok(path.canonicalize()?)
}

fn marker_root(path: &Path) -> String {
    let name = path.to_string_lossy();
    // Windows canonical paths use an extended-length prefix. Keep markers
    // compatible with the previous Python launcher and normal Windows paths.
    if let Some(unc) = name.strip_prefix(r"\\?\UNC\") {
        format!(r"\\{unc}")
    } else {
        name.strip_prefix(r"\\?\").unwrap_or(&name).to_owned()
    }
}

fn allowed_components(parts: &[&str]) -> bool {
    if parts.is_empty()
        || parts.iter().any(|p| {
            p.is_empty()
                || p.starts_with('.')
                || p.ends_with('.')
                || p.ends_with(' ')
                || p.contains(['\\', ':', '\0', '%', '/', '?', '#'])
                || p.chars().any(|c| c.is_control())
        })
    {
        return false;
    }
    let extension = parts
        .last()
        .unwrap()
        .rsplit_once('.')
        .map(|(_, x)| x.to_ascii_lowercase());
    let ext = extension.as_deref().unwrap_or("");
    match (parts[0], parts.len()) {
        (_, 1) => matches!(
            ext,
            "html" | "css" | "js" | "json" | "webmanifest" | "ico" | "png" | "svg"
        ),
        ("admin", _) => matches!(ext, "html" | "js" | "css" | "json" | "png" | "svg"),
        ("fonts", _) => matches!(ext, "ttf" | "otf" | "woff" | "woff2"),
        ("media", _) => {
            !matches!(parts.get(1), Some(&"references"))
                && matches!(
                    ext,
                    "png"
                        | "jpg"
                        | "jpeg"
                        | "webp"
                        | "gif"
                        | "svg"
                        | "ico"
                        | "mp4"
                        | "webm"
                        | "mp3"
                        | "m4a"
                        | "wav"
                        | "ogg"
                        | "aac"
                        | "flac"
                        | "js"
                        | "json"
                        | "css"
                        | "ttf"
                        | "woff"
                        | "woff2"
                )
        }
        _ => false,
    }
}

// Decode once; never allow drive letters, escaped separators, ADS or
// navigation segments. Check canonical destination as well (junctions/symlinks).
fn resolve_asset(root: &Path, path: &str) -> Option<PathBuf> {
    let path = path
        .strip_prefix(PREFIX)
        .filter(|p| p.starts_with('/'))
        .unwrap_or(path);
    let path = path.strip_prefix('/')?;
    if path.to_ascii_lowercase().contains("%2f") || path.to_ascii_lowercase().contains("%5c") {
        return None;
    }
    let decoded = percent_decode_str(path).decode_utf8().ok()?;
    let logical = match decoded.as_ref() {
        "" => "index.html",
        "admin/" => "admin/index.html",
        other => other,
    };
    let parts: Vec<_> = logical.split('/').collect();
    if !allowed_components(&parts) {
        return None;
    }
    let candidate = root.join(parts.iter().collect::<PathBuf>());
    let actual = candidate.canonicalize().ok()?;
    let relative = actual.strip_prefix(root).ok()?;
    let canonical_parts: Vec<_> = relative.iter().map(|x| x.to_str()).collect::<Option<_>>()?;
    if !allowed_components(&canonical_parts) || !actual.is_file() {
        return None;
    }
    Some(actual)
}

fn mime(path: &Path) -> &'static str {
    match path
        .extension()
        .and_then(|x| x.to_str())
        .unwrap_or_default()
        .to_ascii_lowercase()
        .as_str()
    {
        "html" => "text/html; charset=utf-8",
        "css" => "text/css; charset=utf-8",
        "js" => "text/javascript; charset=utf-8",
        "json" if path.file_name().and_then(|x| x.to_str()) == Some("manifest.json") => {
            "application/manifest+json"
        }
        "json" => "application/json",
        "webmanifest" => "application/manifest+json",
        "ttf" => "font/ttf",
        "otf" => "font/otf",
        "woff" => "font/woff",
        "woff2" => "font/woff2",
        "png" => "image/png",
        "jpg" | "jpeg" => "image/jpeg",
        "webp" => "image/webp",
        "gif" => "image/gif",
        "svg" => "image/svg+xml",
        "ico" => "image/x-icon",
        "mp4" => "video/mp4",
        "webm" => "video/webm",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "wav" => "audio/wav",
        "ogg" => "audio/ogg",
        "aac" => "audio/aac",
        "flac" => "audio/flac",
        _ => "application/octet-stream",
    }
}

fn byte_range(range: &str, len: u64) -> Option<(u64, u64)> {
    let (a, b) = range.strip_prefix("bytes=")?.split_once('-')?;
    if len == 0 {
        return None;
    }
    if a.is_empty() {
        let suffix: u64 = b.parse().ok()?;
        return (suffix > 0).then_some((len.saturating_sub(suffix), len - 1));
    }
    let start: u64 = a.parse().ok()?;
    let end = if b.is_empty() {
        len - 1
    } else {
        b.parse::<u64>().ok()?.min(len - 1)
    };
    (start <= end && start < len).then_some((start, end))
}

fn secured(mut response: Response) -> Response {
    let h = response.headers_mut();
    for (name, value) in [
        ("x-frame-options", "SAMEORIGIN"),
        ("content-security-policy", "frame-ancestors 'self'"),
        ("x-content-type-options", "nosniff"),
        ("cache-control", "no-store"),
        ("referrer-policy", "no-referrer"),
    ] {
        h.insert(name, HeaderValue::from_static(value));
    }
    response
}

fn reply(status: StatusCode, body: impl IntoResponse) -> Response {
    secured((status, body).into_response())
}

async fn route(State(game): State<Arc<Game>>, req: Request) -> Response {
    if req.method() != Method::GET && req.method() != Method::HEAD {
        return reply(StatusCode::METHOD_NOT_ALLOWED, "GET and HEAD only");
    }
    let host = req
        .headers()
        .get(header::HOST)
        .and_then(|v| v.to_str().ok())
        .unwrap_or("");
    if host != format!("127.0.0.1:{}", game.port) && host != format!("localhost:{}", game.port) {
        return reply(StatusCode::FORBIDDEN, "Local game host only");
    }
    let path = req.uri().path();
    let head = req.method() == Method::HEAD;
    if path == "/__dot_build__" {
        return match current_build(&game.root) {
            Ok(build) => {
                let payload = json!({"build":build,"root":marker_root(&game.root)}).to_string();
                secured(
                    Response::builder()
                        .header(header::CONTENT_TYPE, "application/json")
                        .header(header::CONTENT_LENGTH, payload.len().to_string())
                        .body(if head {
                            Body::empty()
                        } else {
                            Body::from(payload)
                        })
                        .unwrap(),
                )
            }
            Err(_) => reply(
                StatusCode::SERVICE_UNAVAILABLE,
                "Game entry page is being updated",
            ),
        };
    }
    if matches!(path, "/admin" | "/misha-dasha-2026/admin" | PREFIX) {
        let query = req
            .uri()
            .query()
            .map(|q| format!("?{q}"))
            .unwrap_or_default();
        return secured(
            Response::builder()
                .status(StatusCode::PERMANENT_REDIRECT)
                .header(header::LOCATION, format!("{path}/{query}"))
                .body(Body::empty())
                .unwrap(),
        );
    }
    let Some(file_path) = resolve_asset(&game.root, path) else {
        return reply(StatusCode::NOT_FOUND, "Not found");
    };
    let Ok(mut file) = tokio::fs::File::open(&file_path).await else {
        return reply(StatusCode::NOT_FOUND, "Not found");
    };
    let Ok(metadata) = file.metadata().await else {
        return reply(StatusCode::NOT_FOUND, "Not found");
    };
    let len = metadata.len();
    let mut res = Response::builder()
        .header(header::CONTENT_TYPE, mime(&file_path))
        .header(header::ACCEPT_RANGES, "bytes");

    let count = if let Some(value) = req
        .headers()
        .get(header::RANGE)
        .filter(|_| !head && !req.headers().contains_key(header::IF_RANGE))
    {
        let Some((start, end)) = value.to_str().ok().and_then(|s| byte_range(s, len)) else {
            return secured(
                res.status(StatusCode::RANGE_NOT_SATISFIABLE)
                    .header(header::CONTENT_RANGE, format!("bytes */{len}"))
                    .header(header::CONTENT_LENGTH, "0")
                    .body(Body::empty())
                    .unwrap(),
            );
        };
        if file.seek(std::io::SeekFrom::Start(start)).await.is_err() {
            return reply(StatusCode::INTERNAL_SERVER_ERROR, "Read error");
        }
        res = res
            .status(StatusCode::PARTIAL_CONTENT)
            .header(header::CONTENT_RANGE, format!("bytes {start}-{end}/{len}"));
        end - start + 1
    } else {
        len
    };
    secured(
        res.header(header::CONTENT_LENGTH, count.to_string())
            .body(if head {
                Body::empty()
            } else {
                Body::from_stream(ReaderStream::new(file.take(count)))
            })
            .unwrap(),
    )
}

// A direct loopback HTTP request, no proxy, cookies, redirect, or remote host.
// Bound response size and timeout; this is only used to recognize an existing server.
fn fetch(port: u16, path: &str, ceiling: u64) -> Result<Vec<u8>> {
    let address = SocketAddr::from((Ipv4Addr::LOCALHOST, port));
    let timeout = Duration::from_secs(2);
    let mut stream = TcpStream::connect_timeout(&address, timeout)?;
    stream.set_read_timeout(Some(timeout))?;
    stream.set_write_timeout(Some(timeout))?;
    write!(
        stream,
        "GET {path} HTTP/1.0\r\nHost: 127.0.0.1:{port}\r\nConnection: close\r\n\r\n"
    )?;
    let mut raw = Vec::new();
    stream.take(ceiling + 1).read_to_end(&mut raw)?;
    if raw.len() as u64 > ceiling {
        return Err("Existing server reply too large".into());
    }
    let boundary = raw
        .windows(4)
        .position(|s| s == b"\r\n\r\n")
        .ok_or("Malformed HTTP response")?;
    let status = std::str::from_utf8(&raw[..boundary])?
        .lines()
        .next()
        .unwrap_or_default();
    if status.split_whitespace().nth(1) != Some("200") {
        return Err("Existing server not ready".into());
    }
    Ok(raw[boundary + 4..].to_vec())
}

fn same_checkout(game: &Game, build: &str) -> Result<bool> {
    let value: Value = serde_json::from_slice(&fetch(game.port, "/__dot_build__", 16384)?)?;
    let Some(root) = value.get("root").and_then(Value::as_str) else {
        return Ok(false);
    };
    if clean_root(Path::new(root))? != game.root {
        return Ok(false);
    }
    Ok(parse_build(&fetch(
        game.port,
        &format!("/?build={build}"),
        8 * 1024 * 1024,
    )?)? == build)
}

fn arguments() -> Result<(bool, u16)> {
    let mut no_browser = false;
    let mut port = PORT;
    let mut args = env::args().skip(1);
    while let Some(arg) = args.next() {
        match arg.as_str() {
            "--no-browser" => no_browser = true,
            "--port" => {
                port = args.next().ok_or("Missing --port value")?.parse()?;
                if port == 0 {
                    return Err("Port must be nonzero".into());
                }
            }
            "--help" | "-h" => {
                println!(
                    "md-game [--no-browser] [--port 8104]\nRun from the existing game's root folder."
                );
                std::process::exit(0);
            }
            _ => return Err(format!("Unknown option: {arg}").into()),
        }
    }
    Ok((no_browser, port))
}

async fn run() -> Result<()> {
    let (no_browser, port) = arguments()?;
    let game = Arc::new(Game {
        root: clean_root(&env::current_dir()?)?,
        port,
    });
    let build = current_build(&game.root)?;
    let url = format!("http://127.0.0.1:{port}/?build={build}");
    let listener = match tokio::net::TcpListener::bind((Ipv4Addr::LOCALHOST, port)).await {
        Ok(listener) => listener,
        Err(_) => {
            if !same_checkout(&game, &build).unwrap_or(false) {
                return Err(format!("Port {port} already belongs to another or older server. Close that server and start this file again.").into());
            }
            println!("Already running: {url}");
            if !no_browser {
                webbrowser::open(&url)?;
            }
            return Ok(());
        }
    };
    println!("Local game: {url}  |  {}", marker_root(&game.root));
    if !no_browser {
        // A browser failure doesn't stop a working local server.
        if let Err(e) = webbrowser::open(&url) {
            eprintln!("Open this URL in your browser: {url} ({e})");
        }
    }
    axum::serve(listener, Router::new().fallback(route).with_state(game))
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await?;
    Ok(())
}

#[tokio::main]
async fn main() {
    if let Err(e) = run().await {
        eprintln!("{e}");
        std::process::exit(1);
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn builds_and_ranges() {
        assert_eq!(
            parse_build(b"<script src=\"app.js?v=126\"></script>").unwrap(),
            "126"
        );
        assert!(parse_build(b"<script src=\"app.js?v=evil?foo\"></script>").is_err());
        assert_eq!(byte_range("bytes=2-5", 10), Some((2, 5)));
        assert_eq!(byte_range("bytes=8-", 10), Some((8, 9)));
        assert_eq!(byte_range("bytes=-4", 10), Some((6, 9)));
        assert_eq!(byte_range("bytes=7-100", 10), Some((7, 9)));
        assert!(byte_range("bytes=10-", 10).is_none());
        assert!(byte_range("bytes=4-1", 10).is_none());
        assert!(byte_range("bytes=0-1,4-5", 10).is_none());
        assert!(byte_range("bytes=-0", 10).is_none());
    }
    #[test]
    fn path_rules() {
        let d = tempfile::tempdir().unwrap();
        let root = d.path().canonicalize().unwrap();
        fs::create_dir_all(root.join("media")).unwrap();
        fs::create_dir_all(root.join("admin")).unwrap();
        fs::create_dir_all(root.join(".git")).unwrap();
        for f in [
            "index.html",
            "admin/index.html",
            "media/a b.mp4",
            ".git/config",
            "secret.py",
        ] {
            fs::write(root.join(f), "x").unwrap();
        }
        assert!(resolve_asset(&root, "/").is_some());
        assert!(resolve_asset(&root, "/misha-dasha-2026/admin/").is_some());
        assert!(resolve_asset(&root, "/media/a%20b.mp4").is_some());
        for url in [
            "/.git/config",
            "/%2e%2e/index.html",
            "/media%2fa%20b.mp4",
            "/media/%5c..%5cindex.html",
            "/secret.py",
            "/media/",
            "//index.html",
            "/index.html:secret",
            "/media/%252e%252e/index.html",
        ] {
            assert!(resolve_asset(&root, url).is_none(), "{url}");
        }
    }
}
