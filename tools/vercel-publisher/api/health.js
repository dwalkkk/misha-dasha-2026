import { PROJECTS, jsonResponse, optionsResponse } from "../lib/store.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function GET(request) {
  return jsonResponse(request, 200, {
    ok: true,
    storage: "vercel-blob",
    projects: Object.keys(PROJECTS),
    configured: Boolean(process.env.BLOB_READ_WRITE_TOKEN || process.env.BLOB_STORE_ID),
  });
}
