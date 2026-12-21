import assert from "node:assert/strict";
import test from "node:test";
import { buildLayout, GRACE_MS, onTime, passed, shuffle, validateAnswers } from "../src/lib/attempt-rules";

const rand = (n: number) => Math.floor(Math.random() * n);
const qs = [{ id: "q1", optionIds: ["a", "b", "c", "d"] }, { id: "q2", optionIds: ["e", "f", "g", "h"] }, { id: "q3", optionIds: ["i", "j", "k", "l"] }];

test("shuffle keeps every item", () => assert.deepEqual([...shuffle([1, 2, 3, 4, 5], rand)].sort(), [1, 2, 3, 4, 5]));
test("layout respects the per-attempt limit and keeps each question's own options", () => {
  const l = buildLayout(qs, 2, rand);
  assert.equal(l.length, 2);
  for (const e of l) assert.deepEqual([...e.optionIds].sort(), [...qs.find((q) => q.id === e.questionId)!.optionIds].sort());
  assert.equal(buildLayout(qs, null, rand).length, 3);
});
test("an option from another question is rejected", () => {
  const l = buildLayout(qs, null, rand);
  assert.equal(validateAnswers(l, { q1: "a", q2: null }), true);
  assert.equal(validateAnswers(l, { q1: "e" }), false);
  assert.equal(validateAnswers(l, { nope: "a" }), false);
});
test("grace period and pass mark", () => {
  assert.equal(onTime(1000 + GRACE_MS, 1000), true);
  assert.equal(onTime(1001 + GRACE_MS, 1000), false);
  assert.equal(passed(6, 10, 60), true);
  assert.equal(passed(5, 10, 60), false);
  assert.equal(passed(0, 0, 60), false);
});
