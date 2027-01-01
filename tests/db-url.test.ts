import assert from "node:assert/strict";
import test from "node:test";

import { toTransactionPooler } from "../lib/db-url.ts";

test("Supabase session pooler URLs use the transaction pooler", () => {
  const host = "aws-0-example.pooler.supabase.com";
  const expected = `postgresql://postgres.ref:p%23ss%40@${host}:6543/postgres?sslmode=require`;
  assert.equal(toTransactionPooler(`postgresql://postgres.ref:p%23ss%40@${host}:5432/postgres?sslmode=require`), expected);
  assert.equal(toTransactionPooler(`postgresql://postgres.ref:p%23ss%40@${host}/postgres?sslmode=require`), expected);
  assert.equal(toTransactionPooler(expected), expected);
});

test("other database URLs are left unchanged", () => {
  for (const url of [
    "postgresql://postgres:secret@127.0.0.1:5432/scholarmatch",
    "postgresql://postgres:secret@db.ref.supabase.co:5432/postgres",
    "postgresql://u:p@x.pooler.supabase.com.example.com:5432/db",
    "not a url",
  ]) assert.equal(toTransactionPooler(url), url);
});
