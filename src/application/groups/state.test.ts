import assert from "node:assert/strict";
import test from "node:test";
import { getGuestStatistics } from "../../domain/guests/guests.ts";
import { indexOrganization } from "../../domain/groups/groups.ts";
import type { Guest } from "../../domain/guests/types.ts";
import type { Group } from "../../domain/groups/types.ts";
import { createOrganizationState, reduceOrganization } from "./state.ts";
import type { OrganizationAction } from "./state.ts";

const groups: readonly Group[] = Object.freeze([
  Object.freeze({ id: "root", name: "Radice", parentGroupId: null }),
  Object.freeze({ id: "child", name: "Figlio", parentGroupId: "root" }),
]);
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "one", firstName: "Ada", lastName: "Prova", status: "attending", groupId: "child" }),
  Object.freeze({ id: "two", firstName: "Lia", lastName: "Prova", status: "declined", groupId: null }),
]);

test("initializes a single deterministic source and rejects corrupt initial references", () => {
  const state = createOrganizationState(groups, guests);
  assert.equal(state.guests, guests);
  assert.equal(state.groups, groups);
  assert.deepEqual(state, createOrganizationState(groups, guests));
  assert.equal(state.outcome, null); assert.equal(state.groupOutcome, null);
  assert.throws(() => createOrganizationState([], guests));
  assert.deepEqual(createOrganizationState([], []).groups, []);
});

test("creates, renames, moves and promotes groups while preserving shared guests and descendants", () => {
  let state = createOrganizationState(groups, guests);
  state = reduceOrganization(state, { type: "save-group", id: "new", editing: false, input: { name: "Nuovo", parentGroupId: null } });
  state = reduceOrganization(state, { type: "save-group", id: "root", editing: true, input: { name: "Rinominato", parentGroupId: "new" } });
  assert.equal(state.groups[1], groups[1]);
  assert.equal(state.guests, guests);
  assert.equal(indexOrganization(state.groups, state.guests).totals.get("new"), 1);
  state = reduceOrganization(state, { type: "save-group", id: "child", editing: true, input: { name: "Figlio", parentGroupId: null } });
  assert.equal(state.groups[1].id, "child"); assert.equal(state.groups[1].parentGroupId, null);
  assert.equal(state.groupOutcome?.kind, "saved");
  assert.equal(groups.length, 2);
});

test("rejected cycles, missing references and invalid names retain both collections atomically", () => {
  const state = Object.freeze(createOrganizationState(groups, guests));
  const actions: OrganizationAction[] = [
    { type: "save-group", id: "root", editing: true, input: { name: "Radice", parentGroupId: "child" } },
    { type: "save-group", id: "new", editing: false, input: { name: "", parentGroupId: null } },
    { type: "save-group", id: "new", editing: false, input: { name: "Nuovo", parentGroupId: "missing" } },
    { type: "assign-guests", ids: ["one", "missing"], groupId: "root" },
    { type: "assign-guests", ids: ["one"], groupId: "missing" },
  ];
  for (const action of actions) {
    const result = reduceOrganization(state, action);
    assert.equal(result.groupOutcome?.kind, "error");
    assert.equal(result.groups, groups); assert.equal(result.guests, guests);
  }
});

test("coordinates assignment, transfer, no-op and removal of membership without changing RSVP statistics", () => {
  const initial = createOrganizationState(groups, guests);
  let state = reduceOrganization(initial, { type: "assign-guests", ids: ["one", "two"], groupId: "root" });
  assert.deepEqual(state.guests.map(g => g.groupId), ["root", "root"]);
  assert.deepEqual(getGuestStatistics(state.guests), getGuestStatistics(guests));
  const same = reduceOrganization(state, { type: "assign-guests", ids: ["one"], groupId: "root" });
  assert.equal(same.guests, state.guests);
  state = reduceOrganization(state, { type: "assign-guests", ids: ["one"], groupId: null });
  assert.equal(state.guests[0].groupId, null);
  assert.equal(indexOrganization(state.groups, state.guests).ungroupedGuests, 1);
  assert.equal(initial.guests[0].groupId, "child");
});

