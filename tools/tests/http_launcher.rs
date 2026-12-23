//! Exercise the actual Rust executable with isolated fixture checkout/processes.
use serde_json::Value;
use std::{
    fs,
    io::{Read, Write},
    net::{Ipv4Addr, SocketAddr, TcpListener, TcpStream},
    path::Path,
    process::{Child, Command, Stdio},
    thread,
    time::{Duration, Instant},
};

struct ChildGuard(Child);
impl Drop for ChildGuard {
    fn drop(&mut self) {
        let _ = self.0.kill();
        let _ = self.0.wait();
    }
}
fn fixture(root: &Path, version: u32) {
    fs::create_dir_all(root.join("media")).unwrap();
    fs::create_dir_all(root.join("admin")).unwrap();
    fs::create_dir_all(root.join(".git")).unwrap();
    fs::write(
        root.join("index.html"),
        format!("<script src=\"app.js?v={version}\"></script>"),
    )
    .unwrap();
    fs::write(root.join("admin/index.html"), "Editor").unwrap();
    fs::write(root.join("media/test clip.mp4"), b"0123456789").unwrap();
    fs::write(root.join(".git/config"), "never serve me").unwrap();
}
fn launch(root: &Path, port: u16) -> Command {
    let mut cmd = Command::new(env!("CARGO_BIN_EXE_md-game"));
    cmd.current_dir(root)
        .args(["--no-browser", "--port", &port.to_string()])
        .stdout(Stdio::piped())
        .stderr(Stdio::piped());
    cmd
}
fn response(
    port: u16,
    method: &str,
    route: &str,
    host: Option<&str>,
    extra: &str,
) -> std::io::Result<(String, Vec<u8>)> {
    let addr = SocketAddr::from((Ipv4Addr::LOCALHOST, port));
    let mut s = TcpStream::connect_timeout(&addr, Duration::from_secs(2))?;
    s.set_read_timeout(Some(Duration::from_secs(3)))?;
    s.set_write_timeout(Some(Duration::from_secs(2)))?;
    let hostname = host
        .map(str::to_owned)
        .unwrap_or_else(|| format!("127.0.0.1:{port}"));
    write!(
        s,
        "{method} {route} HTTP/1.1\r\nHost: {hostname}\r\nConnection: close\r\n{extra}\r\n"
    )?;
    let mut raw = Vec::new();
    s.read_to_end(&mut raw)?;
    let cut = raw
        .windows(4)
        .position(|v| v == b"\r\n\r\n")
        .expect("response separator");
    Ok((
        String::from_utf8_lossy(&raw[..cut]).to_ascii_lowercase(),
        raw[cut + 4..].to_vec(),
    ))
}
fn status(header: &str, status: u16) {
    assert!(
        header
            .lines()
            .next()
            .unwrap_or_default()
            .starts_with(&format!("http/1.1 {status}")),
        "{header}"
    );
}
#[test]
fn http_contract() {
    let port = TcpListener::bind((Ipv4Addr::LOCALHOST, 0))
        .unwrap()
        .local_addr()
        .unwrap()
        .port();
    let d = tempfile::tempdir().unwrap();
    fixture(d.path(), 401);
    let mut guard = ChildGuard(launch(d.path(), port).spawn().unwrap());
    let start = Instant::now();
    loop {
        if response(port, "GET", "/__dot_build__", None, "").is_ok() {
            break;
        }
        assert!(start.elapsed() < Duration::from_secs(10), "startup timeout");
        assert!(
            guard.0.try_wait().unwrap().is_none(),
            "launcher exited early"
        );
        thread::sleep(Duration::from_millis(50));
    }
    for version in [401, 402] {
        fixture(d.path(), version);
        let (h, b) = response(port, "GET", "/__dot_build__", None, "").unwrap();
        status(&h, 200);
        let marker: Value = serde_json::from_slice(&b).unwrap();
        assert_eq!(marker["build"], version.to_string());
        assert_eq!(
            Path::new(marker["root"].as_str().unwrap())
                .canonicalize()
                .unwrap(),
            d.path().canonicalize().unwrap()
        );
        assert!(h.contains("cache-control: no-store"));
    }
    let same = launch(d.path(), port).output().unwrap();
    assert!(
        same.status.success(),
        "{}",
        String::from_utf8_lossy(&same.stderr)
    );
    assert!(String::from_utf8_lossy(&same.stdout).contains("Already running"));

    let foreign = tempfile::tempdir().unwrap();
    fixture(foreign.path(), 402);
    let wrong = launch(foreign.path(), port).output().unwrap();
    assert!(!wrong.status.success());
    assert!(String::from_utf8_lossy(&wrong.stderr).contains("another or older server"));

    for route in ["/", "/misha-dasha-2026/", "/misha-dasha-2026/admin/"] {
        let (h, _) = response(port, "GET", route, None, "").unwrap();
        status(&h, 200);
        assert!(h.contains("x-frame-options: sameorigin"));
        assert!(h.contains("content-security-policy: frame-ancestors 'self'"));
    }
    let (h, _) = response(port, "GET", "/misha-dasha-2026/admin?test=1", None, "").unwrap();
    status(&h, 308);
    assert!(h.contains("location: /misha-dasha-2026/admin/?test=1"));
    for route in [
        "/media/test%20clip.mp4",
        "/misha-dasha-2026/media/test%20clip.mp4",
    ] {
        let (h, b) = response(port, "GET", route, None, "Range: bytes=2-5\r\n").unwrap();
        status(&h, 206);
        assert!(h.contains("content-type: video/mp4"));
        assert!(h.contains("content-range: bytes 2-5/10"));
        assert_eq!(b, b"2345");
        let (h, b) = response(port, "HEAD", route, None, "").unwrap();
        status(&h, 200);
        assert!(h.contains("content-length: 10"));
        assert!(b.is_empty());
        let (h, b) = response(port, "GET", route, None, "Range: bytes=100-\r\n").unwrap();
        status(&h, 416);
        assert!(h.contains("content-range: bytes */10"));
        assert!(b.is_empty());
    }
    for route in [
        "/.git/config",
        "/%2e%2e/index.html",
        "/media%2ftest%20clip.mp4",
        "/media/",
        "/tools/Cargo.toml",
    ] {
        let (h, _) = response(port, "GET", route, None, "").unwrap();
        status(&h, 404);
    }
    let (h, _) = response(port, "GET", "/", Some("foreign.invalid"), "").unwrap();
    status(&h, 403);
    let (h, _) = response(port, "POST", "/", None, "Content-Length: 0\r\n").unwrap();
    status(&h, 405);
}
