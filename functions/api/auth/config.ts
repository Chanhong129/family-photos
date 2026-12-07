import { adminEnabled } from "../../_lib/access";
import { accessRequired, api, json, storageLimit, truthy } from "../../_lib/http";

export const onRequestGet = api(async ({ env }) => {
  return json({
    accessCodeRequired: accessRequired(env),
    googleLoginEnabled: truthy(env.GOOGLE_LOGIN_ENABLED),
    storageLimitBytes: storageLimit(env),
    birthDate: env.BIRTH_DATE || "2026-08-14",
    appName: env.APP_NAME || "이솔 사진첩",
    adminEnabled: adminEnabled(env),
  });
});
