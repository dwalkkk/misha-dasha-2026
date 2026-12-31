import { getProject, jsonResponse, optionsResponse, readState } from "../lib/store.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function GET(request) {
  const ctx = getProject(request);
  if (!ctx) {
    return jsonResponse(request, 404, { ok: false, error: "Unknown project" });
  }
  try {
    const doc = await readState(ctx.key, ctx.cfg);
    return jsonResponse(request, 200, doc);
  } catch (err) {
    console.error(JSON.stringify({ event: "state_error", project: ctx.key, message: String(err?.message || err) }));
    return jsonResponse(request, 500, { ok: false, error: String(err?.message || "Failed to load state") });
  }
}
