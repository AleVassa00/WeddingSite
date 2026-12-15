import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import type { Invitation, InvitationSelection, InvitationTransfer } from "../../domain/invitations/types.ts";
import { findInvitationOverlaps, validateInvitations } from "../../domain/invitations/invitations.ts";
import { getGuestStatistics } from "../../domain/guests/guests.ts";
import { createOrganizationState, reduceOrganization } from "../groups/state.ts";
import type { InvitationsAction } from "./state.ts";
import { excludeInvitationGuests, previewInvitation } from "./selection.ts";

const groups = Object.freeze([Object.freeze({ id: "root", name: "Esempio", parentGroupId: null }), Object.freeze({ id: "child", name: "Figlio", parentGroupId: "root" })]);
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", status: "attending", groupId: "root" }),
  Object.freeze({ id: "b", firstName: "Ada", lastName: "Esempio", status: "declined", groupId: "child" }),
  Object.freeze({ id: "c", firstName: "Lia", lastName: "Esempio", status: "pending", groupId: null }),
]);
const selection: InvitationSelection = Object.freeze({ guestIds: Object.freeze(["c"]), groupIds: Object.freeze(["root", "child"]), excludedGuestIds: Object.freeze([]) });
const sources: readonly Invitation[] = Object.freeze([
  Object.freeze({ id: "family", title: "Famiglia", recipientIds: Object.freeze(["a", "b"]) }),
  Object.freeze({ id: "solo", title: "Lia", recipientIds: Object.freeze(["c"]) }),
]);
const transfers: readonly InvitationTransfer[] = Object.freeze([
  Object.freeze({ guestId: "a", fromInvitationId: "family" }), Object.freeze({ guestId: "b", fromInvitationId: "family" }), Object.freeze({ guestId: "c", fromInvitationId: "solo" }),
]);

test("mixed selection defaults to N individual invitations titled with names, including homonyms", () => {
  const initial = Object.freeze(createOrganizationState(groups, guests));
  const action: InvitationsAction = { type: "create", ids: ["i-a", "i-b", "i-c"], selection, title: "Titolo collettivo non usato" };
  const next = reduceOrganization(initial, { type: "invitation", action });
  assert.equal(next.invitationOutcome?.kind, "created");
  assert.deepEqual(next.invitations, guests.map(guest => ({ id: `i-${guest.id}`, title: `${guest.firstName} ${guest.lastName}`, recipientIds: [guest.id], status: "active" })));
  assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups); assert.equal(next.order, initial.order);
  assert.deepEqual(getGuestStatistics(next.guests), getGuestStatistics(initial.guests));
  assert.deepEqual(next, reduceOrganization(initial, { type: "invitation", action }));
});

test("collective choice reuses the same operation, while a single person retains the optional title", () => {
  const initial = createOrganizationState(groups, guests);
  const collective = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["together"], mode: "collective", title: "  Tutti   insieme ", selection } });
  assert.deepEqual(collective.invitations, [{ id: "together", recipientIds: ["a", "b", "c"], title: "Tutti insieme", status: "active" }]);
  const single = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["single"], title: "Personale", selection: { ...selection, guestIds: ["a"], groupIds: [] } } });
  assert.deepEqual(single.invitations, [{ id: "single", recipientIds: ["a"], title: "Personale", status: "active" }]);
});

test("preview counts invitations, requires source-specific intent and one confirmation for all transfers", () => {
  const initial = previewInvitation(groups, guests, sources, selection);
  assert.equal(initial.invitationCount, 3); assert.equal(initial.individualGeneration, true); assert.equal(initial.canCreate, false);
  assert.deepEqual(initial.availableTransfers, transfers);
  const unconfirmed = previewInvitation(groups, guests, sources, selection, { transfers });
  assert.equal(unconfirmed.canCreate, false); assert.deepEqual(unconfirmed.inactivatedInvitationIds, ["family", "solo"]);
  assert.equal(previewInvitation(groups, guests, sources, selection, { transfers, transfersConfirmed: true }).canCreate, true);
  const collective = previewInvitation(groups, guests, sources, selection, { mode: "collective", transfers, transfersConfirmed: true });
  assert.equal(collective.invitationCount, 1); assert.equal(collective.individualGeneration, false);
  const partial = previewInvitation(groups, guests, sources, selection, { transfers: transfers.slice(0, 1), transfersConfirmed: true });
  assert.equal(partial.unresolvedOverlaps.length, 2); assert.equal(partial.canCreate, false);
  const excluded = excludeInvitationGuests(groups, guests, selection, ["a", "b", "c"]);
  assert.equal(previewInvitation(groups, guests, sources, excluded).invitationCount, 0);
});

