import { get, list, put } from "@vercel/blob";

export const PROJECTS = {
  "misha-dasha-2026": {
    owner: "dwalkkk",
    repo: "misha-dasha-2026",
    branch: "main",
    liveUrl: "https://dwalkkk.github.io/misha-dasha-2026/",
    seedUrl: "https://raw.githubusercontent.com/dwalkkk/misha-dasha-2026/main/content-overrides.json",
  },
  "dasha-denis-2026": {
    owner: "dwalkkk",
    repo: "dasha-denis-2026",
    branch: "main",
    liveUrl: "https://dwalkkk.github.io/dasha-denis-2026/",
    seedUrl: "https://raw.githubusercontent.com/dwalkkk/dasha-denis-2026/main/content-overrides.json",
  },
};

const ALLOWED_ORIGINS = new Set([
  "https://dwalkkk.github.io",
  "http://127.0.0.1:8104",
  "http://localhost:8104",
]);

const ALLOWED_MEDIA_EXT = {
  photos: new Set(["jpg", "jpeg", "png", "webp", "gif", "avif"]),
  thumbs: new Set(["jpg", "jpeg", "png", "webp", "gif", "avif"]),
  videos: new Set(["mp4", "webm", "mov", "m4v"]),
  audio: new Set(["m4a", "mp3", "wav", "ogg", "aac", "opus"]),
};

const MIME_BY_EXT = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  gif: "image/gif",
  avif: "image/avif",
  mp4: "video/mp4",
  webm: "video/webm",
  mov: "video/quicktime",
  m4v: "video/mp4",
  m4a: "audio/mp4",
  mp3: "audio/mpeg",
  wav: "audio/wav",
  ogg: "audio/ogg",
  aac: "audio/aac",
  opus: "audio/opus",
};

export const MAX_OVERRIDES_BYTES = 2 * 1024 * 1024;
export const MAX_MEDIA_BYTES = 4.2 * 1024 * 1024;

export function corsHeaders(request) {
  const origin = request.headers.get("origin") || "";
  const allow =
    ALLOWED_ORIGINS.has(origin) || /^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(origin)
      ? origin
      : "https://dwalkkk.github.io";
  return {
    "Access-Control-Allow-Origin": allow,
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
    "Access-Control-Max-Age": "86400",
    Vary: "Origin",
  };
}

export function jsonResponse(request, status, data) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...corsHeaders(request),
    },
  });
}

export function optionsResponse(request) {
  return new Response(null, { status: 204, headers: corsHeaders(request) });
}

export function getProject(request) {
  const url = new URL(request.url);
  const key = (url.searchParams.get("project") || "").trim();
  const cfg = PROJECTS[key];
  return cfg ? { key, cfg, url } : null;
}

export function validateMediaPath(rawPath) {
  if (typeof rawPath !== "string" || rawPath.length > 260) return null;
  if (/[\\:\0%?#<>"]/.test(rawPath) || /[\u0000-\u001f\u007f]/.test(rawPath)) return null;
  const parts = rawPath.split("/");
  if (parts.length !== 3 || parts[0] !== "media") return null;
  const [, subdir, filename] = parts;
  const allowed = ALLOWED_MEDIA_EXT[subdir];
  if (!allowed) return null;
  if (
    !filename ||
    filename.length > 180 ||
    filename.startsWith(".") ||
    filename.endsWith(".") ||
    filename.endsWith(" ")
  ) {
    return null;
  }
  const dot = filename.lastIndexOf(".");
  if (dot <= 0) return null;
  const ext = filename.slice(dot + 1).toLowerCase();
  if (!allowed.has(ext)) return null;
  return { safePath: `media/${subdir}/${filename}`, mime: MIME_BY_EXT[ext] || "application/octet-stream" };
}

export function statePathname(projectKey) {
  return `state/${projectKey}.json`;
}

export function mediaPathname(projectKey, safePath) {
  return `media/${projectKey}/${safePath}`;
}

export async function readState(projectKey, cfg) {
  try {
    const res = await get(statePathname(projectKey), { access: "public", useCache: false });
    if (res && res.statusCode === 200 && res.stream) {
      const text = await new Response(res.stream).text();
      const doc = JSON.parse(text.replace(/^\uFEFF/, ""));
      if (doc && doc.version === 1 && doc.values && typeof doc.values === "object") {
        return doc;
      }
    }
  } catch (err) {
    // Missing initial blob falls through to public repo seed
    if (!String(err?.message || "").toLowerCase().includes("not found")) {
      console.error(JSON.stringify({ event: "blob_get_warn", project: projectKey, message: String(err?.message || err) }));
    }
  }
  // Seed from public GitHub Pages/raw content-overrides.json if Blob has no state yet
  try {
    const seedRes = await fetch(cfg.seedUrl, { cache: "no-store" });
    if (seedRes.ok) {
      const doc = JSON.parse((await seedRes.text()).replace(/^\uFEFF/, ""));
      if (doc && doc.version === 1 && doc.values && typeof doc.values === "object") {
        return doc;
      }
    }
  } catch {}
  return { version: 1, values: {} };
}

export async function writeState(projectKey, doc) {
  const formatted = JSON.stringify(doc, null, 2) + "\n";
  return await put(statePathname(projectKey), formatted, {
    access: "public",
    contentType: "application/json; charset=utf-8",
    allowOverwrite: true,
    addRandomSuffix: false,
    cacheControlMaxAge: 0,
  });
}

export async function uploadMediaBlob(projectKey, safePath, mime, buffer) {
  return await put(mediaPathname(projectKey, safePath), buffer, {
    access: "public",
    contentType: mime,
    allowOverwrite: true,
    addRandomSuffix: false,
  });
}

export async function resolveUploadedUrl(projectKey, safePath) {
  try {
    const pathname = mediaPathname(projectKey, safePath);
    const res = await list({ prefix: pathname, limit: 5 });
    const match = (res?.blobs || []).find((b) => b.pathname === pathname);
    return match?.url || "";
  } catch {
    return "";
  }
}

export function rewriteOverrideMediaUrls(overrides, urlMap) {
  if (!urlMap || !urlMap.size) return overrides;
  const out = { version: 1, values: {} };
  for (const [k, v] of Object.entries(overrides.values || {})) {
    if (typeof v === "string" && urlMap.has(v)) {
      out.values[k] = urlMap.get(v);
    } else if (Array.isArray(v)) {
      out.values[k] = v.map((item) => {
        if (!item || typeof item !== "object") return item;
        const next = { ...item };
        if (typeof next.src === "string" && urlMap.has(next.src)) next.src = urlMap.get(next.src);
        if (typeof next.thumb === "string" && urlMap.has(next.thumb)) next.thumb = urlMap.get(next.thumb);
        return next;
      });
    } else {
      out.values[k] = v;
    }
  }
  return out;
}
