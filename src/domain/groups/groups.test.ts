import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../guests/types.ts";
import type { Group, GroupErrorCode } from "./types.ts";
import { GroupRuleError } from "./types.ts";
import { assignGuests, descendantIds, groupDestinations, groupPath, indexOrganization, itemContainer, moveOrganizationItem, moveTargetIds, removeGroup, saveGroup, visibleGroupRows } from "./groups.ts";

const groups: readonly Group[] = Object.freeze([
  Object.freeze({ id: "a", name: "Principale", parentGroupId: null }),
  Object.freeze({ id: "b", name: "Secondo", parentGroupId: "a" }),
  Object.freeze({ id: "c", name: "Terzo", parentGroupId: "b" }),
  Object.freeze({ id: "empty", name: "Vuoto", parentGroupId: null }),
]);
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "one", firstName: "Ada", lastName: "Esempio", status: "attending", groupId: "a" }),
  Object.freeze({ id: "two", firstName: "Lia", lastName: "Esempio", status: "declined", groupId: "c" }),
  Object.freeze({ id: "three", firstName: "Paolo", lastName: "Esempio", status: "pending", groupId: null }),
]);
function rejects(code: GroupErrorCode, operation: () => unknown) {
  assert.throws(operation, (error: unknown) => error instanceof GroupRuleError && error.code === code);
}

test("creates roots and subgroups, normalizes names, allows empty and same-named groups with unique IDs", () => {
  let list = saveGroup([], "root", { name: "  E\u0301sempio   Uno ", parentGroupId: null }, false);
  list = saveGroup(list, "child", { name: "Ésempio Uno", parentGroupId: "root" }, false);
  assert.deepEqual(list, [
    { id: "root", name: "Ésempio Uno", parentGroupId: null },
    { id: "child", name: "Ésempio Uno", parentGroupId: "root" },
  ]);
  assert.equal(indexOrganization(list).rootGroups, 1);
});

test("rejects invalid group names and reused identifiers", () => {
  for (const name of ["", "  ", "a".repeat(121), "A\u0000B"]) rejects("invalid-name", () => saveGroup(groups, "new", { name, parentGroupId: null }, false));
  rejects("duplicate-id", () => saveGroup(groups, "a", { name: "Altro", parentGroupId: null }, false));
  rejects("duplicate-id", () => indexOrganization([...groups, groups[0]]));
  rejects("duplicate-id", () => indexOrganization(groups, [...guests, guests[0]]));
});

test("renames and moves a subtree preserving IDs, descendants, membership and input arrays", () => {
  const moved = saveGroup(groups, "b", { name: "Rinominato", parentGroupId: "empty" }, true);
  assert.equal(moved[1].id, "b");
  assert.equal(moved[2], groups[2]);
  assert.equal(moved[0], groups[0]);
  assert.equal(groups[1].parentGroupId, "a");
  assert.equal(indexOrganization(moved, guests).totals.get("empty"), 1);
  assert.deepEqual(groupPath(indexOrganization(moved), "c").map(g => g.id), ["empty", "b", "c"]);
  const root = saveGroup(moved, "b", { name: "Rinominato", parentGroupId: null }, true);
  assert.equal(root[1].parentGroupId, null);
  assert.equal(root[2].parentGroupId, "b");
});

test("prevents self-parenting and indirect cycles and excludes them from destinations", () => {
  for (const parentGroupId of ["a", "b", "c"]) rejects("cycle", () => saveGroup(groups, "a", { name: "Principale", parentGroupId }, true));
  rejects("cycle", () => indexOrganization([{ id: "a", name: "A", parentGroupId: "b" }, { id: "b", name: "B", parentGroupId: "a" }]));
  rejects("cycle", () => indexOrganization([{ id: "self", name: "A", parentGroupId: "self" }]));
  assert.deepEqual(groupDestinations(indexOrganization(groups), "a").map(g => g.id), ["empty"]);
  assert.deepEqual([...descendantIds(indexOrganization(groups), "a")], ["b", "c"]);
});

test("rejects missing parent, group, membership or person references before changing data", () => {
  rejects("missing-group", () => saveGroup(groups, "new", { name: "Nuovo", parentGroupId: "missing" }, false));
  rejects("missing-group", () => saveGroup(groups, "missing", { name: "Nuovo", parentGroupId: null }, true));
  rejects("missing-group", () => indexOrganization([{ id: "orphan", name: "A", parentGroupId: "missing" }]));
  rejects("missing-group", () => indexOrganization(groups, [{ ...guests[0], groupId: "missing" }]));
  rejects("missing-group", () => assignGuests(groups, guests, ["one"], "missing"));
  rejects("invalid-guest", () => assignGuests(groups, guests, ["one", "missing"], "b"));
  rejects("invalid-guest", () => assignGuests(groups, guests, [], null));
  rejects("missing-group", () => removeGroup(groups, guests, "missing", true));
  rejects("missing-group", () => descendantIds(indexOrganization(groups), "missing"));
  rejects("missing-group", () => groupPath(indexOrganization(groups), "missing"));
});

test("assigns and moves multiple existing people with a single direct membership and no duplication", () => {
  const assigned = assignGuests(groups, guests, ["one", "three", "three"], "b");
  assert.equal(assigned.length, guests.length);
  assert.deepEqual(assigned.map(g => g.groupId), ["b", "c", "b"]);
  assert.equal(assigned[1], guests[1]);
  for (let i = 0; i < assigned.length; i++) assert.deepEqual({ ...assigned[i], groupId: guests[i].groupId }, guests[i]);
  assert.equal(guests[0].groupId, "a");
  assert.equal(assignGuests(groups, assigned, ["one", "three"], "b"), assigned);
});

