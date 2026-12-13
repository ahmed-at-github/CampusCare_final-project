import assert from "node:assert/strict";
import test from "node:test";
import { feedbackCsvCell } from "./feedbackExport.js";

test("CSV cells preserve quotes, commas, newlines and Unicode", () => {
  assert.equal(feedbackCsvCell('A "quoted", বাংলা\nsecond line'), '"A ""quoted"", বাংলা\nsecond line"');
});

test("CSV formulas are inert even after leading whitespace or control characters", () => {
  for (const value of ['=1+1', '+SUM(A1)', '-2+3', '@SUM(A1)', ' \t=1+1', '\tplain text', '\n=1+1', '\u0001@SUM(A1)']) {
    assert.equal(feedbackCsvCell(value), `"'${value}"`);
  }
  assert.equal(feedbackCsvCell("A useful suggestion"), '"A useful suggestion"');
});
