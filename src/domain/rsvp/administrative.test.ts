import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../guests/types.ts";
import { getGuestStatistics, selectGuests } from "../guests/guests.ts";
import { validateRsvp } from "./rsvp.ts";
import { invitationResponseProgress, recordAdministrativeResponse, resetAdministrativeResponse } from "./administrative.ts";

const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "one", firstName: "Alex", lastName: "Esempio", groupId: "family", status: "pending" }),
  Object.freeze({ id: "two", firstName: "Alex", lastName: "Esempio", groupId: null, status: "declined" }),
]);
const stamp = "2026-12-22T12:00:00.000Z";

test("manual attendance permits unknown age, distinctly from zero; public validation still requires age", () => {
  for (const [age, expected] of [["", null], [" ", null], ["0", 0], ["34", 34]] as const) {
    const result = recordAdministrativeResponse(guests, "one", { attendance: "attending", age, dietary: "  Senza latte  " }, stamp);
    assert.equal(result.kind, "saved");
    if (result.kind !== "saved") return;
    assert.deepEqual(result.guests[0].response, { age: expected, dietary: "Senza latte", source: "administrative", recordedAt: stamp });
    assert.equal(result.guests[0].status, "attending");
    assert.equal(result.guests[0].groupId, "family");
    assert.equal(result.guests[1], guests[1]);
  }
  assert.equal(validateRsvp({ attendance: "attending", age: "", dietary: "" }).kind, "invalid");
  assert.equal(guests[0].status, "pending");
});

test("manual responses reuse explicit choice, integer and dietary validation; invalid operations are atomic", () => {
  for (const age of ["-1", "1.5", "1,5", "2e1", "9007199254740992"]) {
    assert.equal(recordAdministrativeResponse(guests, "one", { attendance: "attending", age, dietary: "" }, stamp).kind, "invalid");
  }
  assert.equal(recordAdministrativeResponse(guests, "one", { attendance: null, age: "", dietary: "" }, stamp).kind, "invalid");
  assert.equal(recordAdministrativeResponse(guests, "one", { attendance: "attending", age: "", dietary: "x".repeat(1001) }, stamp).kind, "invalid");
  assert.equal(recordAdministrativeResponse(guests, "one", { attendance: "attending", age: "", dietary: "" }, "invalid").kind, "error");
  assert.equal(recordAdministrativeResponse(guests, "missing", { attendance: "declined", age: "", dietary: "" }, stamp).kind, "error");
});

test("correcting a response changes only the selected person and absence discards private attendance fields", () => {
  const saved = recordAdministrativeResponse(guests, "one", { attendance: "attending", age: "0", dietary: "private" }, stamp);
  assert.equal(saved.kind, "saved"); if (saved.kind !== "saved") return;
  const changed = recordAdministrativeResponse(saved.guests, "one", { attendance: "declined", age: "invalid", dietary: "x".repeat(1001) }, "2026-12-23T12:00:00Z");
  assert.equal(changed.kind, "saved"); if (changed.kind !== "saved") return;
  assert.deepEqual(changed.guests[0], { ...guests[0], status: "declined", response: { age: null, dietary: "", source: "administrative", recordedAt: "2026-12-23T12:00:00.000Z" } });
  assert.equal(saved.guests[0].response?.dietary, "private");
});

test("reset requires explicit confirmation, removes response details and changes the existing counters and filters", () => {
  const saved = recordAdministrativeResponse(guests, "one", { attendance: "attending", age: "", dietary: "private" }, stamp);
  assert.equal(saved.kind, "saved"); if (saved.kind !== "saved") return;
  assert.equal(resetAdministrativeResponse(saved.guests, "one", false).kind, "confirmation-required");
  assert.equal(resetAdministrativeResponse(saved.guests, "missing", true).kind, "error");
  assert.equal(getGuestStatistics(saved.guests).received, 2);
  const reset = resetAdministrativeResponse(saved.guests, "one", true);
  assert.equal(reset.kind, "reset"); if (reset.kind !== "reset") return;
  assert.equal(reset.guests[0].response, null);
  assert.equal(reset.guests[0].status, "pending");
  assert.equal(reset.guests[0].id, "one"); assert.equal(reset.guests[0].groupId, "family");
  assert.equal(getGuestStatistics(reset.guests).received, 1);
  assert.deepEqual(selectGuests(reset.guests, { query: "", status: "pending", sort: "asc" }).map(guest => guest.id), ["one"]);
  assert.deepEqual(invitationResponseProgress(["one", "two"], new Map(reset.guests.map(guest => [guest.id, guest]))), { total: 2, received: 1 });
});

test("invitation progress is derived by stable IDs and never counts a person twice", () => {
  const byId = new Map(guests.map(guest => [guest.id, guest]));
  assert.deepEqual(invitationResponseProgress(["two", "two", "one"], byId), { total: 2, received: 1 });
  assert.deepEqual(invitationResponseProgress([], byId), { total: 0, received: 0 });
});