test("central guest edits appear in groups and preserve membership and RSVP", () => {
  const state = reduceOrganization(createOrganizationState(groups, guests), { type: "guest", action: {
    type: "save", id: "one", editing: true, input: { firstName: "Ada Maria", lastName: "Prova" }, duplicateConfirmed: false,
  } });
  const member = indexOrganization(state.groups, state.guests).direct.get("child")![0];
  assert.equal(member.firstName, "Ada Maria"); assert.equal(member.id, "one");
  assert.equal(member.status, "attending"); assert.equal(member.groupId, "child");
  assert.equal(state.groups, groups);
});

test("new guests start ungrouped and deletion removes membership without stale links or counts", () => {
  let state = createOrganizationState(groups, guests);
  state = reduceOrganization(state, { type: "guest", action: { type: "save", id: "new", editing: false, input: { firstName: "Anna", lastName: "Prova" }, duplicateConfirmed: false } });
  assert.equal(state.guests[2].groupId, null); assert.equal(state.guests[2].status, "pending");
  state = reduceOrganization(state, { type: "guest", action: { type: "remove", id: "one", confirmed: true } });
  assert.equal(indexOrganization(state.groups, state.guests).totals.get("root"), 0);
  assert.equal(getGuestStatistics(state.guests).totalGuests, 2);
  assert.equal(getGuestStatistics(state.guests).attending, 0);
  assert.equal(state.guests.some(g => g.id === "one"), false);
});

test("group removal only accepts confirmed empty groups and preserves every guest", () => {
  const before = createOrganizationState(groups, guests);
  assert.equal(reduceOrganization(before, { type: "remove-group", id: "root", confirmed: true }).groupOutcome?.kind, "error");
  let state = reduceOrganization(before, { type: "assign-guests", ids: ["one"], groupId: null });
  assert.equal(reduceOrganization(state, { type: "remove-group", id: "child", confirmed: false }).groupOutcome?.kind, "error");
  const people = state.guests;
  state = reduceOrganization(state, { type: "remove-group", id: "child", confirmed: true });
  assert.equal(state.groups.length, 1); assert.equal(state.guests, people);
  state = reduceOrganization(state, { type: "remove-group", id: "root", confirmed: true });
  assert.equal(state.groups.length, 0); assert.equal(state.guests, people);
});

test("deterministic replay keeps guest and group operation outcomes distinct", () => {
  const initial = Object.freeze(createOrganizationState(groups, guests));
  const action: OrganizationAction = { type: "assign-guests", ids: ["one"], groupId: "root" };
  assert.deepEqual(reduceOrganization(initial, action), reduceOrganization(initial, action));
  const assigned = reduceOrganization(initial, action);
  const edited = reduceOrganization(assigned, { type: "guest", action: { type: "save", id: "one", editing: true, input: { firstName: "Ada Maria", lastName: "Prova" }, duplicateConfirmed: false } });
  assert.equal(edited.groupOutcome, assigned.groupOutcome);
  assert.equal(edited.outcome?.kind, "saved");
  assert.equal(initial.groupOutcome, null);
});

test("coordinates a deep hierarchy without recursion or partial changes on a rejected move", () => {
  const deep: Group[] = Array.from({ length: 20000 }, (_, i) => ({ id: `g${i}`, name: `Livello ${i}`, parentGroupId: i ? `g${i - 1}` : null }));
  const state = createOrganizationState(deep, [{ ...guests[0], groupId: "g19999" }]);
  const rejected = reduceOrganization(state, { type: "save-group", id: "g0", editing: true, input: { name: "Radice", parentGroupId: "g19999" } });
  assert.equal(rejected.groupOutcome?.kind, "error");
  assert.equal(rejected.groups, state.groups); assert.equal(rejected.guests, state.guests);
  const promoted = reduceOrganization(state, { type: "save-group", id: "g10000", editing: true, input: { name: "Radice autonoma", parentGroupId: null } });
  const index = indexOrganization(promoted.groups, promoted.guests);
  assert.equal(index.totals.get("g0"), 0); assert.equal(index.totals.get("g10000"), 1);
  assert.equal(promoted.guests, state.guests);
});

