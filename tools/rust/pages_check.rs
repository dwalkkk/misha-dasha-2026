//! Validate actual local resource paths in the static Pages build.
use percent_encoding::percent_decode_str;
use regex::Regex;
use serde_json::Value;
use std::{
    collections::{BTreeMap, BTreeSet},
    env, fs,
    path::{Path, PathBuf},
};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

struct Check {
    root: PathBuf,
    names: BTreeMap<PathBuf, BTreeSet<String>>,
    failures: BTreeSet<String>,
    refs: BTreeSet<PathBuf>,
}
impl Check {
    fn new(root: &Path) -> Result<Self> {
        Ok(Self {
            root: root.canonicalize()?,
            names: BTreeMap::new(),
            failures: BTreeSet::new(),
            refs: BTreeSet::new(),
        })
    }
    fn check(&mut self, source: &Path, value: &str) {
        let s = value.trim();
        if s.is_empty() || s.starts_with(['#', '?']) || s.contains("://") || s.starts_with("//") {
            return;
        }
        let path = s.split(['?', '#']).next().unwrap_or_default();
        if path.is_empty() {
            return;
        }
        if path.split('/').next().is_some_and(|p| p.contains(':')) {
            return;
        }
        let Ok(path) = percent_decode_str(path).decode_utf8() else {
            self.failures.insert(format!(
                "{}: invalid URL encoding {value}",
                source.display()
            ));
            return;
        };
        if path.starts_with('/') || path.contains(['\\', ':', '\0']) {
            self.failures.insert(format!(
                "{}: absolute/unsafe path escapes project prefix: {path}",
                source.display()
            ));
            return;
        }
        let mut logical = source
            .parent()
            .unwrap()
            .strip_prefix(&self.root)
            .unwrap()
            .to_path_buf();
        for part in path.split('/') {
            match part {
                "" | "." => {}
                ".." => {
                    if !logical.pop() {
                        self.failures
                            .insert(format!("{}: outside project: {path}", source.display()));
                        return;
                    }
                }
                p => logical.push(p),
            }
        }
        let mut absolute = self.root.join(logical);
        if absolute.is_dir() {
            absolute.push("index.html");
        }
        let canonical = absolute.canonicalize();
        if canonical.as_ref().is_ok_and(|p| !p.starts_with(&self.root)) {
            self.failures
                .insert(format!("{}: outside project: {path}", source.display()));
            return;
        }
        let relative = absolute.strip_prefix(&self.root).unwrap();
        let mut cursor = self.root.clone();
        for part in relative.iter() {
            let names = self.names.entry(cursor.clone()).or_insert_with(|| {
                fs::read_dir(&cursor)
                    .into_iter()
                    .flatten()
                    .filter_map(|e| e.ok()?.file_name().into_string().ok())
                    .collect()
            });
            if !part.to_str().is_some_and(|p| names.contains(p)) {
                self.failures.insert(format!(
                    "{}: missing or case mismatch: {path}",
                    source.file_name().unwrap().to_string_lossy()
                ));
                break;
            }
            cursor.push(part);
        }
        if !canonical.is_ok_and(|p| p.is_file()) {
            self.failures.insert(format!(
                "{}: missing file: {path}",
                source.file_name().unwrap().to_string_lossy()
            ));
        }
        self.refs.insert(absolute);
    }
    fn html(&mut self, source: &Path) -> Result<()> {
        let text = fs::read_to_string(source)?;
        // HTML start tags, quoted > and comments. Skip raw script/style text;
        // it may contain illustrative strings resembling HTML elements.
        let tag = Regex::new(r#"(?is)<!--.*?-->|<([a-z][a-z0-9:-]*)(?:"[^"]*"|'[^']*'|[^"'>])*>"#)?;
        let attr = Regex::new(
            r#"(?is)([a-z_:][a-z0-9_:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))"#,
        )?;
        let script_end = Regex::new(r"(?is)</script\s*>")?;
        let style_end = Regex::new(r"(?is)</style\s*>")?;
        let mut pos = 0;
        while let Some(caps) = tag.captures_at(&text, pos) {
            let t = caps.get(0).unwrap();
            pos = t.end();
            let Some(name) = caps.get(1) else { continue };
            for a in attr.captures_iter(t.as_str()) {
                let name = a.get(1).unwrap().as_str().to_ascii_lowercase();
                if matches!(name.as_str(), "src" | "href" | "poster") {
                    let value = (2..=4)
                        .find_map(|i| a.get(i))
                        .unwrap()
                        .as_str()
                        .replace("&amp;", "&")
                        .replace("&#38;", "&")
                        .replace("&quot;", "\"");
                    self.check(source, &value);
                }
            }
            let end = match name.as_str().to_ascii_lowercase().as_str() {
                "script" => Some(&script_end),
                "style" => Some(&style_end),
                _ => None,
            };
            if let Some(end) = end
                && let Some(m) = end.find_at(&text, pos)
            {
                pos = m.end();
            }
        }
        Ok(())
    }
    fn inspect(&mut self) -> Result<()> {
        for html in ["index.html", "admin/index.html"] {
            self.html(&self.root.join(html))?;
        }
        let css = Regex::new(r#"url\(\s*['"]?([^)'"\s]+)"#)?;
        for folder in [self.root.clone(), self.root.join("admin")] {
            for source in files(&folder, "css")? {
                for m in css.captures_iter(&fs::read_to_string(&source)?) {
                    self.check(&source, &m[1]);
                }
            }
        }
        let manifest = self.root.join("manifest.json");
        let data: Value =
            serde_json::from_str(fs::read_to_string(&manifest)?.trim_start_matches('\u{feff}'))?;
        self.check(
            &manifest,
            data["start_url"]
                .as_str()
                .ok_or("Missing manifest start_url")?,
        );
        for icon in data["icons"].as_array().ok_or("Missing manifest icons")? {
            self.check(
                &manifest,
                icon["src"].as_str().ok_or("Missing manifest icon src")?,
            );
        }
        let literal = Regex::new(
            r#"(?i)["'`]((?:\./)?(?:media|fonts)/[^"'`\r\n$<>]+?\.(?:png|webp|jpe?g|gif|mp4|mp3|wav|m4a|ogg|woff2|ttf)(?:\?[^"'`\r\n]*)?)["'`]"#,
        )?;
        let entry = self.root.join("index.html");
        let mut js = files(&self.root, "js")?;
        js.extend([
            self.root.join("media/sfx/sfx-cozy.js"),
            self.root.join("media/sfx/sfx-data.js"),
        ]);
        for source in js {
            for m in literal.captures_iter(&fs::read_to_string(&source)?) {
                self.check(&entry, &m[1]);
            }
        }
        Ok(())
    }
}
fn files(folder: &Path, ext: &str) -> Result<Vec<PathBuf>> {
    Ok(fs::read_dir(folder)?
        .filter_map(|v| v.ok().map(|e| e.path()))
        .filter(|p| p.extension().and_then(|e| e.to_str()) == Some(ext) && p.is_file())
        .collect())
}
fn run() -> Result<()> {
    let mut c = Check::new(&env::current_dir()?)?;
    c.inspect()?;
    if !c.failures.is_empty() {
        return Err(c.failures.into_iter().collect::<Vec<_>>().join("\n").into());
    }
    println!(
        "PASS: {} unique local resources; entry pages, CSS, manifest and literal game/audio paths match case and Pages subpath.",
        c.refs.len()
    );
    Ok(())
}
fn main() {
    if let Err(e) = run() {
        eprintln!("{e}");
        std::process::exit(1);
    }
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn resource_rules() {
        let d = tempfile::tempdir().unwrap();
        fs::create_dir(d.path().join("media")).unwrap();
        fs::create_dir(d.path().join("admin")).unwrap();
        fs::write(d.path().join("media/Test File.png"), "x").unwrap();
        fs::write(d.path().join("admin/index.html"),r#"<link href="../media/Test%20File.png"><script>const text='<img src="bogus.jpg">'</script><!-- <img src='wrong.png'> -->"#).unwrap();
        let mut c = Check::new(d.path()).unwrap();
        let entry = c.root.join("admin/index.html");
        c.html(&entry).unwrap();
        assert_eq!(c.refs.len(), 1);
        assert!(c.failures.is_empty());
        c.check(&entry, "/media/Test%20File.png");
        c.check(&entry, "../../elsewhere.png");
        c.check(&entry, "../media/test%20file.png");
        assert!(!c.failures.is_empty());
    }
}
