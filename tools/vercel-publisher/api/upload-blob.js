import {
  MAX_MEDIA_BYTES,
  getProject,
  jsonResponse,
  optionsResponse,
  uploadMediaBlob,
  validateMediaPath,
} from "../lib/store.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function POST(request) {
  const ctx = getProject(request);
  if (!ctx) {
    return jsonResponse(request, 404, { ok: false, error: "Unknown project" });
  }
  const validated = validateMediaPath(ctx.url.searchParams.get("path") || "");
  if (!validated) {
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
    const blob = await uploadMediaBlob(ctx.key, validated.safePath, validated.mime, buf);
    console.log(JSON.stringify({ event: "blob_uploaded", project: ctx.key, path: validated.safePath, url: blob.url, bytes: buf.byteLength }));
    return jsonResponse(request, 200, {
      ok: true,
      path: validated.safePath,
      url: blob.url,
      sha: "0000000000000000000000000000000000000000",
      bytes: buf.byteLength,
    });
  } catch (err) {
    console.error(JSON.stringify({ event: "upload_error", project: ctx.key, path: validated.safePath, message: String(err?.message || err) }));
    return jsonResponse(request, 500, { ok: false, error: String(err?.message || "Upload failed") });
  }
}