test("one confirmed application action creates a whole batch and inactivates emptied sources, preserving RSVP and undo", () => {
  const initial = Object.freeze(createOrganizationState(groups, guests, sources));
  const next = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["i-a", "i-b", "i-c"], selection, transfers, transfersConfirmed: true } });
  assert.equal(next.invitationOutcome?.kind, "created");
  if (next.invitationOutcome?.kind === "created") {
    assert.deepEqual(next.invitationOutcome.invitationIds, ["i-a", "i-b", "i-c"]);
    assert.deepEqual(next.invitationOutcome.transferredGuestIds, ["a", "b", "c"]);
    assert.deepEqual(next.invitationOutcome.inactivatedInvitationIds, ["family", "solo"]);
  }
  assert.deepEqual(next.invitations.slice(0, 2), sources.map(invitation => ({ ...invitation, recipientIds: [], status: "inactive" })));
  assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups); assert.equal(next.order, initial.order); assert.equal(next.lastMove, initial.lastMove);
  assert.deepEqual(getGuestStatistics(next.guests), getGuestStatistics(guests));
  assert.deepEqual(findInvitationOverlaps(next.invitations), []);
  validateInvitations(next.invitations, next.guests);
  const blocked = reduceOrganization(next, { type: "guest", action: { type: "remove", id: "a", confirmed: true } });
  assert.equal(blocked.guests, next.guests); assert.deepEqual(blocked.guestDeletionBlock?.invitationIds, ["i-a"]);
});

test("incorrect counts, late duplicate IDs and unconfirmed or incomplete transfers roll back all changes", () => {
  const initial = Object.freeze(createOrganizationState(groups, guests, sources));
  const base: InvitationsAction = { type: "create", ids: ["i-a", "i-b", "i-c"], selection, transfers, transfersConfirmed: true };
  const cases: readonly InvitationsAction[] = [
    { ...base, ids: ["only-one"] }, { ...base, ids: ["i-a", "i-b", "i-b"] }, { ...base, ids: ["i-a", "i-b", "family"] },
    { ...base, transfersConfirmed: false }, { ...base, transfers: transfers.slice(0, 2) },
    { ...base, transfers: [{ guestId: "a", fromInvitationId: "changed" }, ...transfers.slice(1)] },
  ];
  for (const action of cases) {
    const next = reduceOrganization(initial, { type: "invitation", action });
    assert.equal(next.invitationOutcome?.kind, "error");
    assert.equal(next.invitations, initial.invitations); assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups); assert.equal(next.order, initial.order);
  }
});

test("confirmation rechecks changed owners rather than silently authorizing transfer from a new source", () => {
  const changed = createOrganizationState(groups, guests, [{ id: "family", recipientIds: ["b"] }, { id: "new-owner", recipientIds: ["a"] }, sources[1]]);
  const next = reduceOrganization(changed, { type: "invitation", action: { type: "create", ids: ["i-a", "i-b", "i-c"], selection, transfers, transfersConfirmed: true } });
  assert.equal(next.invitationOutcome?.kind, "error");
  if (next.invitationOutcome?.kind === "error") assert.equal(next.invitationOutcome.code, "transfer-changed");
  assert.equal(next.invitations, changed.invitations);
  const plan = previewInvitation(groups, guests, changed.invitations, selection, { transfers, transfersConfirmed: true });
  assert.equal(plan.canCreate, false); assert.deepEqual(plan.unresolvedOverlaps, [{ guestId: "a", invitationIds: ["new-owner"] }]);
});

test("automatic titles preserve complete valid names at both 80-character field limits", () => {
  const longGuests = [{ ...guests[0], firstName: "A".repeat(80), lastName: "B".repeat(80) }, guests[1]];
  const initial = createOrganizationState(groups, longGuests);
  const next = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["long", "other"], selection: { guestIds: ["a", "b"], groupIds: [], excludedGuestIds: [] } } });
  assert.equal(next.invitationOutcome?.kind, "created");
  assert.equal(next.invitations[0].title, `${longGuests[0].firstName} ${longGuests[0].lastName}`);
});
