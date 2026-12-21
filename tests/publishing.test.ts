import assert from "node:assert/strict";
import test from "node:test";
import { allOk, courseChecklist, quizChecklist, validDuration } from "../src/lib/publishing";

test("quiz checklist blocks without approved questions or with a bad time limit", () => {
  assert.equal(allOk(quizChecklist({ approved: 0, durationMinutes: 20 })), false);
  assert.equal(allOk(quizChecklist({ approved: 3, durationMinutes: 0 })), false);
  assert.equal(allOk(quizChecklist({ approved: 3, durationMinutes: 181 })), false);
  assert.equal(allOk(quizChecklist({ approved: 1, durationMinutes: 20 })), true);
});
test("course checklist needs description and a ready file", () => {
  assert.equal(allOk(courseChecklist({ description: "short", readyMaterials: 2 })), false);
  assert.equal(allOk(courseChecklist({ description: "x".repeat(60), readyMaterials: 0 })), false);
  assert.equal(allOk(courseChecklist({ description: "x".repeat(60), readyMaterials: 1 })), true);
});
test("duration validation rejects non-integers", () => {
  assert.equal(validDuration(1.5), false);
  assert.equal(validDuration("20"), false);
  assert.equal(validDuration(180), true);
});
