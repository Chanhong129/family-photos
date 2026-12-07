import { requireAdmin } from "../_lib/access";
import { api, json, storageLimit } from "../_lib/http";
import { pruneDisplays, storageSummary } from "../_lib/prune";

export const onRequestGet = api(async ({ env }) => json(await storageSummary(env, storageLimit(env))));

export const onRequestPost = api(async ({ env, request }) => {
  const denied = await requireAdmin(env, request);
  if (denied instanceof Response) return denied;
  const limit = storageLimit(env);
  const prunedJustNow = await pruneDisplays(env, limit);
  const summary = await storageSummary(env, limit);
  return json({ ...summary, prunedJustNow });
});
