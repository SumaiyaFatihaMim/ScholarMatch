export type OpenAlexFetchOptions = {
  revalidate?: number;
  cache?: RequestCache;
  timeoutMs?: number;
  apiKey?: string;
  fetchImpl?: typeof fetch;
};

export function withOpenAlexApiKey(rawUrl: string, apiKey: string): string {
  const url = new URL(rawUrl);
  url.searchParams.set("api_key", apiKey);
  return url.toString();
}

export function withoutOpenAlexApiKey(rawUrl: string): string {
  const url = new URL(rawUrl);
  url.searchParams.delete("api_key");
  return url.toString();
}

/**
 * Calls OpenAlex using OPENALEX_API_KEY first when configured, and
 * automatically falls back to the free public endpoint if the keyed request
 * fails (non-2xx response, timeout, or network error).
 */
export async function fetchOpenAlexWithFallback(
  rawUrl: string,
  options: OpenAlexFetchOptions = {},
): Promise<{ response: Response; usedApiKey: boolean; fellBackToPublic: boolean }> {
  const doFetch = options.fetchImpl ?? fetch;
  const timeoutMs = options.timeoutMs ?? 10000;
  const apiKey = (options.apiKey ?? process.env.OPENALEX_API_KEY ?? "").trim();
  const publicUrl = withoutOpenAlexApiKey(rawUrl);

  const buildInit = (): RequestInit & { next?: { revalidate?: number } } => {
    const init: RequestInit & { next?: { revalidate?: number } } = {
      signal: AbortSignal.timeout(timeoutMs),
    };
    if (options.cache) {
      init.cache = options.cache;
    } else if (typeof options.revalidate === "number") {
      init.next = { revalidate: options.revalidate };
    }
    return init;
  };

  if (apiKey) {
    try {
      const keyedRes = await doFetch(withOpenAlexApiKey(publicUrl, apiKey), buildInit());
      if (keyedRes.ok) {
        return { response: keyedRes, usedApiKey: true, fellBackToPublic: false };
      }
      // Fall back to the free public endpoint on any non-2xx keyed response (e.g. 401/403/429/5xx)
      const publicRes = await doFetch(publicUrl, buildInit());
      return { response: publicRes, usedApiKey: false, fellBackToPublic: true };
    } catch {
      const publicRes = await doFetch(publicUrl, buildInit());
      return { response: publicRes, usedApiKey: false, fellBackToPublic: true };
    }
  }

  const publicRes = await doFetch(publicUrl, buildInit());
  return { response: publicRes, usedApiKey: false, fellBackToPublic: false };
}
