import assert from "node:assert/strict";
import test from "node:test";

import {
  activePlanId,
  DEFAULT_PLAN_CONFIG,
  formatPrice,
  isRenewalDue,
  limitLines,
  parsePlanConfig,
  yearlySavingPercent,
  type PlanConfig,
} from "../lib/plans.ts";

const copy = (): PlanConfig => structuredClone(DEFAULT_PLAN_CONFIG);
const errorOf = (value: unknown) => {
  const result = parsePlanConfig(value);
  return "error" in result ? result.error : "";
};

test("parsePlanConfig accepts the defaults unchanged", () => {
  assert.deepEqual(parsePlanConfig(DEFAULT_PLAN_CONFIG), { config: DEFAULT_PLAN_CONFIG });
});

test("parsePlanConfig tidies edits, restores order, and keeps the free plan free", () => {
  const edited = copy();
  edited.plans.reverse();
  const free = edited.plans.find((plan) => plan.id === "free")!;
  free.monthlyPrice = 50;
  free.features = ["  Tracker  ", "", "   "];
  edited.plans.find((plan) => plan.id === "plus")!.monthlyPrice = 9.999;

  const result = parsePlanConfig(edited);
  assert.ok("config" in result);
  assert.deepEqual(result.config.plans.map((plan) => plan.id), ["free", "plus", "pro"]);
  assert.equal(result.config.plans[0].monthlyPrice, 0);
  assert.deepEqual(result.config.plans[0].features, ["Tracker"]);
  assert.equal(result.config.plans[1].monthlyPrice, 10);
});

test("parsePlanConfig rejects unsafe or incomplete settings", () => {
  assert.ok(errorOf(null));
  assert.ok(errorOf({ ...copy(), currency: "XXX" }));
  assert.ok(errorOf({ ...copy(), plans: copy().plans.slice(0, 2) }));
  const duplicate = copy();
  duplicate.plans[2] = duplicate.plans[1];
  assert.ok(errorOf(duplicate));

  const cases: Array<(config: PlanConfig) => void> = [
    (config) => { config.plans[1].name = " "; },
    (config) => { config.plans[1].monthlyPrice = -1; },
    (config) => { config.plans[1].yearlyPrice = Number.NaN; },
    (config) => { config.plans[1].limits.aiCredits = 1.5; },
    (config) => { config.plans[1].limits.scholarRuns = -2; },
    (config) => { config.plans[2].limits.dailySends = 21; },
    (config) => { config.plans[2].limits.dailySends = 0; },
    (config) => { config.plans[2].features = Array(9).fill("x"); },
  ];
  for (const change of cases) {
    const config = copy();
    change(config);
    assert.ok(errorOf(config), change.toString());
  }
});

test("activePlanId falls back to free once the period ends", () => {
  const now = new Date("2027-01-02T00:00:00Z");
  assert.equal(activePlanId("pro", null, now), "pro");
  assert.equal(activePlanId("pro", new Date("2027-01-02T00:00:01Z"), now), "pro");
  assert.equal(activePlanId("pro", now, now), "free");
});

test("isRenewalDue opens two weeks before the end date", () => {
  const now = new Date("2027-01-01T00:00:00Z");
  assert.equal(isRenewalDue(null, now), false);
  assert.equal(isRenewalDue("2027-01-16T00:00:00Z", now), false);
  assert.equal(isRenewalDue("2027-01-15T00:00:00Z", now), true);
});

test("prices, savings, and limit lines read correctly", () => {
  const plus = copy().plans[1];
  assert.equal(yearlySavingPercent(plus), 16);
  assert.equal(yearlySavingPercent({ ...plus, yearlyPrice: 500 }), 0);
  assert.equal(formatPrice(9, "USD"), "$9");
  assert.equal(formatPrice(7.5, "USD"), "$7.50");
  assert.equal(formatPrice(1200, "BDT"), "৳1,200");
  assert.deepEqual(limitLines({ aiCredits: null, scholarRuns: 1, dailySends: 10 }), [
    "Unlimited AI credits a month",
    "1 Scholar match run a month",
    "10 outreach emails a day",
  ]);
});
