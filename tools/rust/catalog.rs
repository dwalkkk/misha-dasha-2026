//! Generate the exact live sound catalogs from existing game audio.
//! No synthesis and no downloads; nothing in the source audio files is modified.
use base64::{Engine as _, engine::general_purpose::STANDARD};
use serde_json::Value;
use std::collections::BTreeSet;
use std::{env, fs, path::Path};

type Result<T> = std::result::Result<T, Box<dyn std::error::Error>>;

#[derive(Default)]
struct OrderedMap(Vec<(String, Value)>);
impl OrderedMap {
    fn insert(&mut self, key: String, value: Value) {
        if let Some(slot) = self.0.iter_mut().find(|(k, _)| *k == key) {
            slot.1 = value;
        } else {
            self.0.push((key, value));
        }
    }
    fn get_mut(&mut self, key: &str) -> Option<&mut Value> {
        self.0.iter_mut().find(|(k, _)| k == key).map(|(_, v)| v)
    }
    fn keys(&self) -> impl Iterator<Item = &str> {
        self.0.iter().map(|(k, _)| k.as_str())
    }
    fn len(&self) -> usize {
        self.0.len()
    }
    fn contains_key(&self, key: &str) -> bool {
        self.keys().any(|k| k == key)
    }
}
impl std::ops::Index<&str> for OrderedMap {
    type Output = Value;
    fn index(&self, key: &str) -> &Self::Output {
        &self
            .0
            .iter()
            .find(|(k, _)| k == key)
            .expect("catalog key")
            .1
    }
}
impl serde::Serialize for OrderedMap {
    fn serialize<S: serde::Serializer>(
        &self,
        serializer: S,
    ) -> std::result::Result<S::Ok, S::Error> {
        use serde::ser::SerializeMap;
        let mut map = serializer.serialize_map(Some(self.0.len()))?;
        for (k, v) in &self.0 {
            map.serialize_entry(k, v)?;
        }
        map.end()
    }
}
fn variants(cat: &mut OrderedMap, key: &str, stem: &str, count: u32, ext: &str) {
    cat.insert(
        key.to_owned(),
        Value::Array(
            (1..=count)
                .map(|i| Value::String(format!("media/sfx/cozy/{stem}-{i}.{ext}")))
                .collect(),
        ),
    );
}
fn paths<'a>(cat: &'a OrderedMap, k: &str) -> impl Iterator<Item = &'a str> {
    cat[k]
        .as_array()
        .unwrap()
        .iter()
        .map(|v| v.as_str().unwrap())
}

