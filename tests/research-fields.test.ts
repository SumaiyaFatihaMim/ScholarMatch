import assert from "node:assert/strict";
import test from "node:test";

import { buildWorksParams, disciplineFieldId, parseFieldList } from "../lib/research-fields.ts";

test("broad disciplines filter by OpenAlex field while keeping the keyword", () => {
  const params = buildWorksParams("Machine Learning", "Computer Science & Engineering", ["US"]);
  assert.equal(params.get("search"), "Machine Learning");
  assert.match(params.get("filter") || "", /country_code:US,primary_topic\.field\.id:17$/);
});

test("specific topics are combined with the keyword", () => {
  const params = buildWorksParams("Machine Learning", "Robotics", ["US", "DE"]);
  assert.equal(params.get("search"), "(Machine Learning) AND (Robotics)");
  assert.doesNotMatch(params.get("filter") || "", /primary_topic/);
});

test("field-only and keyword-only searches work", () => {
  const discipline = buildWorksParams("", "Computer Science", ["US"]);
  assert.equal(discipline.has("search"), false);
  assert.equal(discipline.get("sort"), "cited_by_count:desc");
  assert.equal(buildWorksParams("", "Robotics", ["US"]).get("search"), "Robotics");
  assert.equal(buildWorksParams("NLP", null, ["US"]).get("search"), "NLP");
});

test("query syntax is neutralised and field lists are de-duplicated", () => {
  assert.equal(buildWorksParams('a" OR (b', null, ["US"]).get("search"), "a or b");
  assert.deepEqual(parseFieldList([" Robotics ", "robotics", "", "&", "NLP"]), ["Robotics", "NLP"]);
  assert.equal(disciplineFieldId("constructor"), null);
});
