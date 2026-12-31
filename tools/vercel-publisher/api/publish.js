import {
  MAX_OVERRIDES_BYTES,
  getProject,
  jsonResponse,
  optionsResponse,
  resolveUploadedUrl,
  rewriteOverrideMediaUrls,
  validateMediaPath,
  writeState,
} from "../lib/store.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function POST(request) {
  const ctx = getProject(request);
  if (!ctx) {
    return jsonResponse(request, 404, { ok: false, error: "Unknown project" });
  }
  try {
    const body = await request.json();
    const overrides = body?.overrides;
    if (
      !overrides ||
      typeof overrides !== "object" ||
      Array.isArray(overrides) ||
      overrides.version !== 1 ||
      !overrides.values ||
      typeof overrides.values !== "object" ||
      Array.isArray(overrides.values) ||
      Object.keys(overrides).some((k) => k !== "version" && k !== "values")
    ) {
      return jsonResponse(request, 400, { ok: false, error: "Invalid overrides document" });
    }
    const rawSize = Buffer.byteLength(JSON.stringify(overrides), "utf8");
    if (rawSize > MAX_OVERRIDES_BYTES) {
      return jsonResponse(request, 413, { ok: false, error: "Overrides too large" });
    }

    // Rewrite any newly uploaded media/... placeholder paths to permanent public Vercel Blob URLs
    const urlMap = new Map();
    const blobs = Array.isArray(body?.blobs) ? body.blobs : [];
    for (const item of blobs) {
      const validated = validateMediaPath(item?.path || "");
      if (!validated) continue;
      let publicUrl = typeof item?.url === "string" && /^https:\/\/[a-z0-9-]+\.public\.blob\.vercel-storage\.com\//i.test(item.url)
        ? item.url
        : "";
      if (!publicUrl) {
        publicUrl = await resolveUploadedUrl(ctx.key, validated.safePath);
      }
      if (publicUrl) urlMap.set(validated.safePath, publicUrl);
    }

    const finalDoc = rewriteOverrideMediaUrls(overrides, urlMap);
    const saved = await writeState(ctx.key, finalDoc);
    const versionTag = "blob-" + Date.now().toString(36);

    console.log(JSON.stringify({ event: "published", project: ctx.key, url: saved.url, mediaCount: urlMap.size }));
    return jsonResponse(request, 200, {
      ok: true,
      sha: versionTag,
      liveUrl: ctx.cfg.liveUrl,
      overrides: finalDoc,
    });
  } catch (err) {
    console.error(JSON.stringify({ event: "publish_error", project: ctx.key, message: String(err?.message || err) }));
    return jsonResponse(request, 500, { ok: false, error: String(err?.message || "Publish failed") });
  }
}
