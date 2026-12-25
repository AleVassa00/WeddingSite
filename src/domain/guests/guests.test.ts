import assert from "node:assert/strict";
import test from "node:test";
import {
  addGuest, findDuplicateGuests, getGuestStatistics, normalizeGuestName,
  removeGuest, selectGuests, updateGuest, validateGuestName,
} from "./guests.ts";
import type { Guest, GuestMutation } from "./types.ts";

const original: readonly Guest[] = [
  { id: "one", firstName: "Anna Maria", lastName: "D’Angelo", status: "attending", groupId: null },
  { id: "two", firstName: "Élodie", lastName: "Esempio", status: "declined", groupId: null },
  { id: "three", firstName: "Paolo", lastName: "Prova", status: "pending", groupId: null },
];

function saved(result: GuestMutation) {
  assert.equal(result.kind, "saved");
  if (result.kind !== "saved") throw new Error("Salvataggio atteso.");
  return result;
}

test("creates a normalized guest with a stable independent ID and pending status", () => {
  const result = saved(addGuest(original, { firstName: "  Anna   Luisa ", lastName: " De  La‑Cruz " }, "new-id"));
  assert.deepEqual(result.guest, { id: "new-id", firstName: "Anna Luisa", lastName: "De La‑Cruz", status: "pending", groupId: null });
  assert.equal(result.guests.length, 4);
  assert.equal(original.length, 3);
  for (const id of ["one", "", "  "]) {
    assert.equal(addGuest(original, { firstName: "Ada", lastName: "Esempio" }, id).kind, "id-conflict");
  }
});

test("rejects empty names, overly long fields, digits and names without letters", () => {
  for (const name of ["", "  \t\n", "A".repeat(81), "Nome123", "---"]) {
    const result = validateGuestName({ firstName: name, lastName: name });
    assert.equal(result.valid, false);
    assert.ok(result.errors.firstName);
    assert.ok(result.errors.lastName);
    assert.equal(addGuest(original, { firstName: name, lastName: "Esempio" }, "new").kind, "invalid");
  }
  assert.equal(validateGuestName({ firstName: "A".repeat(80), lastName: "Prova" }).valid, true);
});

test("supports compound names, Unicode accents, apostrophes, hyphens and non-Latin letters", () => {
  assert.equal(normalizeGuestName("  E\u0301lodie\u00a0  Anne "), "Élodie Anne");
  for (const name of ["Élodie", "Jean-Luc", "D’Angelo", "D'Angelo", "Anna Maria", "李"]) {
    assert.equal(validateGuestName({ firstName: name, lastName: "De La‑Cruz" }).valid, true);
  }
});

test("finds likely duplicates after whitespace, case and typographic normalization", () => {
  assert.deepEqual(findDuplicateGuests(original, { firstName: " ANNA   MARIA ", lastName: "d'angelo" }).map(g => g.id), ["one"]);
  const composed = { id: "accent", firstName: "Élodie", lastName: "Prova", status: "pending", groupId: null } as const;
  assert.equal(findDuplicateGuests([composed], { firstName: "E\u0301LODIE", lastName: "prova" }).length, 1);
  assert.equal(findDuplicateGuests(original, original[0], "one").length, 0);
});

test("requires explicit confirmation to add a homonym and keeps both records separate", () => {
  const name = { firstName: "anna maria", lastName: "D'Angelo" };
  assert.equal(addGuest(original, name, "homonym").kind, "duplicate");
  const result = saved(addGuest(original, name, "homonym", true));
  assert.equal(result.guests.length, 4);
  assert.equal(result.guest.id, "homonym");
  assert.equal(result.guest.status, "pending");
  assert.equal(result.guests[0].id, "one");
  assert.equal(result.guests[0].status, "attending");
});