fn catalog() -> OrderedMap {
    let mut c = OrderedMap::default();
    for (surf, count) in [
        ("grass", 4),
        ("dirt", 4),
        ("stone", 4),
        ("wood", 4),
        ("carpet", 3),
        ("leaves", 3),
        ("snow", 4),
    ] {
        variants(
            &mut c,
            &format!("step_{surf}"),
            &format!("step-{surf}-m1"),
            count,
            "wav",
        );
    }
    c.insert(
        "step_snow".into(),
        serde_json::json!(["media/sfx/cozy/step-snow-m1-4.wav"]),
    );
    for (key, stem) in [
        ("trees_wind", "trees-wind"),
        ("nature_summer", "summer"),
        ("nature_autumn", "autumn"),
        ("nature_winter", "winter"),
    ] {
        c.insert(
            key.into(),
            serde_json::json!([format!("media/sfx/cozy/world-{stem}-m1.wav")]),
        );
    }
    for (key, count) in [
        ("ui_browse", 4),
        ("ui_back", 2),
        ("ui_confirm", 2),
        ("ui_dialogue", 2),
        ("ui_page", 3),
        ("type_click", 3),
        ("punch", 2),
        ("whoosh", 2),
        ("clink", 1),
        ("firework", 4),
    ] {
        let suffix = match key {
            "firework" => "",
            "whoosh" | "clink" => "-k1",
            "punch" => "-soft",
            _ => "-daedal",
        };
        variants(
            &mut c,
            key,
            &format!(
                "ui-{}{suffix}",
                key.strip_prefix("ui_").unwrap_or(key).replace('_', "-")
            ),
            count,
            "mp3",
        );
    }
    variants(&mut c, "ui_pickup", "ui-pickup-marimba", 1, "wav");
    variants(&mut c, "ui_achievement", "ui-achievement-harp", 1, "wav");
    for action in [
        "hug", "kiss", "spin", "bump", "hearts", "slap", "success", "miss", "skid",
    ] {
        variants(
            &mut c,
            &format!("action_{action}"),
            &format!(
                "ui-{action}{}",
                if matches!(action, "success" | "miss") {
                    "-daedal"
                } else {
                    "-k1"
                }
            ),
            1,
            "mp3",
        );
    }
    for (key, count) in [
        ("horn", 1),
        ("car_door_open", 2),
        ("car_door_close", 2),
        ("car_belt", 2),
        ("bus_air_brake", 2),
        ("bus_door_open", 2),
        ("bus_door_close", 2),
        ("bus_signal", 2),
        ("bus_pullaway", 2),
        ("room_door_open", 1),
        ("room_door_close", 1),
        ("swing", 2),
    ] {
        variants(
            &mut c,
            key,
            &format!("transport-{}", key.replace('_', "-")),
            count,
            "mp3",
        );
    }
    variants(&mut c, "engine", "transport-engine", 1, "wav");
    for (key, count) in [
        ("fabric", 2),
        ("coins", 2),
        ("bag", 2),
        ("latch", 1),
        ("bell", 1),
    ] {
        variants(
            &mut c,
            &format!("action_{key}"),
            &format!(
                "ui-{key}{}",
                if matches!(key, "latch" | "bell") {
                    "-daedal"
                } else {
                    "-k1"
                }
            ),
            count,
            "mp3",
        );
    }
    variants(&mut c, "swing", "ui-creak-k1", 2, "mp3");
    for key in ["pistol", "burst", "impact", "rack"] {
        variants(&mut c, key, &format!("ui-{key}-soft"), 1, "mp3");
    }
    c.insert(
        "type_click".into(),
        serde_json::json!([
            "media/sfx/cozy/dialog-iso-misha-1.wav",
            "media/sfx/cozy/dialog-iso-dasha-1.wav"
        ]),
    );
    for (key, stem, count) in [
        ("gym_bell", "gym-bell", 6),
        ("gym_star", "gym-star", 6),
        ("shake", "pixel-shake", 8),
        ("gym_note", "gym-note", 6),
        ("dialog_popup", "dialog-user-popup", 3),
        ("dialog_close", "dialog-user-close", 3),
    ] {
        variants(&mut c, key, stem, count, "wav");
    }
    c.get_mut("gym_note")
        .unwrap()
        .as_array_mut()
        .unwrap()
        .push(Value::String("media/sfx/cozy/gym-victory.wav".into()));
    variants(&mut c, "firework_launch", "ui-firework-launch", 2, "mp3");
    variants(&mut c, "card_spread", "ui-card-spread", 3, "mp3");
    for event in [
        "hoe", "seed", "water", "hen", "cow", "cat", "harvest", "refill", "ship",
    ] {
        variants(
            &mut c,
            &format!("farm_{event}"),
            &format!("farm-{event}-archive"),
            1,
            "wav",
        );
    }
    c
}

fn data_uri(root: &Path, file: &str) -> Result<Value> {
    let mime = if file.ends_with(".wav") {
        "wav"
    } else if file.ends_with(".m4a") {
        "mp4"
    } else {
        "mpeg"
    };
    Ok(Value::String(format!(
        "data:audio/{mime};base64,{}",
        STANDARD.encode(fs::read(root.join(file))?)
    )))
}

// RIFF/WAVE PCM parsing, including ancillary and odd-size padded chunks.
// Duration is the number of complete PCM samples, never guessed.
fn dialogue_seconds(bytes: &[u8]) -> Result<f64> {
    if bytes.len() < 12 || &bytes[..4] != b"RIFF" || &bytes[8..12] != b"WAVE" {
        return Err("Not RIFF/WAVE".into());
    }
    let u16_le = |b: &[u8]| u16::from_le_bytes(b[..2].try_into().unwrap());
    let u32_le = |b: &[u8]| u32::from_le_bytes(b[..4].try_into().unwrap());
    let end = 8usize
        .checked_add(u32_le(&bytes[4..]) as usize)
        .ok_or("RIFF size")?;
    if end > bytes.len() || end < 12 {
        return Err("Truncated RIFF".into());
    }
    let mut offset = 12usize;
    let (mut fmt, mut data) = (None, None);
    while offset + 8 <= end {
        let n = u32_le(&bytes[offset + 4..]) as usize;
        let finish = offset
            .checked_add(8)
            .and_then(|p| p.checked_add(n))
            .ok_or("WAV chunk size")?;
        if finish > end {
            return Err("Truncated WAV chunk".into());
        }
        let chunk = &bytes[offset + 8..finish];
        match &bytes[offset..offset + 4] {
            b"fmt " => {
                if n < 16 {
                    return Err("Truncated format".into());
                }
                fmt = Some((
                    u16_le(chunk),
                    u16_le(&chunk[2..]),
                    u32_le(&chunk[4..]),
                    u16_le(&chunk[12..]),
                    u16_le(&chunk[14..]),
                ));
            }
            b"data" => {
                data = Some(n);
            }
            _ => {}
        }
        offset = finish.checked_add(n % 2).ok_or("WAV alignment")?;
    }
    let (format, channels, rate, align, bits) = fmt.ok_or("Missing format")?;
    if (format, channels, rate, align, bits) != (1, 1, 24000, 2, 16) {
        return Err("Unexpected dialogue format; expected 24kHz 16-bit mono PCM".into());
    }
    let n = data.ok_or("Missing sample data")?;
    if n % 2 != 0 {
        return Err("Incomplete PCM frame".into());
    }
    Ok((n / 2) as f64 / 24000.0)
}

