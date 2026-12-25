import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import type { Group } from "../../domain/groups/types.ts";
import type { Invitation, InvitationSelection } from "../../domain/invitations/types.ts";
import { findInvitationOverlaps, invitationTitleMaxLength, validateInvitations } from "../../domain/invitations/invitations.ts";
import { getGuestStatistics } from "../../domain/guests/guests.ts";
import { createOrganizationState, reduceOrganization } from "../groups/state.ts";
import type { OrganizationAction } from "../groups/state.ts";
import { createInvitationsState, reduceInvitations } from "./state.ts";
import { previewInvitation } from "./selection.ts";

const groups: readonly Group[] = Object.freeze([
  Object.freeze({ id: "root", name: "Radice", parentGroupId: null }),
  Object.freeze({ id: "child", name: "Figlio", parentGroupId: "root" }),
  Object.freeze({ id: "other", name: "Altro", parentGroupId: null }),
]);
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "one", firstName: "Ada", lastName: "Prova", status: "attending", groupId: "root" }),
  Object.freeze({ id: "two", firstName: "Lia", lastName: "Prova", status: "declined", groupId: "child" }),
  Object.freeze({ id: "three", firstName: "Anna", lastName: "Prova", status: "pending", groupId: null }),
]);
const selection: InvitationSelection = Object.freeze({ groupIds: Object.freeze(["root"]), guestIds: Object.freeze(["three"]), excludedGuestIds: Object.freeze(["two"]) });
const action = { type: "create", ids: ["invite"], mode: "collective", selection, review: previewInvitation(groups, guests, [], selection).review } as const;
const createAction = { type: "invitation", action } as const;

test("initializes validated invitations alongside the single guest and group collections", () => {
  const invitations: readonly Invitation[] = Object.freeze([Object.freeze({ id: "old", recipientIds: Object.freeze(["two"]) })]);
  const state = createOrganizationState(groups, guests, invitations);
  assert.equal(state.invitations, invitations);
  assert.equal(state.guests, guests); assert.equal(state.groups, groups);
  assert.equal(state.invitationOutcome, null); assert.equal(state.guestDeletionBlock, null);
  assert.deepEqual(state, createOrganizationState(groups, guests, invitations));
  assert.deepEqual(createOrganizationState([], []).invitations, []);
  assert.throws(() => createOrganizationState(groups, guests, [{ id: "bad", recipientIds: ["missing"] }]));
});

test("creates using an injected ID without modifying organization, undo, RSVP or unrelated outcomes", () => {
  const moved = reduceOrganization(createOrganizationState(groups, guests), { type: "move-item", item: { kind: "group", id: "other" }, destination: "child" });
  const initial = Object.freeze(moved);
  const next = reduceOrganization(initial, createAction);
  assert.deepEqual(next.invitations, [{ id: "invite", recipientIds: ["one", "three"], status: "active" }]);
  assert.equal(next.invitationOutcome?.kind, "created");
  if (next.invitationOutcome?.kind === "created") assert.deepEqual(next.invitationOutcome.invitationIds, ["invite"]);
  assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups);
  assert.equal(next.order, initial.order); assert.equal(next.lastMove, initial.lastMove);
  assert.equal(next.groupOutcome, initial.groupOutcome); assert.equal(next.outcome, initial.outcome);
  assert.deepEqual(getGuestStatistics(next.guests), getGuestStatistics(guests));
  assert.equal(initial.invitations.length, 0);
  assert.deepEqual(next, reduceOrganization(initial, createAction));
});

test("rejected creations preserve all shared collections and earlier invitations atomically", () => {
  const initial = Object.freeze(reduceOrganization(createOrganizationState(groups, guests), createAction));
  for (const [id, input, code] of [
    ["invite", selection, "duplicate-id"],
    ["", selection, "duplicate-id"],
    ["new", { ...selection, guestIds: ["missing"] }, "invalid-guest"],
    ["new", { ...selection, excludedGuestIds: ["missing"] }, "invalid-guest"],
    ["new", { ...selection, groupIds: ["missing"] }, "missing-group"],
    ["new", { ...selection, excludedGuestIds: ["one", "two", "three"] }, "empty-recipients"],
  ] as const) {
    const next = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: [id], mode: "collective", selection: input, review: previewInvitation(groups, guests, initial.invitations, selection).review } });
    assert.equal(next.invitationOutcome?.kind, "error");
    if (next.invitationOutcome?.kind === "error") assert.equal(next.invitationOutcome.code, code);
    assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups);
    assert.equal(next.invitations, initial.invitations); assert.equal(next.order, initial.order);
    assert.equal(next.lastMove, initial.lastMove);
  }
});