test("editing preserves ID and attendance and never mutates the previous list", () => {
  const result = saved(updateGuest(original, "two", { firstName: " Élodie  Anne ", lastName: "Prova" }));
  assert.equal(result.guest.id, "two");
  assert.equal(result.guest.status, "declined");
  assert.equal(result.guest.firstName, "Élodie Anne");
  assert.equal(original[1].firstName, "Élodie");
  assert.equal(updateGuest(original, "missing", original[0]).kind, "not-found");
  assert.equal(updateGuest(original, "two", { firstName: "", lastName: "Prova" }).kind, "invalid");
});

test("editing checks other records for homonyms and accepts an unchanged name", () => {
  assert.equal(updateGuest(original, "one", original[0]).kind, "saved");
  assert.equal(updateGuest(original, "two", original[0]).kind, "duplicate");
  const result = saved(updateGuest(original, "two", original[0], true));
  assert.equal(result.guest.id, "two");
  assert.equal(result.guest.status, "declined");
});

test("deletion requires confirmation and only removes the specified ID", () => {
  const homonyms = saved(addGuest(original, original[0], "homonym", true)).guests;
  assert.equal(removeGuest(homonyms, "one", false).kind, "confirmation-required");
  const result = removeGuest(homonyms, "one", true);
  assert.equal(result.kind, "removed");
  if (result.kind !== "removed") throw new Error("Eliminazione attesa.");
  assert.equal(result.guests.some(g => g.id === "one"), false);
  assert.equal(result.guests.some(g => g.id === "homonym"), true);
  assert.equal(homonyms.length, 4);
  assert.equal(removeGuest(original, "missing", true).kind, "not-found");
});

test("combines accent-insensitive search, attendance filters and alphabetical sorting", () => {
  assert.deepEqual(selectGuests(original, { query: "ELODIE", status: "declined", sort: "asc" }).map(g => g.id), ["two"]);
  assert.deepEqual(selectGuests(original, { query: "angelo ANNA", status: "attending", sort: "asc" }).map(g => g.id), ["one"]);
  assert.deepEqual(selectGuests(original, { query: "Anna", status: "declined", sort: "asc" }), []);
  assert.deepEqual(selectGuests(original, { query: "", status: "all", sort: "desc" }).map(g => g.id), ["three", "two", "one"]);
  assert.deepEqual(original.map(g => g.id), ["one", "two", "three"]);
});

test("sorts by surname then first name with a stable ID tie-breaker", () => {
  const list: readonly Guest[] = [
    { id: "c", firstName: "Zoe", lastName: "Esempio", status: "pending", groupId: null },
    { id: "b", firstName: "Ada", lastName: "Esempio", status: "pending", groupId: null },
    { id: "a", firstName: "Ada", lastName: "Esempio", status: "pending", groupId: null },
  ];
  assert.deepEqual(selectGuests(list, { query: "", status: "all", sort: "asc" }).map(g => g.id), ["a", "b", "c"]);
});

test("statistics update from the shared list after add and delete", () => {
  assert.deepEqual(getGuestStatistics(original), { totalGuests: 3, attending: 1, declining: 1, received: 2, pending: 1, responseRate: 67 });
  const added = saved(addGuest(original, { firstName: "Ada", lastName: "Esempio" }, "new")).guests;
  assert.equal(getGuestStatistics(added).pending, 2);
  assert.equal(getGuestStatistics(added).responseRate, 50);
  const result = removeGuest(added, "one", true);
  if (result.kind !== "removed") throw new Error("Eliminazione attesa.");
  assert.equal(getGuestStatistics(result.guests).attending, 0);
  assert.equal(getGuestStatistics(result.guests).received, 1);
});

test("empty lists have zero statistics, no results and a finite response rate", () => {
  assert.deepEqual(getGuestStatistics([]), { totalGuests: 0, attending: 0, declining: 0, pending: 0, received: 0, responseRate: 0 });
  assert.deepEqual(selectGuests([], { query: "", status: "all", sort: "asc" }), []);
  const guest = saved(addGuest([], { firstName: "Ada", lastName: "Esempio" }, "first"));
  assert.equal(guest.guests.length, 1);
});
