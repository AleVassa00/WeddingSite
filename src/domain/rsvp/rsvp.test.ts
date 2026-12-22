import assert from "node:assert/strict";
import test from "node:test";
import { isRsvpExpired, rsvpRecipientState, validateRsvp } from "./rsvp.ts";

test("RSVP requires an explicit attendance choice", () => {
  assert.deepEqual(validateRsvp({ attendance: null, age: "", dietary: "" }).kind, "invalid");
});

test("attendance accepts newborns and whole nonnegative ages, trims dietary text", () => {
  for (const age of ["0", "32", " 1 "]) {
    assert.deepEqual(validateRsvp({ attendance: "attending", age, dietary: "  Senza latte  " }), {
      kind: "valid", response: { attendance: "attending", age: Number(age), dietary: "Senza latte" },
    });
  }
});

test("attendance rejects missing, negative, decimal and malformed ages", () => {
  for (const age of ["", " ", "-1", "1.5", "1,5", "2e1", "Infinity", "abc", "9007199254740992"]) {
    const result = validateRsvp({ attendance: "attending", age, dietary: "" });
    assert.equal(result.kind, "invalid", age);
    if (result.kind === "invalid") assert.ok(result.errors.age);
  }
});

test("dietary text is optional and bounded; absence discards all attendance-only fields", () => {
  assert.equal(validateRsvp({ attendance: "attending", age: "20", dietary: "" }).kind, "valid");
  assert.equal(validateRsvp({ attendance: "attending", age: "20", dietary: "a".repeat(1000) }).kind, "valid");
  assert.equal(validateRsvp({ attendance: "attending", age: "20", dietary: "a".repeat(1001) }).kind, "invalid");
  const draft = Object.freeze({ attendance: "declined" as const, age: "invalid", dietary: "a".repeat(1001) });
  assert.deepEqual(validateRsvp(draft), { kind: "valid", response: { attendance: "declined" } });
  assert.equal(draft.age, "invalid");
});

test("configured deadline includes the full UTC day and fails closed on invalid dates", () => {
  assert.equal(isRsvpExpired("2027-07-31", new Date("2027-07-31T23:59:59.999Z")), false);
  assert.equal(isRsvpExpired("2027-07-31", new Date("2027-08-01T00:00:00Z")), true);
  assert.equal(isRsvpExpired("invalid", new Date()), true);
  assert.equal(isRsvpExpired("2027-07-31", new Date("invalid")), true);
});

test("homonymous recipients retain independent reply states through stable IDs", () => {
  const people = [
    { id: "one", firstName: "Alex", lastName: "Example", responseStatus: "answered" as const },
    { id: "two", firstName: "Alex", lastName: "Example", responseStatus: "pending" as const },
  ];
  assert.equal(rsvpRecipientState(people, "one"), "answered");
  assert.equal(rsvpRecipientState(people, "two"), "pending");
  assert.equal(rsvpRecipientState(people, "Alex Example"), "invalid");
});
