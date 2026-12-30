import assert from "node:assert/strict";
import test from "node:test";
import {
  fetchOpenAlexWithFallback,
  withOpenAlexApiKey,
  withoutOpenAlexApiKey,
} from "../lib/openalex.ts";

test("withOpenAlexApiKey and withoutOpenAlexApiKey manage api_key query param", () => {
  const base = "https://api.openalex.org/works?search=nlp&per_page=10";
  const keyed = withOpenAlexApiKey(base, "secret-key");
  assert.match(keyed, /api_key=secret-key/);
  assert.equal(withoutOpenAlexApiKey(keyed), base);
});

test("fetchOpenAlexWithFallback uses API key first when keyed request succeeds", async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ results: [] }), { status: 200 });
  };

  const result = await fetchOpenAlexWithFallback("https://api.openalex.org/works?search=ai", {
    apiKey: "test-key",
    fetchImpl: fakeFetch,
  });

  assert.equal(calls.length, 1);
  assert.match(calls[0], /api_key=test-key/);
  assert.equal(result.usedApiKey, true);
  assert.equal(result.fellBackToPublic, false);
  assert.equal(result.response.ok, true);
});

test("fetchOpenAlexWithFallback falls back to free public endpoint on non-2xx keyed response", async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("api_key=")) {
      return new Response("Rate limited", { status: 429 });
    }
    return new Response(JSON.stringify({ results: [{ id: "A1" }] }), { status: 200 });
  };

  const result = await fetchOpenAlexWithFallback("https://api.openalex.org/works?search=ml", {
    apiKey: "bad-or-limited-key",
    fetchImpl: fakeFetch,
  });

  assert.equal(calls.length, 2);
  assert.match(calls[0], /api_key=bad-or-limited-key/);
  assert.doesNotMatch(calls[1], /api_key=/);
  assert.equal(result.usedApiKey, false);
  assert.equal(result.fellBackToPublic, true);
  assert.equal(result.response.status, 200);
});

test("fetchOpenAlexWithFallback falls back to free public endpoint on thrown network error", async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    const url = String(input);
    calls.push(url);
    if (url.includes("api_key=")) {
      throw new Error("timeout");
    }
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const result = await fetchOpenAlexWithFallback("https://api.openalex.org/authors/A123", {
    apiKey: "flaky-key",
    fetchImpl: fakeFetch,
  });

  assert.equal(calls.length, 2);
  assert.doesNotMatch(calls[1], /api_key=/);
  assert.equal(result.fellBackToPublic, true);
  assert.equal(result.response.ok, true);
});

test("fetchOpenAlexWithFallback calls free public endpoint directly when no key is set", async () => {
  const calls: string[] = [];
  const fakeFetch: typeof fetch = async (input) => {
    calls.push(String(input));
    return new Response(JSON.stringify({ ok: true }), { status: 200 });
  };

  const result = await fetchOpenAlexWithFallback("https://api.openalex.org/authors/A456", {
    apiKey: "",
    fetchImpl: fakeFetch,
  });

  assert.equal(calls.length, 1);
  assert.doesNotMatch(calls[0], /api_key=/);
  assert.equal(result.usedApiKey, false);
  assert.equal(result.fellBackToPublic, false);
});