test("the invitation reducer reports corrupt hierarchy without changing its state data", () => {
  const initial = Object.freeze(createInvitationsState([], guests));
  const next = reduceInvitations(initial, action, [{ id: "root", name: "A", parentGroupId: "root" }], guests);
  assert.equal(next.invitations, initial.invitations);
  assert.equal(next.invitationOutcome?.kind, "error");
  if (next.invitationOutcome?.kind === "error") assert.equal(next.invitationOutcome.code, "invalid-organization");
});

test("inactive associations remain representable while active duplicates require explicit transfer", () => {
  const invitations: readonly Invitation[] = [{ id: "invite", recipientIds: ["one", "three"] }, { id: "second", recipientIds: ["one", "three"], status: "inactive" }];
  const initial = createOrganizationState(groups, guests, invitations);
  const state = reduceOrganization(initial, { type: "invitation", action: { ...action, ids: ["third"] } });
  assert.equal(state.invitationOutcome?.kind, "error");
  assert.equal(state.invitations, initial.invitations);
  assert.equal(state.guests.length, guests.length);
  assert.deepEqual(findInvitationOverlaps(state.invitations), []);
  assert.throws(() => createOrganizationState(groups, guests, invitations.map(invitation => ({ ...invitation, status: "active" }))));
  assert.deepEqual(getGuestStatistics(state.guests), getGuestStatistics(guests));
});

test("group rename, movement, reordering, membership edits and deletion never recompute recipients", () => {
  let state = reduceOrganization(createOrganizationState(groups, guests), createAction);
  const invitations = state.invitations;
  const actions: OrganizationAction[] = [
    { type: "save-group", id: "root", editing: true, input: { name: "Rinominato", parentGroupId: null } },
    { type: "move-item", item: { kind: "group", id: "root" }, destination: null, beforeId: null },
    { type: "move-item", item: { kind: "guest", id: "three" }, destination: "root", beforeId: "one" },
    { type: "move-item", item: { kind: "group", id: "child" }, destination: "other" },
    { type: "assign-guests", ids: ["one"], groupId: null },
    { type: "assign-guests", ids: ["two"], groupId: "root" },
    { type: "assign-guests", ids: ["one", "two", "three"], groupId: null },
    { type: "remove-group", id: "child", confirmed: true },
    { type: "remove-group", id: "root", confirmed: true },
    { type: "remove-group", id: "other", confirmed: true },
  ];
  for (const operation of actions) {
    state = reduceOrganization(state, operation);
    assert.notEqual(state.groupOutcome?.kind, "error");
    assert.equal(state.invitations, invitations);
    assert.deepEqual(state.invitations[0], { id: "invite", recipientIds: ["one", "three"], status: "active" });
    validateInvitations(state.invitations, state.guests);
    assert.deepEqual(getGuestStatistics(state.guests), getGuestStatistics(guests));
  }
  assert.deepEqual(state.groups, []);
});

test("edits and new group members affect the shared guest source, never invitation membership", () => {
  let state = reduceOrganization(createOrganizationState(groups, guests), createAction);
  const invitations = state.invitations;
  state = reduceOrganization(state, { type: "guest", action: { type: "save", editing: true, id: "one", input: { firstName: "Ada Maria", lastName: "Prova" }, duplicateConfirmed: false } });
  assert.equal(state.guests[0].firstName, "Ada Maria"); assert.equal(state.guests[0].status, "attending");
  state = reduceOrganization(state, { type: "guest", action: { type: "save", editing: false, id: "new", input: { firstName: "Paolo", lastName: "Prova" }, duplicateConfirmed: false } });
  state = reduceOrganization(state, { type: "assign-guests", ids: ["new"], groupId: "root" });
  assert.equal(state.invitations, invitations);
  assert.deepEqual(state.invitations[0].recipientIds, ["one", "three"]);
  const updated = { ...selection, guestIds: [] };
  state = reduceOrganization(state, { type: "invitation", action: { ...action, ids: ["later"], review: previewInvitation(groups, state.guests, state.invitations, updated).review, selection: updated } });
  assert.equal(state.invitationOutcome?.kind, "error");
  const onlyNew = { ...updated, excludedGuestIds: ["one", "two"] };
  state = reduceOrganization(state, { type: "invitation", action: { ...action, ids: ["later"], review: previewInvitation(groups, state.guests, state.invitations, onlyNew).review, selection: onlyNew } });
  assert.deepEqual(state.invitations[1].recipientIds, ["new"]);
});

test("a move and undo across invitation creation preserve both the snapshot and prior organization", () => {
  const initial = createOrganizationState(groups, guests);
  let state = reduceOrganization(initial, { type: "move-item", item: { kind: "guest", id: "three" }, destination: "root" });
  state = reduceOrganization(state, { type: "invitation", action: { ...action, selection: { ...selection, guestIds: [] } } });
  const invitations = state.invitations;
  state = reduceOrganization(state, { type: "undo-move" });
  assert.deepEqual(state.guests, initial.guests); assert.deepEqual(state.order, initial.order);
  assert.equal(state.invitations, invitations);
  assert.deepEqual(state.invitations[0].recipientIds, ["one", "three"]);
});

