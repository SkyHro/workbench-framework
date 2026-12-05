import { createHash } from "node:crypto";
import { MAX_PACKAGE_BYTES } from "@skyhro/workbench-plugin-sdk";
import { parsePackage, metadata, type Entry, type Manifest } from "@skyhro/workbench-plugin-contract";
import { tMain } from "../i18n";

const DEFAULT_FALLBACK_MARKET = "http://127.0.0.1:4179/";
let configuredMarketUrl = "";

/** Configures fallback market base URL used when WORKBENCH_MARKET_URL is unset. */
export function setConfiguredMarketUrl(url: string): void {
  configuredMarketUrl = url.trim();
}

export function checkURL(url: URL): void {
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  if (url.username || url.password || !(url.protocol === "https:" || (loopback && url.protocol === "http:"))) {
    throw new Error(tMain("main.download.httpsRequired"));
  }
}

async function fetchResource(
  url: URL,
  limit: number,
  options: { allowNotFound?: boolean; errorPrefix?: string } = {},
): Promise<Buffer | null> {
  checkURL(url);
  try {
    const res = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(15000),
    });
    if (options.allowNotFound && res.status === 404) return null;
    if (!res.ok || !res.body) throw new Error("HTTP " + res.status);
    const chunks: Uint8Array[] = [];
    let count = 0;
    for await (const chunk of res.body) {
      count += chunk.length;
      if (count > limit) throw new Error(tMain("main.download.sizeExceeded"));
      chunks.push(chunk);
    }
    return Buffer.concat(chunks);
  } catch (e) {
    throw new Error(
      (options.errorPrefix ?? tMain("main.download.failed")) +
        (e instanceof Error ? e.message : ""),
    );
  }
}

export async function fetchPackage(url: URL, limit = MAX_PACKAGE_BYTES): Promise<Buffer> {
  return (await fetchResource(url, limit))!;
}

export async function fetchOptional(
  url: URL,
  limit = MAX_PACKAGE_BYTES,
  errorPrefix = tMain("main.download.noticeFailed"),
): Promise<Buffer | null> {
  return fetchResource(url, limit, { allowNotFound: true, errorPrefix });
}

export function marketURL(file: string, baseUrl?: string): URL {
  const base = baseUrl?.trim() || process.env.WORKBENCH_MARKET_URL || configuredMarketUrl || DEFAULT_FALLBACK_MARKET;
  return new URL(file, base.replace(/\/?$/, "/"));
}

export async function download(entry: Entry, baseUrl?: string): Promise<Manifest> {
  const url = marketURL(entry.id + "-" + entry.version + ".json", baseUrl);
  const bytes = await fetchPackage(url);
  if (createHash("sha256").update(bytes).digest("hex") !== entry.sha256) {
    throw new Error(tMain("main.download.checksumMismatch"));
  }
  const data = JSON.parse(bytes.toString("utf8"));
  if (
    data.id !== entry.id ||
    data.version !== entry.version ||
    data.apiVersion !== entry.apiVersion ||
    data.kind !== entry.kind
  ) {
    throw new Error(tMain("main.download.catalogMismatch"));
  }
  const plugin = parsePackage(data);
  if (JSON.stringify(metadata(plugin)) !== JSON.stringify(metadata(entry))) {
    throw new Error(tMain("main.download.detailMismatch"));
  }
  return plugin;
}
