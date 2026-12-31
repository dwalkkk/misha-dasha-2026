import {
  MAX_MEDIA_BYTES,
  getProject,
  ghFetch,
  jsonResponse,
  optionsResponse,
  validateMediaPath,
} from "../lib/github.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function POST(request) {
  const ctx = getProject(request);
  if (!ctx) {
    return jsonResponse(request, 404, { ok: false, error: "Unknown project" });
  }
  const safePath = validateMediaPath(ctx.url.searchParams.get("path") || "");
  if (!safePath) {
    return jsonResponse(request, 400, { ok: false, error: "Invalid media path" });
  }
  try {
    const lenHeader = Number(request.headers.get("content-length") || 0);
    if (lenHeader > MAX_MEDIA_BYTES) {
      return jsonResponse(request, 413, { ok: false, error: "Файл превышает 4 МБ" });
    }
    const buf = Buffer.from(await request.arrayBuffer());
    if (!buf.byteLength) {
      return jsonResponse(request, 400, { ok: false, error: "Пустой файл" });
    }
    if (buf.byteLength > MAX_MEDIA_BYTES) {
      return jsonResponse(request, 413, { ok: false, error: "Файл превышает 4 МБ" });
    }
    const blob = await ghFetch(ctx.cfg, "/git/blobs", {
      method: "POST",
      body: { content: buf.toString("base64"), encoding: "base64" },
    });
    console.log(JSON.stringify({ event: "blob_uploaded", project: ctx.key, path: safePath, bytes: buf.byteLength }));
    return jsonResponse(request, 200, { ok: true, path: safePath, sha: blob.sha, bytes: buf.byteLength });
  } catch (err) {
    const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
    console.error(JSON.stringify({ event: "upload_error", project: ctx.key, path: safePath, status, message: String(err?.message || err) }));
    return jsonResponse(request, status, { ok: false, error: String(err?.message || "Upload failed") });
  }
}
