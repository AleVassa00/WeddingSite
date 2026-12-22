import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import { getGuestStatistics, selectGuests } from "../../domain/guests/guests.ts";
import { createOrganizationState, reduceOrganization } from "../groups/state.ts";
import { applyGuestEdit, guestEditRemovalMessage } from "./edit.ts";
import type { GuestEditDraft } from "./contracts.ts";

const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", groupId: "g", status: "attending", response: Object.freeze({ age: 0, dietary: "Senza latte", source: "invitation", recordedAt: "2026-12-20T10:00:00.000Z" }) }),
  Object.freeze({ id: "b", firstName: "Lia", lastName: "Esempio", groupId: null, status: "pending" }),
]);
const initial = () => createOrganizationState([{ id: "g", name: "Famiglia", parentGroupId: null }], guests, [{ id: "i", recipientIds: ["a", "b"] }]);
const draft: GuestEditDraft = { firstName: "Adriana", lastName: "Esempio", status: "attending", age: "34", dietary: "Nuova esigenza" };
const confirmations = { duplicateConfirmed: false, responseRemovalConfirmed: false };
const stamp = "2026-12-22T12:00:00.000Z";

test("combined save atomically applies name and RSVP while preserving stable identity and all associations", () => {
  const state = initial();
  const action = { type: "edit-guest", guestId: "a", draft, confirmations, recordedAt: stamp } as const;
  const next = reduceOrganization(state, action);
  assert.equal(next.editOutcome?.kind, "saved");
  assert.deepEqual(next, reduceOrganization(state, action));
  assert.deepEqual(next.guests[0], { ...guests[0], firstName: "Adriana", response: { age: 34, dietary: "Nuova esigenza", source: "administrative", recordedAt: stamp } });
  assert.equal(next.guests[1], guests[1]);
  assert.equal(next.invitations, state.invitations); assert.equal(next.groups, state.groups); assert.equal(next.order, state.order); assert.equal(next.linkState, state.linkState);
  assert.equal(guests[0].firstName, "Ada");
});

test("invalid name, RSVP, timestamp, missing identity and unconfirmed duplicates never leave partial changes", () => {
  for (const [input, id, date, kind] of [
    [{ ...draft, firstName: "" }, "a", stamp, "invalid-name"],
    [{ ...draft, age: "-1" }, "a", stamp, "invalid-response"],
    [{ ...draft, dietary: "x".repeat(1001) }, "a", stamp, "invalid-response"],
    [draft, "a", "invalid", "error"], [draft, "missing", stamp, "error"],
    [{ ...draft, firstName: "Lia" }, "a", stamp, "duplicate"],
  ] as const) {
    const result = applyGuestEdit(guests, id, input, confirmations, date);
    assert.equal(result.outcome.kind, kind); assert.equal(result.guests, guests);
  }
  const duplicate = applyGuestEdit(guests, "a", { ...draft, firstName: "Lia" }, { ...confirmations, duplicateConfirmed: true }, stamp);
  assert.equal(duplicate.outcome.kind, "saved"); assert.equal(duplicate.guests[0].response?.age, 34);
});

test("name-only edits and no-op saves preserve response metadata and do not invent missing origins", () => {
  const result = applyGuestEdit(guests, "a", { ...draft, age: "0", dietary: "Senza latte" }, confirmations, stamp);
  assert.equal(result.outcome.kind, "saved"); assert.equal(result.guests[0].response, guests[0].response);
  const legacy: readonly Guest[] = [{ ...guests[0], response: undefined }];
  const saved = applyGuestEdit(legacy, "a", { ...draft, age: "", dietary: "" }, confirmations, stamp);
  assert.equal(saved.outcome.kind, "saved"); assert.equal(saved.guests[0].response, undefined);
});

test("reset and removal of known details require confirmation; an unconfirmed reset cannot rename the person", () => {
  for (const input of [{ ...draft, status: "pending" as const }, { ...draft, status: "declined" as const }, { ...draft, age: "" }, { ...draft, dietary: " " }]) {
    assert.ok(guestEditRemovalMessage(guests[0], input));
    const rejected = applyGuestEdit(guests, "a", input, confirmations, stamp);
    assert.equal(rejected.outcome.kind, "confirmation-required"); assert.equal(rejected.guests, guests);
    const confirmed = applyGuestEdit(guests, "a", input, { ...confirmations, responseRemovalConfirmed: true }, stamp);
    assert.equal(confirmed.outcome.kind, "saved"); assert.equal(confirmed.guests[0].firstName, "Adriana");
    if (input.status === "pending") { assert.equal(confirmed.guests[0].status, "pending"); assert.equal(confirmed.guests[0].response, null); }
    if (input.status === "declined") { assert.equal(confirmed.guests[0].response?.age, null); assert.equal(confirmed.guests[0].response?.dietary, ""); }
  }
});

test("manual unknown age remains distinct from zero and invalid response state is rejected", () => {
  for (const [age, value] of [["", null], ["0", 0]] as const) {
    const saved = applyGuestEdit(guests, "b", { ...draft, firstName: "Lia", age }, confirmations, stamp);
    assert.equal(saved.outcome.kind, "saved"); assert.equal(saved.guests[1].response?.age, value);
  }
  const invalid = applyGuestEdit(guests, "a", { ...draft, status: "unknown" } as unknown as GuestEditDraft, confirmations, stamp);
  assert.equal(invalid.outcome.kind, "error"); assert.equal(invalid.guests, guests);
});

test("the dietary predicate combines with search and attendance and is resolved before pagination", () => {
  const people: readonly Guest[] = [
    ...Array.from({ length: 25 }, (_, index): Guest => ({ id: `p${index}`, firstName: "Ada", lastName: `Esempio ${index}`, status: "pending", groupId: null })),
    guests[0], { ...guests[0], id: "old", status: "declined" }, { ...guests[0], id: "empty", response: { ...guests[0].response!, dietary: "  " } },
  ];
  const result = selectGuests(people, { query: "ada", status: "all", sort: "asc", dietaryOnly: true });
  assert.deepEqual(result.map(person => person.id), ["a"]);
  assert.equal(result.slice(0, 20).length, 1);
  assert.deepEqual(selectGuests(people, { query: "ada", status: "declined", sort: "asc", dietaryOnly: true }), []);
});

test("combined reset updates counters and dietary filters while response-only edits retain organizational undo", () => {
  const moved = reduceOrganization(initial(), { type: "move-item", item: { kind: "guest", id: "a" }, destination: null });
  const changed = reduceOrganization(moved, { type: "edit-guest", guestId: "a", draft: { ...draft, firstName: "Ada", status: "pending" }, confirmations: { ...confirmations, responseRemovalConfirmed: true }, recordedAt: stamp });
  assert.equal(changed.lastMove, moved.lastMove);
  assert.equal(getGuestStatistics(changed.guests).received, 0);
  assert.equal(selectGuests(changed.guests, { query: "", status: "all", sort: "asc", dietaryOnly: true }).length, 0);
  const undone = reduceOrganization(changed, { type: "undo-move" });
  assert.equal(undone.guests[0].groupId, "g"); assert.equal(undone.guests[0].status, "pending"); assert.equal(undone.guests[0].response, null);
});
