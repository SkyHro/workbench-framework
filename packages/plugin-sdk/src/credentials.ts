import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";

export interface MarketCredential {
  namespace: string;
  publisher: string;
  token: string;
}

export function resolveMarketEndpoint(address: string, endpoint: string): URL {
  const url = new URL(endpoint, address.replace(/\/?$/, "/"));
  if (
    url.username ||
    url.password ||
    !(url.protocol === "https:" || (url.protocol === "http:" && ["127.0.0.1", "[::1]", "localhost"].includes(url.hostname)))
  ) {
    throw new Error("市场地址需要 HTTPS 或本机 HTTP");
  }
  return url;
}

export function normalizeMarketOrigin(address: string): string {
  const url = resolveMarketEndpoint(address, "");
  return url.href.replace(/\/?$/, "/");
}

function credentialsPath(): string {
  return process.env.WORKBENCH_CREDENTIALS_FILE || path.join(os.homedir(), ".workbench", "credentials.json");
}

function readAllCredentials(): Record<string, MarketCredential> {
  const file = credentialsPath();
  if (!existsSync(file)) return {};
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return parsed && typeof parsed === "object" ? (parsed as Record<string, MarketCredential>) : {};
  } catch {
    return {};
  }
}

export function saveMarketCredential(address: string, credential: MarketCredential): string {
  const file = credentialsPath();
  const origin = normalizeMarketOrigin(address);
  const all = readAllCredentials();
  all[origin] = credential;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(all, null, 2) + "\n", { mode: 0o600 });
  return file;
}

export function loadMarketToken(address: string): string | undefined {
  if (process.env.WORKBENCH_PUBLISH_TOKEN) return process.env.WORKBENCH_PUBLISH_TOKEN;
  const origin = normalizeMarketOrigin(address);
  return readAllCredentials()[origin]?.token;
}
