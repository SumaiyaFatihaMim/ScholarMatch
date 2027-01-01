import assert from "node:assert/strict";
import test from "node:test";

import { cvContentType, hasCvSignature, safeCvName } from "../lib/cv-file.ts";

const bytes = (text: string) => new TextEncoder().encode(text);

test("only supported CV types are accepted", () => {
  assert.equal(cvContentType("My CV.PDF"), "application/pdf");
  assert.equal(cvContentType("cv.md"), "text/plain");
  for (const name of ["cv.html", "cv.pdf.exe", "cv", ".constructor"]) assert.equal(cvContentType(name), null);
});

test("file content must match the extension", () => {
  assert.equal(hasCvSignature("cv.pdf", bytes("%PDF-1.7")), true);
  assert.equal(hasCvSignature("cv.pdf", bytes("<html>")), false);
  assert.equal(hasCvSignature("cv.docx", bytes("PK\u0003\u0004")), true);
  assert.equal(hasCvSignature("cv.txt", bytes("Plain CV")), true);
  assert.equal(hasCvSignature("cv.txt", new Uint8Array([77, 90, 0])), false);
});

test("stored names are safe for storage keys and headers", () => {
  assert.equal(safeCvName("My CV (2027).pdf"), "My CV (2027).pdf");
  assert.equal(safeCvName("../../9/evil\"\r\nX: y.pdf"), "9_evil_X_ y.pdf");
  assert.equal(safeCvName("সিভি.pdf"), "cv.pdf");
  assert.ok(safeCvName(`${"a".repeat(300)}.docx`).length <= 85);
});
