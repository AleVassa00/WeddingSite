import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import { getGuestStatistics, selectGuests } from "../../domain/guests/guests.ts";
import { indexOrganization } from "../../domain/groups/groups.ts";
import { normalizeOrganizationOrder } from "../../domain/groups/ordering.ts";
import { moveOrderedItem } from "../../domain/groups/orderedMoves.ts";
import { createOrganizationState, reduceOrganization } from "./state.ts";
import type { Group } from "../../domain/groups/types.ts";

const groups: readonly Group[] = [
  { id: "a", name: "A", parentGroupId: null }, { id: "b", name: "B", parentGroupId: null },
  { id: "c", name: "C", parentGroupId: null }, { id: "child", name: "Child", parentGroupId: "a" },
  { id: "deep", name: "Deep", parentGroupId: "child" }, { id: "second", name: "Second", parentGroupId: "a" },
];
const guests: readonly Guest[] = [
  { id: "p1", firstName: "Zoe", lastName: "Prova", groupId: "a", status: "attending" },
  { id: "p2", firstName: "Ada", lastName: "Prova", groupId: "a", status: "declined" },
  { id: "p3", firstName: "Lia", lastName: "Prova", groupId: "a", status: "pending" },
  { id: "p4", firstName: "Eva", lastName: "Prova", groupId: null, status: "pending" },
];
const initial = () => createOrganizationState(groups, guests);
const ids = (state: ReturnType<typeof initial>, container: string | null, kind: "group" | "guest" = "group") =>
  state.order.find(list => list.containerId === container)![kind === "group" ? "groupIds" : "guestIds"];

