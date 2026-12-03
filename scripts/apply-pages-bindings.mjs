// wrangler.toml 의 D1/R2 바인딩을 Pages 프로젝트(production, preview)에 붙입니다.
// env_vars 는 보내지 않습니다. 보내면 FAMILY_ACCESS_CODE 시크릿이 통째로 지워질 수 있습니다.
// 일반 변수는 wrangler.toml 이 배포 번들에 넣고, 가족 암호는 배포 전에 secret put 으로 넣습니다.

import { readFileSync } from "node:fs";

const project = "baby-album";
const token = process.env.CLOUDFLARE_API_TOKEN;
const accountId = process.env.CLOUDFLARE_ACCOUNT_ID;

if (!token || !accountId) {
  console.error("CLOUDFLARE_API_TOKEN 과 CLOUDFLARE_ACCOUNT_ID 가 필요합니다.");
  process.exit(1);
}

const toml = readFileSync(new URL("../wrangler.toml", import.meta.url), "utf8");

function quoted(key) {
  const match = toml.match(new RegExp(`^${key}\\s*=\\s*"([^"]*)"`, "m"));
  if (!match) throw new Error(`wrangler.toml 에 ${key} 가 없습니다.`);
  return match[1];
}

const databaseId = quoted("database_id");
const bucketName = quoted("bucket_name");
const compatibilityDate = quoted("compatibility_date");

const endpoint = `https://api.cloudflare.com/client/v4/accounts/${accountId}/pages/projects/${project}`;

async function api(method, body) {
  const response = await fetch(endpoint, {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const payload = await response.json();
  if (!response.ok || payload.success === false) {
    const errors = payload.errors ?? payload;
    console.error(JSON.stringify(errors));
    process.exit(1);
  }
  return payload.result;
}

function envConfig() {
  return {
    compatibility_date: compatibilityDate,
    d1_databases: { DB: { id: databaseId } },
    r2_buckets: { PHOTOS: { name: bucketName } },
  };
}

const current = await api("GET");
function hash(env) {
  return current.deployment_configs?.[env]?.wrangler_config_hash;
}

const production = envConfig();
const preview = envConfig();
if (hash("production")) production.wrangler_config_hash = hash("production");
if (hash("preview")) preview.wrangler_config_hash = hash("preview");

const updated = await api("PATCH", {
  deployment_configs: { production, preview },
});

function bound(config) {
  const d1 = config?.d1_databases?.DB;
  const r2 = config?.r2_buckets?.PHOTOS;
  return (d1?.id ?? d1?.database_id) === databaseId && (r2?.name ?? r2?.bucket_name) === bucketName;
}

const productionConfig = updated.deployment_configs?.production;
const previewConfig = updated.deployment_configs?.preview;
if (!bound(productionConfig) || !bound(previewConfig)) {
  console.error("D1 또는 R2 바인딩이 Pages 프로젝트에 붙지 않았습니다.");
  console.error(JSON.stringify({
    production: { d1: productionConfig?.d1_databases, r2: productionConfig?.r2_buckets },
    preview: { d1: previewConfig?.d1_databases, r2: previewConfig?.r2_buckets },
  }));
  process.exit(1);
}

console.log(`Pages 바인딩 적용: DB=${databaseId} PHOTOS=${bucketName} (production, preview)`);