test("linked guest deletion is explicitly suspended pending policy, with no cascade or dangling IDs", () => {
  let state = createOrganizationState(groups, guests, [{ id: "invite", recipientIds: ["one", "three"] }, { id: "second", recipientIds: ["one", "three"], status: "inactive" }]);
  state = reduceOrganization(state, { type: "move-item", item: { kind: "guest", id: "one" }, destination: "other" });
  const initial = Object.freeze(state);
  const blocked = reduceOrganization(initial, { type: "guest", action: { type: "remove", id: "one", confirmed: true } });
  assert.equal(blocked.outcome, null);
  assert.equal(blocked.guestDeletionBlock?.code, "invitation-deletion-policy-pending");
  assert.equal(blocked.guestDeletionBlock?.guestId, "one");
  assert.deepEqual(blocked.guestDeletionBlock?.invitationIds, ["invite", "second"]);
  assert.equal(blocked.guests, initial.guests); assert.equal(blocked.groups, initial.groups);
  assert.equal(blocked.invitations, initial.invitations); assert.equal(blocked.order, initial.order);
  assert.equal(blocked.lastMove, initial.lastMove);
  validateInvitations(blocked.invitations, blocked.guests);
  const unconfirmed = reduceOrganization(blocked, { type: "guest", action: { type: "remove", id: "one", confirmed: false } });
  assert.equal(unconfirmed.outcome?.kind, "confirmation-required"); assert.equal(unconfirmed.guestDeletionBlock, null);
  const edited = reduceOrganization(blocked, { type: "guest", action: { type: "save", id: "one", editing: true, input: { firstName: "Ada Maria", lastName: "Prova" }, duplicateConfirmed: false } });
  assert.equal(edited.outcome?.kind, "saved"); assert.equal(edited.guestDeletionBlock, null);
});

test("overlap checks use current application data and preserve all collections on a stale confirmation", () => {
  const initial = reduceOrganization(createOrganizationState(groups, guests), createAction);
  const blocked = reduceOrganization(initial, { type: "invitation", action: { ...action, ids: ["late"], title: "Altro invito" } });
  assert.equal(blocked.invitationOutcome?.kind, "error");
  if (blocked.invitationOutcome?.kind === "error") assert.equal(blocked.invitationOutcome.code, "transfer-changed");
  assert.equal(blocked.invitations, initial.invitations);
  assert.equal(blocked.guests, initial.guests); assert.equal(blocked.groups, initial.groups);
  const revised = { guestIds: ["two"], groupIds: [], excludedGuestIds: [] };
  const resolved = reduceOrganization(blocked, { type: "invitation", action: { ...action, ids: ["late"], title: "  Tavolo   amici ", selection: revised, review: previewInvitation(groups, guests, blocked.invitations, revised).review } });
  assert.equal(resolved.invitationOutcome?.kind, "created");
  assert.equal(resolved.invitations[1].title, "Tavolo amici");
  const invalid = reduceOrganization(initial, { type: "invitation", action: { ...action, ids: ["bad"], review: previewInvitation(groups, guests, initial.invitations, selection).review, title: "x".repeat(invitationTitleMaxLength + 1) } });
  assert.equal(invalid.invitationOutcome?.kind, "error");
  assert.equal(invalid.invitations, initial.invitations);
});

test("unlinked guests retain existing deletion behavior; unknown IDs cannot alter invitations", () => {
  const initial = reduceOrganization(createOrganizationState(groups, guests), createAction);
  const removed = reduceOrganization(initial, { type: "guest", action: { type: "remove", id: "two", confirmed: true } });
  assert.equal(removed.outcome?.kind, "removed"); assert.equal(removed.guestDeletionBlock, null);
  assert.equal(removed.invitations, initial.invitations);
  assert.deepEqual(removed.guests.map(guest => guest.id), ["one", "three"]);
  validateInvitations(removed.invitations, removed.guests);
  const missing = reduceOrganization(initial, { type: "guest", action: { type: "remove", id: "missing", confirmed: true } });
  assert.equal(missing.outcome?.kind, "not-found"); assert.equal(missing.invitations, initial.invitations);
});

test("creation resolves the current organization at dispatch and a fresh initialization resets invitations", () => {
  const initial = createOrganizationState(groups, guests);
  const moved = reduceOrganization(initial, { type: "assign-guests", ids: ["one", "two"], groupId: "other" });
  const rejected = reduceOrganization(moved, { type: "invitation", action: { ...action, selection: { ...selection, guestIds: [] } } });
  assert.equal(rejected.invitationOutcome?.kind, "error");
  assert.equal(rejected.invitations.length, 0);
  assert.deepEqual(createOrganizationState(groups, guests), initial);
});
