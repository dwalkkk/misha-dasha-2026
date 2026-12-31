import { PROJECTS, jsonResponse, optionsResponse } from "../lib/github.js";

export async function OPTIONS(request) {
  return optionsResponse(request);
}

export async function GET(request) {
  return jsonResponse(request, 200, {
    ok: true,
    projects: Object.keys(PROJECTS),
    configured: Boolean(process.env.GITHUB_TOKEN),
  });
}
