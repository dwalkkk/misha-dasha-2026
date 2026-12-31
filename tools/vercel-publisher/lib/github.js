export const PROJECTS = {
  "misha-dasha-2026": {
    owner: "dwalkkk",
    repo: "misha-dasha-2026",
    branch: "main",
    liveUrl: "https://dwalkkk.github.io/misha-dasha-2026/",
  },
  "dasha-denis-2026": {
    owner: "dwalkkk",
    repo: "dasha-denis-2026",
    branch: "main",
    liveUrl: "https://dwalkkk.github.io/dasha-denis-2026/",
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
  return `media/${subdir}/${filename}`;
}

export async function ghFetch(cfg, apiPath, opts = {}) {
  const token = process.env.GITHUB_TOKEN;
  if (!token) {
    throw Object.assign(new Error("GITHUB_TOKEN is not configured on Vercel"), { status: 500 });
  }
  const url = `https://api.github.com/repos/${cfg.owner}/${cfg.repo}${apiPath}`;
  const headers = {
    Accept: "application/vnd.github+json",
    Authorization: `Bearer ${token}`,
    "User-Agent": "md-album-publisher-vercel/1.0",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (opts.body !== undefined) headers["Content-Type"] = "application/json";
  const res = await fetch(url, {
    method: opts.method || "GET",
    headers,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
  });
  const text = await res.text();
  let parsed = null;
  try {
    parsed = text ? JSON.parse(text) : null;
  } catch {}
  if (!res.ok) {
    const err = new Error(parsed?.message || `GitHub HTTP ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return parsed;
}
