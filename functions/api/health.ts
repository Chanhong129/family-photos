import { api, json } from "../_lib/http";

export const onRequestGet = api(async () => json({ ok: true }));
