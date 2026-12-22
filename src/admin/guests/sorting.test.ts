import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import { defaultGuestSort, guestSortOptions, nextGuestSort, selectAdminGuests, sortAdminGuests } from "./sorting.ts";

const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Zoe", lastName: "Alfa", status: "pending", groupId: null }),
  Object.freeze({ id: "b", firstName: "Ada", lastName: "Beta", status: "attending", groupId: null, response: Object.freeze({ age: null, dietary: "Senza latte", source: "invitation", recordedAt: "2026-12-20T10:00:00Z" }) }),
  Object.freeze({ id: "c", firstName: "Ada", lastName: "Alfa", status: "declined", groupId: null }),
  Object.freeze({ id: "d", firstName: "Lia", lastName: "Beta", status: "attending", groupId: null }),
  Object.freeze({ id: "e", firstName: "Ada", lastName: "Beta", status: "pending", groupId: null }),
]);
const ids = (people: readonly Guest[]) => people.map(person => person.id);

test("default surname order uses first name and stable identity as secondary criteria", () => {
  assert.deepEqual(ids(sortAdminGuests(guests, defaultGuestSort)), ["c", "a", "b", "e", "d"]);
  assert.deepEqual(ids(guests), ["a", "b", "c", "d", "e"]);
});

test("name and surname sort independently in both directions", () => {
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "firstName", direction: "asc" })), ["c", "b", "e", "d", "a"]);
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "firstName", direction: "desc" })), ["a", "d", "c", "b", "e"]);
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "lastName", direction: "desc" })), ["b", "e", "d", "c", "a"]);
});

test("attendance and dietary grouping reverse without changing alphabetical ties", () => {
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "status", direction: "asc" })), ["b", "d", "c", "a", "e"]);
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "status", direction: "desc" })), ["a", "e", "c", "b", "d"]);
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "dietary", direction: "asc" })), ["b", "c", "a", "e", "d"]);
  assert.deepEqual(ids(sortAdminGuests(guests, { key: "dietary", direction: "desc" })), ["c", "a", "e", "d", "b"]);
});

test("every ordering is deterministic for shuffled homonyms and accent-equivalent names", () => {
  const people: readonly Guest[] = [...guests, { ...guests[1], id: "f", firstName: "Áda" }];
  for (const { sort } of guestSortOptions) {
    assert.deepEqual(ids(sortAdminGuests(people, sort)), ids(sortAdminGuests([...people].reverse(), sort)));
  }
});

test("column activation toggles its direction and starts a different column in ascending order", () => {
  const descending = nextGuestSort(defaultGuestSort, "lastName");
  assert.deepEqual(descending, { key: "lastName", direction: "desc" });
  assert.deepEqual(nextGuestSort(descending, "lastName"), defaultGuestSort);
  assert.deepEqual(nextGuestSort(descending, "firstName"), { key: "firstName", direction: "asc" });
});

test("filters precede sorting and sorting precedes page slicing", () => {
  assert.deepEqual(ids(selectAdminGuests(guests, { query: "ada", status: "all" }, { key: "status", direction: "asc" })), ["b", "c", "e"]);
  assert.deepEqual(ids(selectAdminGuests(guests, { query: "ada", status: "attending", dietaryOnly: true }, { key: "firstName", direction: "desc" })), ["b"]);
  const many: readonly Guest[] = [...Array.from({ length: 25 }, (_, i) => ({ ...guests[0], id: `p${i}`, firstName: "Anna" })), { ...guests[0], id: "last", firstName: "Zara" }];
  assert.equal(selectAdminGuests(many, { query: "", status: "all" }, { key: "firstName", direction: "desc" }).slice(0, 20)[0].id, "last");
});
