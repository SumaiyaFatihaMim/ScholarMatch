import assert from "node:assert/strict";
import test from "node:test";

import { checkRateLimit, getClientIp, resetRateLimitsForTests } from "../lib/rate-limit.ts";

test("checkRateLimit allows requests up to limit, then blocks until window resets", () => {
  resetRateLimitsForTests();
  const base = 1_000_000;

  const r1 = checkRateLimit("signin:1.2.3.4", 2, 10_000, base);
  assert.equal(r1.allowed, true);
  assert.equal(r1.remaining, 1);

  const r2 = checkRateLimit("signin:1.2.3.4", 2, 10_000, base + 1000);
  assert.equal(r2.allowed, true);
  assert.equal(r2.remaining, 0);

  const r3 = checkRateLimit("signin:1.2.3.4", 2, 10_000, base + 2000);
  assert.equal(r3.allowed, false);
  assert.equal(r3.remaining, 0);
  assert.equal(r3.retryAfterSeconds, 8);

  const r4 = checkRateLimit("signin:1.2.3.4", 2, 10_000, base + 10_001);
  assert.equal(r4.allowed, true);
  assert.equal(r4.remaining, 1);
});

test("checkRateLimit isolates distinct keys", () => {
  resetRateLimitsForTests();
  const now = 5_000;
  assert.equal(checkRateLimit("key-a", 1, 60_000, now).allowed, true);
  assert.equal(checkRateLimit("key-a", 1, 60_000, now).allowed, false);
  assert.equal(checkRateLimit("key-b", 1, 60_000, now).allowed, true);
});

test("getClientIp prefers first x-forwarded-for IP then x-real-ip", () => {
  const fwd = new Request("https://example.com", {
    headers: { "x-forwarded-for": "203.0.113.10, 10.0.0.1", "x-real-ip": "198.51.100.5" },
  });
  assert.equal(getClientIp(fwd), "203.0.113.10");

  const real = new Request("https://example.com", {
    headers: { "x-real-ip": "198.51.100.5" },
  });
  assert.equal(getClientIp(real), "198.51.100.5");

  const none = new Request("https://example.com");
  assert.equal(getClientIp(none), "unknown");
});