fn generate(root: &Path) -> Result<(String, String, usize, u64)> {
    let mut c = catalog();
    if c.len() != 71 {
        return Err(format!("Expected 71 events; got {}", c.len()).into());
    }
    let mut files = BTreeSet::new();
    let mut total = 0;
    for key in c.keys() {
        for file in paths(&c, key) {
            if !files.insert(file.to_owned()) {
                return Err(format!("Duplicate audio clip {file}").into());
            }
            let meta = fs::metadata(root.join(file))?;
            if !meta.is_file() || meta.len() < 256 {
                return Err(format!("Invalid or missing audio clip {file}").into());
            }
            total += meta.len();
        }
    }
    c.insert("wind".into(), c["trees_wind"].clone());
    c.insert("paper".into(), c["ui_page"].clone());
    let mut prime = OrderedMap::default();
    for key in [
        "ui_confirm",
        "ui_dialogue",
        "type_click",
        "dialog_popup",
        "dialog_close",
        "ui_back",
        "ui_browse",
        "action_hug",
    ] {
        for file in paths(&c, key) {
            prime.insert(file.to_owned(), data_uri(root, file)?);
        }
    }
    let mut duration = OrderedMap::default();
    for file in paths(&c, "type_click") {
        duration.insert(
            file.to_owned(),
            Value::from(dialogue_seconds(&fs::read(root.join(file))?)?),
        );
    }
    let mut offline = OrderedMap::default();
    for file in &files {
        if !prime.contains_key(file) {
            offline.insert(file.to_owned(), data_uri(root, file)?);
        }
    }
    for name in [
        "firework_1.m4a",
        "firework_2.m4a",
        "firework_3.m4a",
        "firework_crackle.m4a",
    ] {
        let path = format!("media/sfx/{name}");
        offline.insert(path.clone(), data_uri(root, &path)?);
    }
    let main = format!(
        "/* Generated by tools/rust/catalog.rs (71 gameplay sound events + two aliases). */\nwindow.SFX_COZY_CATALOG = Object.freeze({});\nwindow.SFX_DIALOG_SECONDS = Object.freeze({});\nwindow.SFX_COZY_PRIME = Object.freeze({});\n",
        serde_json::to_string_pretty(&c)?,
        serde_json::to_string(&duration)?,
        serde_json::to_string(&prime)?
    );
    let embedded = format!("window.SFX_OFFLINE={};\n", serde_json::to_string(&offline)?);
    Ok((main, embedded, files.len(), total))
}

fn strip_banner(s: &str) -> &str {
    s.split_once('\n').map(|(_, rest)| rest).unwrap_or_default()
}
fn run() -> Result<()> {
    let root = env::current_dir()?;
    let args: Vec<_> = env::args().skip(1).collect();
    if !args.is_empty() && args != ["--check"] {
        return Err("Usage: md-audio-catalog [--check] (run in game root)".into());
    }
    let (main, offline, count, total) = generate(&root)?;
    let dest = root.join("media/sfx");
    let primary = dest.join("sfx-cozy.js");
    let secondary = dest.join("sfx-offline.js");
    if args == ["--check"] {
        let old = fs::read_to_string(&primary)?.replace("\r\n", "\n");
        let old_offline = fs::read_to_string(&secondary)?.replace("\r\n", "\n");
        if strip_banner(&main) != strip_banner(&old) || offline != old_offline {
            return Err("Generated catalog differs from the checked-in runtime output".into());
        }
        println!(
            "PASS: generated data matches the current catalogs byte for byte (provenance banner excluded)."
        );
    } else {
        // Generate/validate both completely before touching existing output.
        fs::write(primary, main)?;
        fs::write(secondary, offline)?;
    }
    println!("Cozy sound bank: {count} unique clips, {total} bytes");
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
    fn catalog_contract() {
        let c = catalog();
        assert_eq!(c.len(), 71);
        assert_eq!(
            paths(&c, "step_snow").collect::<Vec<_>>(),
            ["media/sfx/cozy/step-snow-m1-4.wav"]
        );
        assert_eq!(paths(&c, "type_click").count(), 2);
    }
}
