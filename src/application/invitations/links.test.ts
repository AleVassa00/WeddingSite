import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import type { Invitation } from "../../domain/invitations/types.ts";
import { activeInvitationReference, validateInvitationLinks } from "../../domain/invitations/links.ts";
import { findInvitationOverlaps } from "../../domain/invitations/invitations.ts";
import { createOrganizationState, reduceOrganization } from "../groups/state.ts";
import { previewInvitation } from "./selection.ts";

const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", status: "attending", groupId: null }),
  Object.freeze({ id: "b", firstName: "Lia", lastName: "Esempio", status: "declined", groupId: null }),
]);
const initialInvitations: readonly Invitation[] = Object.freeze([Object.freeze({ id: "old", title: "Famiglia", recipientIds: Object.freeze(["a", "b"]) })]);
const selection = { guestIds: ["a", "b"], groupIds: [], excludedGuestIds: [] };

test("batch creation supplies one reference for each active invitation in the same deterministic application operation", () => {
  const initial = createOrganizationState([], guests);
  const action = { type: "invitation", action: { type: "create", ids: ["one", "two"], selection, review: previewInvitation([], guests, initial.invitations, selection).review } } as const;
  const next = reduceOrganization(initial, action);
  validateInvitationLinks(next.invitations, next.linkState);
  assert.equal(next.linkState.links.length, 2);
  assert.equal(new Set(next.linkState.links.map(link => link.reference)).size, 2);
  assert.deepEqual(next, reduceOrganization(initial, action));
  assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups); assert.equal(next.order, initial.order);
});

test("regeneration preserves every invitation field, individual RSVP, organization and outcome of unrelated operations", () => {
  const initial = Object.freeze(createOrganizationState([], guests, initialInvitations));
  const next = reduceOrganization(initial, { type: "invitation", action: { type: "regenerate-link", id: "old", confirmed: true } });
  assert.equal(next.invitationOutcome?.kind, "regenerated");
  assert.equal(next.invitations, initial.invitations);
  assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups); assert.equal(next.order, initial.order); assert.equal(next.lastMove, initial.lastMove);
  assert.notEqual(activeInvitationReference(next.invitations, next.linkState, "old"), activeInvitationReference(initial.invitations, initial.linkState, "old"));
});

test("revocation frees active membership but keeps history and the existing protection on guest deletion", () => {
  const initial = createOrganizationState([], guests, initialInvitations);
  const revoked = reduceOrganization(initial, { type: "invitation", action: { type: "revoke", id: "old", confirmed: true } });
  assert.equal(revoked.invitationOutcome?.kind, "revoked");
  assert.equal(revoked.invitations[0].recipientIds, initialInvitations[0].recipientIds);
  assert.equal(revoked.invitations[0].id, "old"); assert.equal(revoked.invitations[0].title, "Famiglia");
  assert.equal(revoked.guests, guests); assert.equal(revoked.linkState, initial.linkState);
  assert.equal(activeInvitationReference(revoked.invitations, revoked.linkState, "old"), null);
  const blocked = reduceOrganization(revoked, { type: "guest", action: { type: "remove", id: "a", confirmed: true } });
  assert.equal(blocked.guests, guests); assert.deepEqual(blocked.guestDeletionBlock?.invitationIds, ["old"]);
  const created = reduceOrganization(revoked, { type: "invitation", action: { type: "create", ids: ["one", "two"], selection, review: previewInvitation([], guests, revoked.invitations, selection).review } });
  assert.equal(created.invitationOutcome?.kind, "created");
  assert.equal(created.invitations[0], revoked.invitations[0]);
  assert.deepEqual(findInvitationOverlaps(created.invitations), []);
  validateInvitationLinks(created.invitations, created.linkState);
});

test("partial transfers preserve old references; full transfers hide inactive links and create new ones", () => {
  const initial = createOrganizationState([], guests, initialInvitations);
  const one = { ...selection, guestIds: ["a"] };
  const first = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["one"], selection: one, review: previewInvitation([], guests, initial.invitations, one).review, transfers: [{ guestId: "a", fromInvitationId: "old" }], transfersConfirmed: true } });
  assert.equal(activeInvitationReference(first.invitations, first.linkState, "old"), initial.linkState.links[0].reference);
  const two = { ...selection, guestIds: ["b"] };
  const second = reduceOrganization(first, { type: "invitation", action: { type: "create", ids: ["two"], selection: two, review: previewInvitation([], guests, first.invitations, two).review, transfers: [{ guestId: "b", fromInvitationId: "old" }], transfersConfirmed: true } });
  assert.equal(second.invitations[0].status, "inactive"); assert.deepEqual(second.invitations[0].recipientIds, []);
  assert.equal(activeInvitationReference(second.invitations, second.linkState, "old"), null);
  assert.ok(activeInvitationReference(second.invitations, second.linkState, "one"));
  assert.ok(activeInvitationReference(second.invitations, second.linkState, "two"));
  assert.equal(second.guests, guests);
});

test("failed lifecycle actions and reference allocation failures never leave partial invitations, transfers or links", () => {
  const initial = Object.freeze(createOrganizationState([], guests, initialInvitations));
  for (const action of [
    { type: "regenerate-link", id: "old", confirmed: false }, { type: "revoke", id: "old", confirmed: false },
    { type: "regenerate-link", id: "missing", confirmed: true }, { type: "revoke", id: "missing", confirmed: true },
  ] as const) {
    const next = reduceOrganization(initial, { type: "invitation", action });
    assert.equal(next.invitationOutcome?.kind, "error");
    assert.equal(next.invitations, initial.invitations); assert.equal(next.linkState, initial.linkState); assert.equal(next.guests, guests);
  }
  const exhausted = { ...initial, linkState: { ...initial.linkState, nextReferenceNumber: Number.MAX_SAFE_INTEGER } };
  const next = reduceOrganization(exhausted, { type: "invitation", action: { type: "create", ids: ["one", "two"], selection, review: previewInvitation([], guests, exhausted.invitations, selection).review,
    transfers: guests.map(guest => ({ guestId: guest.id, fromInvitationId: "old" })), transfersConfirmed: true } });
  assert.equal(next.invitationOutcome?.kind, "error");
  assert.equal(next.invitations, exhausted.invitations); assert.equal(next.linkState, exhausted.linkState); assert.equal(next.guests, guests);
});
