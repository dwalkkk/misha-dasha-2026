import { getProject, ghFetch, jsonResponse, optionsResponse } from "../lib/github.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function GET(request) {
  const ctx = getProject(request);
  if (!ctx) {
    return jsonResponse(request, 404, { ok: false, error: "Unknown project" });
  }
  try {
    const file = await ghFetch(
      ctx.cfg,
      `/contents/content-overrides.json?ref=${encodeURIComponent(ctx.cfg.branch)}`
    );
    const raw = Buffer.from(String(file.content || "").replace(/\s+/g, ""), "base64").toString("utf8");
    const doc = JSON.parse(raw.replace(/^\uFEFF/, ""));
    return jsonResponse(request, 200, doc);
  } catch (err) {
    const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
    console.error(JSON.stringify({ event: "state_error", project: ctx.key, status, message: String(err?.message || err) }));
    return jsonResponse(request, status, { ok: false, error: String(err?.message || "Failed to load state") });
  }
}