test("removes membership and retains individual identity, RSVP and unrelated information", () => {
  const source = [{ ...guests[0], futureField: "preserved" }];
  const ungrouped = assignGuests(groups, source, ["one"], null);
  assert.deepEqual(ungrouped[0], { ...source[0], groupId: null });
  assert.equal(indexOrganization(groups, ungrouped).ungroupedGuests, 1);
});

test("derives direct, subtree, root and overall counts without counting a person twice", () => {
  const index = indexOrganization(groups, guests);
  assert.equal(index.direct.get("a")?.length, 1);
  assert.equal(index.totals.get("a"), 2);
  assert.equal(index.totals.get("b"), 1);
  assert.equal(index.totals.get("c"), 1);
  assert.equal(index.totals.get("empty"), 0);
  assert.equal(index.totalGroups, 4);
  assert.equal(index.rootGroups, 2);
  assert.equal(index.groupedGuests, 2);
  assert.equal(index.ungroupedGuests, 1);
  assert.equal(indexOrganization([], []).totalGroups, 0);
});

test("only deletes explicitly confirmed empty groups, never guests or subgroups", () => {
  rejects("confirmation-required", () => removeGroup(groups, guests, "empty", false));
  for (const id of ["a", "b", "c"]) rejects("not-empty", () => removeGroup(groups, guests, id, true));
  const removed = removeGroup(groups, guests, "empty", true);
  assert.deepEqual(removed, groups.slice(0, 3));
  assert.equal(groups.length, 4);
  assert.equal(guests.length, 3);
});

test("derives expanded rows in preorder and contextual navigation without recursion", () => {
  const index = indexOrganization(groups, guests);
  assert.deepEqual(visibleGroupRows(index, null, new Set()).map(r => r.group.id), ["a", "empty"]);
  assert.deepEqual(visibleGroupRows(index, null, new Set(["a", "b"])).map(r => [r.group.id, r.depth]), [["a", 0], ["b", 1], ["c", 2], ["empty", 0]]);
  assert.deepEqual(visibleGroupRows(index, "b", new Set()).map(r => r.group.id), ["c"]);
});

test("handles a 20000-level hierarchy, traversal, movement and deep cycle detection without stack overflow", () => {
  const deep: Group[] = Array.from({ length: 20000 }, (_, i) => ({ id: `g${i}`, name: `Livello ${i}`, parentGroupId: i ? `g${i - 1}` : null }));
  const members: Guest[] = [{ ...guests[0], groupId: "g19999" }];
  const index = indexOrganization(deep, members);
  assert.equal(index.totals.get("g0"), 1);
  assert.equal(groupPath(index, "g19999").length, 20000);
  assert.equal(descendantIds(index, "g0").size, 19999);
  assert.equal(visibleGroupRows(index, null, new Set(deep.map(g => g.id))).length, 20000);
  assert.equal(groupDestinations(index, "g0").length, 0);
  rejects("cycle", () => saveGroup(deep, "g0", { name: "Radice", parentGroupId: "g19999" }, true));
  assert.equal(saveGroup(deep, "g10000", { name: "Nuova radice", parentGroupId: null }, true)[10000].parentGroupId, null);
});

test("move targets exclude the current container, self and every descendant", () => {
  const index = indexOrganization(groups, guests);
  assert.deepEqual([...moveTargetIds(index, guests, { kind: "group", id: "a" })], ["empty"]);
  const targets = moveTargetIds(index, guests, { kind: "group", id: "b" });
  assert.ok(targets.has(null)); assert.ok(targets.has("empty"));
  assert.equal(targets.has("a"), false); assert.equal(targets.has("b"), false); assert.equal(targets.has("c"), false);
  assert.equal(itemContainer(index, guests, { kind: "guest", id: "three" }), null);
});

test("moving a person only updates its direct membership and keeps all individual fields", () => {
  const result = moveOrganizationItem(groups, guests, { kind: "guest", id: "one" }, "empty");
  assert.equal(result.from, "a"); assert.equal(result.groups, groups);
  assert.deepEqual(result.guests[0], { ...guests[0], groupId: "empty" });
  assert.equal(result.guests[1], guests[1]);
  assert.equal(guests[0].groupId, "a");
});

test("moving a whole group keeps descendants, guests, names and identifiers", () => {
  const result = moveOrganizationItem(groups, guests, { kind: "group", id: "b" }, "empty");
  assert.equal(result.from, "a"); assert.equal(result.guests, guests);
  assert.deepEqual(result.groups[1], { ...groups[1], parentGroupId: "empty" });
  assert.equal(result.groups[2], groups[2]);
  assert.equal(indexOrganization(result.groups, result.guests).totals.get("empty"), 1);
});

test("moving to the current container is a no-op, while invalid moves are rejected atomically", () => {
  const same = moveOrganizationItem(groups, guests, { kind: "guest", id: "one" }, "a");
  assert.equal(same.groups, groups); assert.equal(same.guests, guests);
  rejects("cycle", () => moveOrganizationItem(groups, guests, { kind: "group", id: "a" }, "c"));
  rejects("missing-group", () => moveOrganizationItem(groups, guests, { kind: "group", id: "b" }, "missing"));
  rejects("invalid-guest", () => moveOrganizationItem(groups, guests, { kind: "guest", id: "missing" }, null));
});

test("moving never renormalizes names or discards other group information", () => {
  const source = [{ id: "source", name: "Nome  già presente", parentGroupId: null, futureField: "preserved" }, groups[3]];
  const moved = moveOrganizationItem(source, [], { kind: "group", id: "source" }, "empty");
  assert.deepEqual(moved.groups[0], { ...source[0], parentGroupId: "empty" });
  assert.equal(moved.groups[1], source[1]);
});