test("manual order is container-relative, typed, serializable and initialized without copying entities", () => {
  const state = initial();
  assert.deepEqual(ids(state, null), ["a", "b", "c"]);
  assert.deepEqual(ids(state, "a"), ["child", "second"]);
  assert.deepEqual(ids(state, "a", "guest"), ["p1", "p2", "p3"]);
  assert.deepEqual(JSON.parse(JSON.stringify(state.order)), state.order);
  assert.equal(state.groups, groups); assert.equal(state.guests, guests);
});
test("reorders roots both ways and restores exact order with undo", () => {
  const state = initial();
  const up = reduceOrganization(state, { type: "move-item", item: { kind: "group", id: "c" }, destination: null, beforeId: "a" });
  assert.deepEqual(ids(up, null), ["c", "a", "b"]);
  assert.equal(up.groups, groups); assert.equal(up.guests, guests);
  assert.equal(reduceOrganization(up, { type: "undo-move" }).order, state.order);
  const down = reduceOrganization(state, { type: "move-item", item: { kind: "group", id: "a" }, destination: null, beforeId: null });
  assert.deepEqual(ids(down, null), ["b", "c", "a"]);
});
test("orders nested groups independently of roots and people", () => {
  const state = reduceOrganization(initial(), { type: "move-item", item: { kind: "group", id: "second" }, destination: "a", beforeId: "child" });
  assert.deepEqual(ids(state, "a"), ["second", "child"]);
  assert.deepEqual(ids(state, null), ["a", "b", "c"]);
  assert.deepEqual(ids(state, "a", "guest"), ["p1", "p2", "p3"]);
});
test("reorders guests without changing fields, membership, RSVP or alphabetical guest selectors", () => {
  const state = reduceOrganization(initial(), { type: "move-item", item: { kind: "guest", id: "p3" }, destination: "a", beforeId: "p1" });
  assert.deepEqual(ids(state, "a", "guest"), ["p3", "p1", "p2"]);
  assert.equal(state.guests, guests);
  assert.deepEqual(getGuestStatistics(state.guests), getGuestStatistics(guests));
  assert.deepEqual(selectGuests(state.guests, { query: "", status: "all", sort: "asc" }).map(g => g.id), ["p2", "p4", "p3", "p1"]);
  assert.deepEqual(indexOrganization(groups, guests, state.order).direct.get("a")?.map(g => g.id), ["p3", "p1", "p2"]);
});
test("cross-container placement updates membership and position in one action", () => {
  const before = initial();
  const moved = reduceOrganization(before, { type: "move-item", item: { kind: "group", id: "child" }, destination: null, beforeId: "b" });
  assert.deepEqual(ids(moved, null), ["a", "child", "b", "c"]);
  assert.deepEqual(ids(moved, "a"), ["second"]);
  assert.equal(moved.groups.find(g => g.id === "deep")?.parentGroupId, "child");
  assert.equal(moved.guests, guests);
  const undone = reduceOrganization(moved, { type: "undo-move" });
  assert.deepEqual(undone.groups, before.groups); assert.equal(undone.order, before.order);
});
test("guest transfer and extraction append, with no duplication and exact undo", () => {
  const state = initial();
  const moved = reduceOrganization(state, { type: "move-item", item: { kind: "guest", id: "p4" }, destination: "a", beforeId: "p2" });
  assert.deepEqual(ids(moved, "a", "guest"), ["p1", "p4", "p2", "p3"]);
  assert.deepEqual(ids(moved, null, "guest"), []);
  const extracted = reduceOrganization(moved, { type: "move-item", item: { kind: "guest", id: "p1" }, destination: null });
  assert.deepEqual(ids(extracted, "a", "guest"), ["p4", "p2", "p3"]);
  assert.equal(extracted.guests.find(g => g.id === "p1")?.status, "attending");
  assert.deepEqual(reduceOrganization(extracted, { type: "undo-move" }).guests, moved.guests);
});
test("creation, rename, deletion and batch assignment retain survivors and append newcomers", () => {
  let state = reduceOrganization(initial(), { type: "move-item", item: { kind: "group", id: "c" }, destination: null, beforeId: "a" });
  state = reduceOrganization(state, { type: "save-group", id: "new", editing: false, input: { name: "Nuovo", parentGroupId: null } });
  assert.deepEqual(ids(state, null), ["c", "a", "b", "new"]);
  state = reduceOrganization(state, { type: "save-group", id: "b", editing: true, input: { name: "Rinominato", parentGroupId: null } });
  assert.deepEqual(ids(state, null), ["c", "a", "b", "new"]);
  state = reduceOrganization(state, { type: "remove-group", id: "c", confirmed: true });
  assert.deepEqual(ids(state, null), ["a", "b", "new"]);
  state = reduceOrganization(state, { type: "assign-guests", ids: ["p3", "p1"], groupId: "b" });
  assert.deepEqual(ids(state, "a", "guest"), ["p2"]);
  assert.deepEqual(ids(state, "b", "guest"), ["p1", "p3"]);
});
test("guest edits keep order, removal prunes the ID, and a new guest is ungrouped", () => {
  let state = reduceOrganization(initial(), { type: "move-item", item: { kind: "guest", id: "p3" }, destination: "a", beforeId: "p1" });
  state = reduceOrganization(state, { type: "guest", action: { type: "save", id: "p1", editing: true, duplicateConfirmed: false, input: { firstName: "Zoe Maria", lastName: "Prova" } } });
  assert.deepEqual(ids(state, "a", "guest"), ["p3", "p1", "p2"]);
  state = reduceOrganization(state, { type: "guest", action: { type: "remove", id: "p1", confirmed: true } });
  assert.deepEqual(ids(state, "a", "guest"), ["p3", "p2"]);
  state = reduceOrganization(state, { type: "guest", action: { type: "save", id: "new", editing: false, duplicateConfirmed: false, input: { firstName: "Nuova", lastName: "Prova" } } });
  assert.deepEqual(ids(state, null, "guest"), ["p4", "new"]);
});
test("stale, foreign-kind anchors, cycles and manual sorting of the alphabetic pool are rejected atomically", () => {
  const state = reduceOrganization(initial(), { type: "move-item", item: { kind: "group", id: "b" }, destination: null, beforeId: "a" });
  for (const action of [
    { type: "move-item", item: { kind: "group", id: "a" }, destination: "deep", beforeId: null },
    { type: "move-item", item: { kind: "group", id: "a" }, destination: null, beforeId: "p4" },
    { type: "move-item", item: { kind: "guest", id: "p1" }, destination: "a", beforeId: "gone" },
    { type: "move-item", item: { kind: "guest", id: "p4" }, destination: null, beforeId: null },
  ] as const) {
    const result = reduceOrganization(state, action);
    assert.equal(result.groupOutcome?.kind, "error");
    assert.equal(result.groups, state.groups); assert.equal(result.guests, state.guests);
    assert.equal(result.order, state.order); assert.equal(result.lastMove, state.lastMove);
  }
});
test("same position, own anchor and already-last are no-ops without replacing undo", () => {
  const state = initial();
  for (const beforeId of ["a", "b"]) assert.equal(reduceOrganization(state, { type: "move-item", item: { kind: "group", id: "a" }, destination: null, beforeId }), state);
  assert.equal(reduceOrganization(state, { type: "move-item", item: { kind: "group", id: "c" }, destination: null, beforeId: null }), state);
});
test("normalization prunes obsolete order entries and retains type-specific order", () => {
  const state = initial();
  const normalized = normalizeOrganizationOrder(groups.slice(0, 3), [], state.order);
  assert.equal(normalized.length, 4);
  assert.deepEqual(normalized[0].groupIds, ["a", "b", "c"]);
  assert.deepEqual(normalized[1].groupIds, []);
});
test("deep hierarchies remain iterative under ordered extraction", () => {
  const tree = Array.from({ length: 20000 }, (_, i) => ({ id: `g${i}`, name: "Esempio", parentGroupId: i ? `g${i-1}` : null }));
  const order = normalizeOrganizationOrder(tree, []);
  const result = moveOrderedItem(tree, [], order, { kind: "group", id: "g10000" }, null, "g0");
  assert.deepEqual(result.order[0].groupIds, ["g10000", "g0"]);
  assert.equal(result.groups[19999].parentGroupId, "g19998");
});