test("a move and undo restore membership without changing ID, RSVP or guest statistics", () => {
  const initial = createOrganizationState(groups, guests);
  const moved = reduceOrganization(initial, { type: "move-item", item: { kind: "guest", id: "one" }, destination: "root" });
  assert.equal(moved.groupOutcome?.kind, "moved");
  assert.deepEqual(moved.lastMove, { item: { kind: "guest", id: "one" }, from: "child", to: "root", order: initial.order });
  assert.deepEqual(getGuestStatistics(moved.guests), getGuestStatistics(initial.guests));
  const undone = reduceOrganization(moved, { type: "undo-move" });
  assert.deepEqual(undone.guests, initial.guests); assert.equal(undone.groups, initial.groups);
  assert.equal(undone.groupOutcome?.kind, "undone"); assert.equal(undone.lastMove, null);
  assert.equal(reduceOrganization(undone, { type: "undo-move" }), undone);
});

test("moving and undoing a hierarchy preserves every descendant and direct member", () => {
  const initial = createOrganizationState(groups, guests);
  const moved = reduceOrganization(initial, { type: "move-item", item: { kind: "group", id: "child" }, destination: null });
  assert.equal(moved.groups[1].parentGroupId, null); assert.equal(moved.guests, guests);
  const undone = reduceOrganization(moved, { type: "undo-move" });
  assert.deepEqual(undone.groups, initial.groups); assert.equal(undone.guests, guests);
});

test("invalid drop requests never change the collections or overwrite an available undo", () => {
  const moved = reduceOrganization(createOrganizationState(groups, guests), { type: "move-item", item: { kind: "guest", id: "two" }, destination: "root" });
  for (const action of [
    { type: "move-item", item: { kind: "group", id: "root" }, destination: "child" },
    { type: "move-item", item: { kind: "guest", id: "one" }, destination: "missing" },
  ] as const) {
    const rejected = reduceOrganization(moved, action);
    assert.equal(rejected.groupOutcome?.kind, "error");
    assert.equal(rejected.guests, moved.guests); assert.equal(rejected.groups, moved.groups); assert.equal(rejected.lastMove, moved.lastMove);
  }
});

test("assigning people already at the destination preserves undo and emits no assignment success", () => {
  const initial = createOrganizationState(groups, guests);
  const moved = reduceOrganization(initial, { type: "move-item", item: { kind: "guest", id: "one" }, destination: null });
  const unchanged = reduceOrganization(moved, { type: "assign-guests", ids: ["one", "two"], groupId: null });
  assert.equal(unchanged, moved);
  assert.equal(unchanged.groupOutcome?.kind, "moved");
  assert.equal(reduceOrganization(unchanged, { type: "save-group", id: "child", editing: true,
    input: { name: " Figlio ", parentGroupId: "root" } }), moved);
  const undone = reduceOrganization(unchanged, { type: "undo-move" });
  assert.deepEqual(undone.guests, initial.guests);
  assert.deepEqual(undone.order, initial.order);
  assert.equal(reduceOrganization(undone, { type: "assign-guests", ids: ["one"], groupId: "child" }), undone);
});

test("subsequent mutations clear undo instead of reverting unrelated updates", () => {
  const moved = reduceOrganization(createOrganizationState(groups, guests), { type: "move-item", item: { kind: "guest", id: "one" }, destination: "root" });
  const mutations: OrganizationAction[] = [
    { type: "guest", action: { type: "remove", id: "one", confirmed: true } },
    { type: "save-group", id: "root", input: { name: "Altro nome", parentGroupId: null }, editing: true },
    { type: "assign-guests", ids: ["two"], groupId: "child" },
  ];
  for (const action of mutations) assert.equal(reduceOrganization(moved, action).lastMove, null);
});

test("a no-op move neither creates undo nor changes state", () => {
  const initial = createOrganizationState(groups, guests);
  assert.equal(reduceOrganization(initial, { type: "move-item", item: { kind: "group", id: "root" }, destination: null }), initial);
});
