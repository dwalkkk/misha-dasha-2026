#!/usr/bin/env node
/**
 * Zero-dependency Telegram Serverless static Mini App deployer.
 * Implements the official @tgcloud/cli@0.3.0 wire protocol:
 *   GET  /{appId}/manage/get
 *   POST /{appId}/manage/static/prepare
 *   PUT  /{appId}/manage/static/blob/{hash}?bundle={bundle}
 *   POST /{appId}/manage/deploy
 *
 * Usage:
 *   $env:TGCLOUD_TOKEN = "app<id>:<secret>"
 *   node tools/deploy_tgcloud.mjs [--force] [--dry-run] [--dir dist-tgcloud]
 */

import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT = path.resolve(__dirname, "..");

const API_BASE = (process.env.TG_CLOUD_API_URL || "https://cloud.telegram.org").replace(/\/+$/, "");
const BASE_URL = process.env.TGCLOUD_BETA === "1" ? `${API_BASE}/beta` : API_BASE;
const UPLOAD_CONCURRENCY = 4;

function parseArgs(argv) {
  const opts = { force: false, dryRun: false, dir: "dist-tgcloud" };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--force") opts.force = true;
    else if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--dir" && argv[i + 1]) opts.dir = argv[++i];
  }
  return opts;
}

function formatBytes(n) {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(2)} MB`;
}

function resolveToken() {
  const fromEnv = (process.env.TGCLOUD_TOKEN || "").trim();
  if (fromEnv) return fromEnv;
  const credFile = path.join(ROOT, ".tgcloud", "credentials");
  if (fs.existsSync(credFile)) {
    const raw = fs.readFileSync(credFile, "utf-8").trim();
    if (raw) return raw.split(/\r?\n/)[0].trim();
  }
  return "";
}

function extractAppId(token) {
  const parts = token.split(":");
  if (parts.length !== 2 || !/^app\d+$/.test(parts[0]) || !parts[1]) {
    throw new Error('Invalid TGCLOUD_TOKEN format. Expected "app<id>:<secret>".');
  }
  return parts[0];
}

function scanStatic(sourceDir) {
  if (!fs.existsSync(sourceDir) || !fs.statSync(sourceDir).isDirectory()) {
    throw new Error(`Static folder "${sourceDir}" not found. Run: python tools/build_tgcloud_dist.py`);
  }
  const manifest = {};
  const abs = {};
  let totalBytes = 0;

  const walk = (rel) => {
    const dir = rel ? path.join(sourceDir, rel) : sourceDir;
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith(".")) continue;
      const childRel = rel ? path.join(rel, entry.name) : entry.name;
      const full = path.join(sourceDir, childRel);
      const st = fs.statSync(full);
      if (st.isDirectory()) {
        walk(childRel);
        continue;
      }
      if (!st.isFile()) continue;
      const bytes = fs.readFileSync(full);
      const hash = crypto.createHash("sha256").update(bytes).digest("hex");
      const posix = childRel.split(path.sep).join("/");
      manifest[posix] = { hash, size: st.size };
      abs[posix] = full;
      totalBytes += st.size;
    }
  };
  walk("");
  return { manifest, abs, totalBytes, count: Object.keys(manifest).length };
}

async function parseEnvelope(res) {
  const text = await res.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    const err = new Error(`Invalid server response (HTTP ${res.status}): ${text.slice(0, 200)}`);
    err.status = res.status;
    throw err;
  }
  if (!data || typeof data !== "object" || typeof data.ok === "undefined") {
    throw new Error(`Unexpected response envelope (HTTP ${res.status})`);
  }
  if (!data.ok) {
    const err = new Error(data.description || data.error || `Server error (HTTP ${res.status})`);
    err.status = res.status;
    err.type = data.error_type;
    err.parameters = data.parameters || {};
    throw err;
  }
  return data.result;
}

async function apiJson(method, endpoint, token, body) {
  const appId = extractAppId(token);
  const url = `${BASE_URL}/${appId}/manage${endpoint}`;
  const res = await fetch(url, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
  return parseEnvelope(res);
}

async function apiBlob(token, hash, bundle, bytes) {
  const appId = extractAppId(token);
  const url = `${BASE_URL}/${appId}/manage/static/blob/${hash}?bundle=${bundle}`;
  const res = await fetch(url, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/octet-stream",
      "Content-Length": String(bytes.length),
    },
    body: bytes,
  });
  return parseEnvelope(res);
}

async function uploadWithRetry(token, hash, bundle, bytes, relPath) {
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      return await apiBlob(token, hash, bundle, bytes);
    } catch (err) {
      const retryAfter = Number(err?.parameters?.retry_after);
      if (err?.type === "RATE_LIMITED" && Number.isFinite(retryAfter) && attempt < 3) {
        const waitMs = Math.min(retryAfter, 60) * 1000;
        console.log(`  [rate-limit] waiting ${Math.ceil(waitMs / 1000)}s for ${relPath}...`);
        await new Promise((r) => setTimeout(r, waitMs));
        continue;
      }
      if (attempt < 3 && (err?.status >= 500 || err?.status == null)) {
        await new Promise((r) => setTimeout(r, (attempt + 1) * 1500));
        continue;
      }
      err.message = `${relPath}: ${err.message}`;
      throw err;
    }
  }
}

function saveLocalSnapshots(revision, staticBlock) {
  const dir = path.join(ROOT, ".tgcloud");
  fs.mkdirSync(dir, { recursive: true });
  if (revision != null) {
    const stateFile = path.join(dir, "state.json");
    let state = {};
    if (fs.existsSync(stateFile)) {
      try { state = JSON.parse(fs.readFileSync(stateFile, "utf-8")); } catch {}
    }
    state.last_known_revision = revision;
    fs.writeFileSync(stateFile, JSON.stringify(state, null, 2) + "\n");
  }
  if (staticBlock) {
    fs.writeFileSync(path.join(dir, "static.json"), JSON.stringify(staticBlock, null, 2) + "\n");
  }
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const sourceDir = path.resolve(ROOT, opts.dir);
  const scan = scanStatic(sourceDir);
  if (!scan.count) {
    throw new Error(`Static folder "${opts.dir}" is empty.`);
  }
  console.log(`Scanned ${opts.dir}/ -> ${scan.count} files (${formatBytes(scan.totalBytes)})`);

  if (opts.dryRun) {
    console.log("[dry-run] Manifest ready. Skipping network requests.");
    return;
  }

  const token = resolveToken();
  if (!token) {
    console.error('Error: TGCLOUD_TOKEN is not set. Run:\n  $env:TGCLOUD_TOKEN = "app<id>:<secret>"\n  node tools/deploy_tgcloud.mjs');
    process.exit(1);
  }
  const appId = extractAppId(token);
  console.log(`Target: ${BASE_URL}/${appId}/manage`);

  let expectedRevision = null;
  if (!opts.force) {
    console.log("1/4 Checking current cloud revision...");
    const remote = await apiJson("GET", "/get", token);
    if (remote?.revision != null) {
      expectedRevision = remote.revision;
      console.log(`    Remote revision: ${expectedRevision}`);
    }
  } else {
    console.log("1/4 Skipping revision check (--force)");
  }

  console.log("2/4 Preparing static bundle...");
  const prepared = await apiJson("POST", "/static/prepare", token, {
    manifest: scan.manifest,
    config: {},
  });
  const missing = Array.isArray(prepared.missing) ? prepared.missing : [];
  const byHash = new Map();
  for (const [rel, entry] of Object.entries(scan.manifest)) {
    byHash.set(entry.hash, rel);
  }
  const missingBytes = missing.reduce((sum, h) => sum + (scan.manifest[byHash.get(h)]?.size || 0), 0);
  console.log(`    Bundle hash: ${prepared.hash.slice(0, 12)}... | Missing blobs: ${missing.length} (${formatBytes(missingBytes)})`);

  if (missing.length > 0) {
    console.log(`3/4 Uploading ${missing.length} file(s) (${formatBytes(missingBytes)})...`);
    const queue = [...missing];
    let done = 0;
    const worker = async () => {
      while (queue.length) {
        const hash = queue.shift();
        const rel = byHash.get(hash);
        if (!rel) continue;
        const bytes = fs.readFileSync(scan.abs[rel]);
        await uploadWithRetry(token, hash, prepared.hash, bytes, rel);
        done++;
        if (done % 25 === 0 || done === missing.length) {
          console.log(`    Uploaded ${done}/${missing.length}`);
        }
      }
    };
    await Promise.all(
      Array.from({ length: Math.min(UPLOAD_CONCURRENCY, missing.length) }, worker)
    );
  } else {
    console.log("3/4 All blobs already cached on Telegram Serverless.");
  }

  console.log("4/4 Publishing static version...");
  const deployBody = { static: { hash: prepared.hash } };
  if (expectedRevision != null) deployBody.expected_revision = expectedRevision;
  const deployed = await apiJson("POST", "/deploy", token, deployBody);
  saveLocalSnapshots(deployed?.revision, deployed?.static);

  console.log("\nDeployed successfully!");
  if (deployed?.revision != null) console.log(`Revision: ${deployed.revision}`);
  if (deployed?.static?.url) console.log(`Mini App URL: ${deployed.static.url}`);
}

main().catch((err) => {
  const cause = err?.cause?.code || err?.cause?.message || "";
  console.error(`\nDeploy failed: ${err?.message || err}${cause ? ` (${cause})` : ""}`);
  if (/fetch failed|TIMEOUT|ECONN|ENOTFOUND/i.test(`${err?.message || ""} ${cause}`)) {
    console.error(`Could not reach ${BASE_URL}. Check internet/VPN access to cloud.telegram.org.`);
  }
  process.exit(1);
});
