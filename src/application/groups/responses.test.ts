import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import { getGuestStatistics } from "../../domain/guests/guests.ts";
import { invitationResponseProgress } from "../../domain/rsvp/administrative.ts";
import { createOrganizationState, reduceOrganization } from "./state.ts";
import { previewInvitation } from "../invitations/selection.ts";

const stamp = "2026-12-22T12:00:00.000Z";
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", groupId: "family", status: "attending", response: Object.freeze({ age: 30, dietary: "Senza latte", source: "invitation", recordedAt: "2026-12-20T10:00:00.000Z" }) }),
  Object.freeze({ id: "b", firstName: "Lia", lastName: "Esempio", groupId: null, status: "pending" }),
]);
const initial = () => createOrganizationState([
  { id: "family", name: "Famiglia", parentGroupId: null }, { id: "friends", name: "Amici", parentGroupId: null },
], guests, [{ id: "invite", title: "Famiglia", recipientIds: ["a", "b"], status: "active" }]);
const save = {
  type: "edit-guest", guestId: "a", recordedAt: stamp,
  draft: { firstName: "Ada", lastName: "Esempio", status: "attending", age: "", dietary: "Nuova esigenza" },
  confirmations: { duplicateConfirmed: false, responseRemovalConfirmed: true },
} as const;
const reset = { ...save, draft: { ...save.draft, status: "pending", dietary: "" } } as const;

test("obsolete RSVP commands cannot bypass confirmation when removing a known age and dietary notes", () => {
  const state = initial();
  // @ts-expect-error The retired command must also be harmless if dispatched at runtime.
  assert.equal(reduceOrganization(state, { type: "save-response", guestId: "a", recordedAt: stamp, draft: { attendance: "declined", age: "", dietary: "" } }), state);
  // @ts-expect-error Reset is part of the unified edit too.
  assert.equal(reduceOrganization(state, { type: "reset-response", guestId: "a", confirmed: true }), state);
  const decline = { ...save, draft: { ...save.draft, status: "declined", dietary: "" } } as const;
  for (const action of [decline, save, reset]) {
    const refused = reduceOrganization(state, { ...action, confirmations: { ...save.confirmations, responseRemovalConfirmed: false } });
    assert.equal(refused.editOutcome?.kind, "confirmation-required");
    assert.equal(refused.guests, state.guests);
  }
  const confirmed = reduceOrganization(state, decline);
  assert.equal(confirmed.guests[0].status, "declined");
  assert.equal(confirmed.guests[0].response?.age, null);
  assert.equal(confirmed.guests[0].response?.dietary, "");
});

test("response metadata is consulted from the single guest record; admin corrections retain identity and associations", () => {
  const state = initial();
  assert.equal(state.guests[0].response?.source, "invitation");
  const next = reduceOrganization(state, save);
  assert.equal(next.editOutcome?.kind, "saved");
  assert.deepEqual(next, reduceOrganization(state, save));
  assert.equal(next.guests[0].response?.source, "administrative"); assert.equal(next.guests[0].response?.age, null);
  assert.equal(next.guests[0].id, "a"); assert.equal(next.guests[0].groupId, "family");
  assert.equal(next.invitations, state.invitations); assert.equal(next.groups, state.groups); assert.equal(next.order, state.order); assert.equal(next.linkState, state.linkState);
  assert.equal(state.guests[0].response?.source, "invitation");
});

test("registrations and confirmed reset immediately update statistics and invite progress without copied counters", () => {
  const state = initial();
  const saved = reduceOrganization(state, { ...save, guestId: "b", draft: { firstName: "Lia", lastName: "Esempio", status: "declined", age: "", dietary: "" } });
  assert.equal(getGuestStatistics(saved.guests).received, 2);
  assert.deepEqual(invitationResponseProgress(saved.invitations[0].recipientIds, new Map(saved.guests.map(guest => [guest.id, guest]))), { received: 2, total: 2 });
  const cancelled = reduceOrganization(saved, { ...reset, confirmations: { ...save.confirmations, responseRemovalConfirmed: false } });
  assert.equal(cancelled.guests, saved.guests); assert.equal(cancelled.editOutcome?.kind, "confirmation-required");
  const cleared = reduceOrganization(saved, reset);
  assert.deepEqual(getGuestStatistics(cleared.guests), { totalGuests: 2, attending: 0, declining: 1, received: 1, pending: 1, responseRate: 50 });
  assert.equal(cleared.guests[0].response, null); assert.equal(cleared.invitations, state.invitations);
});

test("moves, reorder undo, group changes and guest rename preserve response metadata including corrections made after a move", () => {
  const state = initial();
  const moved = reduceOrganization(state, { type: "move-item", item: { kind: "guest", id: "a" }, destination: "friends" });
  const changed = reduceOrganization(moved, save);
  assert.equal(changed.lastMove, moved.lastMove);
  const undone = reduceOrganization(changed, { type: "undo-move" });
  assert.equal(undone.guests[0].groupId, "family");
  assert.equal(undone.guests[0].response, changed.guests[0].response);
  const renamed = reduceOrganization(undone, { type: "guest", action: { type: "save", editing: true, id: "a", input: { firstName: "Adriana", lastName: "Esempio" }, duplicateConfirmed: false } });
  assert.equal(renamed.guests[0].response, changed.guests[0].response);
  const assigned = reduceOrganization(renamed, { type: "assign-guests", ids: ["a"], groupId: null });
  assert.equal(assigned.guests[0].response, changed.guests[0].response);
});

test("regeneration, confirmed transfer and revocation never modify responses or their recorded origin", () => {
  const state = initial();
  const regenerated = reduceOrganization(state, { type: "invitation", action: { type: "regenerate-link", id: "invite", confirmed: true } });
  const selection = { guestIds: ["a"], groupIds: [], excludedGuestIds: [] };
  const transferred = reduceOrganization(regenerated, { type: "invitation", action: { type: "create", ids: ["new"], selection, review: previewInvitation(state.groups, guests, state.invitations, selection).review, transfers: [{ guestId: "a", fromInvitationId: "invite" }], transfersConfirmed: true } });
  assert.equal(transferred.invitationOutcome?.kind, "created");
  const revoked = reduceOrganization(transferred, { type: "invitation", action: { type: "revoke", id: "new", confirmed: true } });
  assert.equal(revoked.guests, state.guests);
  assert.equal(revoked.guests[0].response?.source, "invitation");
});

test("invalid or missing guest responses preserve every collection and any undo operation", () => {
  const state = initial();
  for (const action of [{ ...save, guestId: "missing" }, { ...save, draft: { ...save.draft, age: "-1" } }, { ...reset, guestId: "missing" }] as const) {
    const next = reduceOrganization(state, action);
    assert.equal(next.guests, state.guests); assert.equal(next.invitations, state.invitations); assert.equal(next.groups, state.groups); assert.equal(next.order, state.order); assert.equal(next.lastMove, state.lastMove);
  }
});
