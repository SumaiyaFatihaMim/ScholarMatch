import assert from "node:assert/strict";
import test from "node:test";

import {
  countryLabel,
  countryMatches,
  normalizeCountryCode,
  parseCountryList,
} from "../lib/countries.ts";

test("normalizeCountryCode maps aliases, names, and ISO-2 codes", () => {
  assert.equal(normalizeCountryCode("USA"), "US");
  assert.equal(normalizeCountryCode("United States of America"), "US");
  assert.equal(normalizeCountryCode("uk"), "GB");
  assert.equal(normalizeCountryCode("England"), "GB");
  assert.equal(normalizeCountryCode("Holland"), "NL");
  assert.equal(normalizeCountryCode("de"), "DE");
  assert.equal(normalizeCountryCode("All countries"), "");
  assert.equal(normalizeCountryCode(""), "");
  assert.equal(normalizeCountryCode("Unknown Land"), "");
});

test("parseCountryList deduplicates and normalizes comma-separated lists and arrays", () => {
  assert.deepEqual(parseCountryList("US, usa, United Kingdom, uk, Germany"), ["US", "GB", "DE"]);
  assert.deepEqual(parseCountryList(["Holland", "NL", "All countries", "Canada"]), ["NL", "CA"]);
  assert.deepEqual(parseCountryList(null), []);
});

test("countryLabel returns display name for codes and aliases", () => {
  assert.equal(countryLabel("US"), "United States");
  assert.equal(countryLabel("uk"), "United Kingdom");
  assert.equal(countryLabel("DE"), "Germany");
  assert.equal(countryLabel("CustomRegion"), "CustomRegion");
});

test("countryMatches matches ISO codes, aliases, and institution fallback when unknown", () => {
  assert.equal(countryMatches("US", "United States"), true);
  assert.equal(countryMatches("GB", ["US", "UK"]), true);
  assert.equal(countryMatches("DE", "Canada, Netherlands"), false);
  assert.equal(countryMatches("Unknown", "Germany", "Technical University of Munich, Germany"), true);
  assert.equal(countryMatches("Unknown", "Japan", "University of Oxford"), false);
  assert.equal(countryMatches("FR", "All countries"), true);
});
