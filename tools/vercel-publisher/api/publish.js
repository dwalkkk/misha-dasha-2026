import {
  MAX_OVERRIDES_BYTES,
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
    const formatted = JSON.stringify(overrides, null, 2) + "\n";
    if (Buffer.byteLength(formatted, "utf8") > MAX_OVERRIDES_BYTES) {
      return jsonResponse(request, 413, { ok: false, error: "Overrides too large" });
    }

    const treeEntries = [];
    const blobs = Array.isArray(body?.blobs) ? body.blobs : [];
    if (blobs.length > 40) {
      return jsonResponse(request, 400, { ok: false, error: "Too many media files in one publish" });
    }
    for (const item of blobs) {
      const safePath = validateMediaPath(item?.path || "");
      const sha = String(item?.sha || "");
      if (!safePath || !/^[0-9a-f]{40}$/i.test(sha)) {
        return jsonResponse(request, 400, { ok: false, error: "Invalid media blob reference" });
      }
      treeEntries.push({ path: safePath, mode: "100644", type: "blob", sha });
    }

    const ovBlob = await ghFetch(ctx.cfg, "/git/blobs", {
      method: "POST",
      body: { content: Buffer.from(formatted, "utf8").toString("base64"), encoding: "base64" },
    });
    treeEntries.push({ path: "content-overrides.json", mode: "100644", type: "blob", sha: ovBlob.sha });

    const commitMsg = `Studio publish (${Object.keys(overrides.values).length} keys, ${blobs.length} media)`;

    async function commitOnce() {
      const ref = await ghFetch(ctx.cfg, `/git/ref/heads/${encodeURIComponent(ctx.cfg.branch)}`);
      const headSha = ref.object.sha;
      const headCommit = await ghFetch(ctx.cfg, `/git/commits/${headSha}`);
      const baseTreeSha = headCommit.tree.sha;
      const newTree = await ghFetch(ctx.cfg, "/git/trees", {
        method: "POST",
        body: { base_tree: baseTreeSha, tree: treeEntries },
      });
      const newCommit = await ghFetch(ctx.cfg, "/git/commits", {
        method: "POST",
        body: { message: commitMsg, tree: newTree.sha, parents: [headSha] },
      });
      await ghFetch(ctx.cfg, `/git/refs/heads/${encodeURIComponent(ctx.cfg.branch)}`, {
        method: "PATCH",
        body: { sha: newCommit.sha, force: false },
      });
      return newCommit.sha;
    }

    let sha;
    try {
      sha = await commitOnce();
    } catch (err) {
      if (err && err.status === 422) {
        sha = await commitOnce();
      } else {
        throw err;
      }
    }

    console.log(JSON.stringify({ event: "published", project: ctx.key, sha, mediaCount: blobs.length }));
    return jsonResponse(request, 200, {
      ok: true,
      sha,
      liveUrl: ctx.cfg.liveUrl,
    });
  } catch (err) {
    const status = typeof err?.status === "number" && err.status >= 400 && err.status < 600 ? err.status : 500;
    console.error(JSON.stringify({ event: "publish_error", project: ctx.key, status, message: String(err?.message || err) }));
    return jsonResponse(request, status, { ok: false, error: String(err?.message || "Publish failed") });
  }
}
