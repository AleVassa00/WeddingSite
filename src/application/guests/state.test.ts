import assert from "node:assert/strict";
import test from "node:test";
import { getGuestStatistics } from "../../domain/guests/guests.ts";
import type { Guest } from "../../domain/guests/types.ts";
import { createGuestsState, reduceGuests } from "./state.ts";
import type { GuestsAction } from "./state.ts";

const initialGuests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "one", firstName: "Ada", lastName: "Esempio", status: "attending" as const, groupId: null }),
  Object.freeze({ id: "two", firstName: "Lia", lastName: "Prova", status: "declined" as const, groupId: null }),
]);

const addAction: GuestsAction = Object.freeze({
  type: "save", id: "deterministic-new", editing: false,
  input: Object.freeze({ firstName: "  Anna   Maria ", lastName: "D’Angelo" }),
  duplicateConfirmed: false,
});

test("initializes deterministic data and an empty outcome", () => {
  const state = createGuestsState(initialGuests);
  assert.deepEqual(state, { guests: initialGuests, outcome: null });
  assert.deepEqual(createGuestsState(initialGuests), state);
  assert.deepEqual(createGuestsState([]), { guests: [], outcome: null });
});

test("adds a guest using the supplied identifier and pending status", () => {
  const before = createGuestsState(initialGuests);
  const after = reduceGuests(before, addAction);
  assert.equal(after.outcome?.kind, "saved");
  assert.deepEqual(after.guests[2], {
    id: "deterministic-new", firstName: "Anna Maria", lastName: "D’Angelo", status: "pending", groupId: null,
  });
  assert.equal(before.guests.length, 2);
  assert.notEqual(after.guests, before.guests);
  assert.equal(after.guests[0], before.guests[0]);
});

test("edits a name while preserving identifier, attendance and unrelated records", () => {
  const before = createGuestsState(initialGuests);
  const after = reduceGuests(before, {
    type: "save", id: "one", editing: true,
    input: { firstName: "Ada Luisa", lastName: "Esempio" }, duplicateConfirmed: false,
  });
  assert.deepEqual(after.guests[0], { id: "one", firstName: "Ada Luisa", lastName: "Esempio", status: "attending", groupId: null });
  assert.equal(after.guests[1], before.guests[1]);
  assert.equal(before.guests[0].firstName, "Ada");
});

test("keeps the collection on unconfirmed deletion", () => {
  const before = createGuestsState(initialGuests);
  const after = reduceGuests(before, { type: "remove", id: "one", confirmed: false });
  assert.equal(after.outcome?.kind, "confirmation-required");
  assert.equal(after.guests, before.guests);
});

test("removes exactly the confirmed record without mutating initial data", () => {
  const before = createGuestsState(initialGuests);
  const after = reduceGuests(before, { type: "remove", id: "one", confirmed: true });
  assert.equal(after.outcome?.kind, "removed");
  assert.deepEqual(after.guests.map(g => g.id), ["two"]);
  assert.deepEqual(before.guests.map(g => g.id), ["one", "two"]);
});

test("invalid names keep the collection and expose validation errors", () => {
  const before = createGuestsState(initialGuests);
  for (const editing of [false, true]) {
    const after = reduceGuests(before, {
      type: "save", id: "one", editing,
      input: { firstName: "", lastName: "Esempio" }, duplicateConfirmed: false,
    });
    assert.equal(after.outcome?.kind, "invalid");
    assert.equal(after.guests, before.guests);
  }
});

test("missing records cannot be edited or deleted", () => {
  const before = createGuestsState(initialGuests);
  const edited = reduceGuests(before, {
    type: "save", id: "missing", editing: true,
    input: { firstName: "Ada", lastName: "Prova" }, duplicateConfirmed: false,
  });
  const removed = reduceGuests(before, { type: "remove", id: "missing", confirmed: true });
  assert.equal(edited.outcome?.kind, "not-found");
  assert.equal(removed.outcome?.kind, "not-found");
  assert.equal(edited.guests, before.guests);
  assert.equal(removed.guests, before.guests);
});

test("homonyms require confirmation and remain individual records", () => {
  const before = createGuestsState(initialGuests);
  const action: GuestsAction = { type: "save", id: "homonym", editing: false, input: initialGuests[0], duplicateConfirmed: false };
  const warning = reduceGuests(before, action);
  assert.equal(warning.outcome?.kind, "duplicate");
  assert.equal(warning.guests, before.guests);
  const confirmed = reduceGuests(warning, { ...action, duplicateConfirmed: true });
  assert.equal(confirmed.outcome?.kind, "saved");
  assert.equal(confirmed.guests.length, 3);
  assert.equal(confirmed.guests[2].id, "homonym");
  assert.equal(confirmed.guests[2].status, "pending");
  assert.equal(confirmed.guests[0].status, "attending");
});

test("editing into a homonym requires confirmation and retains the edited status", () => {
  const before = createGuestsState(initialGuests);
  const action: GuestsAction = { type: "save", id: "two", editing: true, input: initialGuests[0], duplicateConfirmed: false };
  const warning = reduceGuests(before, action);
  assert.equal(warning.outcome?.kind, "duplicate");
  assert.equal(warning.guests, before.guests);
  const after = reduceGuests(warning, { ...action, duplicateConfirmed: true });
  assert.equal(after.guests.length, 2);
  assert.equal(after.guests[1].id, "two");
  assert.equal(after.guests[1].status, "declined");
});

test("replaying an action against the same state is deterministic", () => {
  const before = Object.freeze(createGuestsState(initialGuests));
  assert.deepEqual(reduceGuests(before, addAction), reduceGuests(before, addAction));
  assert.equal(before.outcome, null);
  assert.equal(addAction.input.firstName, "  Anna   Maria ");
});

test("a conflicting identifier cannot corrupt the current collection", () => {
  const before = createGuestsState(initialGuests);
  const conflict = reduceGuests(before, { ...addAction, id: "one" });
  assert.equal(conflict.outcome?.kind, "id-conflict");
  assert.equal(conflict.guests, before.guests);
  assert.equal(reduceGuests(conflict, addAction).outcome?.kind, "saved");
  assert.deepEqual(before.guests, initialGuests);
  assert.equal(before.outcome, null);
});

test("statistics follow the same collection through addition, removal and empty state", () => {
  let state = createGuestsState(initialGuests);
  state = reduceGuests(state, addAction);
  assert.deepEqual(getGuestStatistics(state.guests), {
    totalGuests: 3, attending: 1, declining: 1, received: 2, pending: 1, responseRate: 67,
  });
  for (const guest of [...state.guests]) {
    state = reduceGuests(state, { type: "remove", id: guest.id, confirmed: true });
  }
  assert.deepEqual(getGuestStatistics(state.guests), {
    totalGuests: 0, attending: 0, declining: 0, received: 0, pending: 0, responseRate: 0,
  });
});
