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
  const action: InvitationsAction = { type: "create", ids: ["i-a", "i-b", "i-c"], selection, review: previewInvitation(groups, guests, [], selection).review, title: "Titolo collettivo non usato" };
  const next = reduceOrganization(initial, { type: "invitation", action });
  assert.equal(next.invitationOutcome?.kind, "created");
  assert.deepEqual(next.invitations, guests.map(guest => ({ id: `i-${guest.id}`, title: `${guest.firstName} ${guest.lastName}`, titleSource: "guest-name", recipientIds: [guest.id], status: "active" })));
  assert.equal(next.guests, initial.guests); assert.equal(next.groups, initial.groups); assert.equal(next.order, initial.order);
  assert.deepEqual(getGuestStatistics(next.guests), getGuestStatistics(initial.guests));
  assert.deepEqual(next, reduceOrganization(initial, { type: "invitation", action }));
});

test("a confirmed rename updates only the active generated title for that ID, preserving RSVP, links and history", () => {
  const response = { age: 30, dietary: "Senza latte", source: "invitation", recordedAt: "2026-12-20T10:00:00.000Z" } as const;
  const initial = createOrganizationState(groups, [{ ...guests[0], response }, ...guests.slice(1)]);
  const created = reduceOrganization(initial, { type: "invitation", action: {
    type: "create", ids: ["i-a", "i-b", "i-c"], selection, review: previewInvitation(groups, initial.guests, [], selection).review,
  } });
  const edit = {
    type: "edit-guest", guestId: "a", recordedAt: "2026-12-22T12:00:00.000Z",
    draft: { firstName: "  Ada  Maria ", lastName: "Rossi", status: "attending", age: "30", dietary: "Senza latte" },
    confirmations: { duplicateConfirmed: false, responseRemovalConfirmed: false },
  } as const;
  const refused = reduceOrganization(created, { ...edit, draft: { ...edit.draft, dietary: "" } });
  assert.equal(refused.editOutcome?.kind, "confirmation-required");
  assert.equal(refused.invitations, created.invitations);
  const renamed = reduceOrganization(created, edit);
  assert.deepEqual(renamed.invitations[0], { ...created.invitations[0], title: "Ada Maria Rossi" });
  assert.equal(renamed.invitations[1], created.invitations[1]);
  assert.equal(renamed.invitations[2], created.invitations[2]);
  assert.equal(renamed.linkState, created.linkState);
  assert.equal(renamed.guests[0].response, response);
  const revoked = reduceOrganization(renamed, { type: "invitation", action: { type: "revoke", id: "i-a", confirmed: true } });
  const one = { ...selection, guestIds: ["a"], groupIds: [] };
  const custom = reduceOrganization(revoked, { type: "invitation", action: {
    type: "create", ids: ["custom"], title: "Ada Maria Rossi", selection: one,
    review: previewInvitation(groups, revoked.guests, revoked.invitations, one).review,
  } });
  const again = reduceOrganization(custom, { ...edit, draft: { ...edit.draft, lastName: "Bianchi" } });
  assert.equal(again.guests[0].lastName, "Bianchi");
  assert.equal(again.invitations, custom.invitations);
  assert.equal(again.invitations[0].status, "inactive");
  assert.equal(again.invitations[0].title, "Ada Maria Rossi");
  assert.equal(again.invitations[3].title, "Ada Maria Rossi");
});

test("name-only edits also update a generated individual title", () => {
  const created = reduceOrganization(createOrganizationState(groups, guests), { type: "invitation", action: {
    type: "create", ids: ["i-a", "i-b", "i-c"], selection, review: previewInvitation(groups, guests, [], selection).review,
  } });
  const renamed = reduceOrganization(created, { type: "guest", action: {
    type: "save", id: "b", editing: true, input: { firstName: "Anna", lastName: "Esempio" }, duplicateConfirmed: false,
  } });
  assert.equal(renamed.invitations[1].title, "Anna Esempio");
  assert.equal(renamed.invitations[0].title, "Ada Esempio");
});

test("collective choice reuses the same operation, while a single person retains the optional title", () => {
  const initial = createOrganizationState(groups, guests);
  const collective = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["together"], mode: "collective", title: "  Tutti   insieme ", selection, review: previewInvitation(groups, guests, [], selection).review } });
  assert.deepEqual(collective.invitations, [{ id: "together", recipientIds: ["a", "b", "c"], title: "Tutti insieme", status: "active" }]);
  const one = { ...selection, guestIds: ["a"], groupIds: [] };
  const single = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["single"], title: "Personale", selection: one, review: previewInvitation(groups, guests, [], one).review } });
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
  const next = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["i-a", "i-b", "i-c"], selection, review: previewInvitation(groups, guests, sources, selection).review, transfers, transfersConfirmed: true } });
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
  const base: InvitationsAction = { type: "create", ids: ["i-a", "i-b", "i-c"], selection, review: previewInvitation(groups, guests, sources, selection).review, transfers, transfersConfirmed: true };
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
  const next = reduceOrganization(changed, { type: "invitation", action: { type: "create", ids: ["i-a", "i-b", "i-c"], selection, review: previewInvitation(groups, guests, sources, selection).review, transfers, transfersConfirmed: true } });
  assert.equal(next.invitationOutcome?.kind, "error");
  if (next.invitationOutcome?.kind === "error") assert.equal(next.invitationOutcome.code, "transfer-changed");
  assert.equal(next.invitations, changed.invitations);
  const plan = previewInvitation(groups, guests, changed.invitations, selection, { transfers, transfersConfirmed: true });
  assert.equal(plan.canCreate, false); assert.deepEqual(plan.unresolvedOverlaps, [{ guestId: "a", invitationIds: ["new-owner"] }]);
});

test("automatic titles preserve complete valid names at both 80-character field limits", () => {
  const longGuests = [{ ...guests[0], firstName: "A".repeat(80), lastName: "B".repeat(80) }, guests[1]];
  const initial = createOrganizationState(groups, longGuests);
  const pair = { guestIds: ["a", "b"], groupIds: [], excludedGuestIds: [] };
  const next = reduceOrganization(initial, { type: "invitation", action: { type: "create", ids: ["long", "other"], selection: pair, review: previewInvitation(groups, longGuests, [], pair).review } });
  assert.equal(next.invitationOutcome?.kind, "created");
  assert.equal(next.invitations[0].title, `${longGuests[0].firstName} ${longGuests[0].lastName}`);
});

test("replacing A with C in the reviewed group blocks creation even with the same count, until a fresh review", () => {
  const group = { guestIds: [], groupIds: ["root"], excludedGuestIds: [] };
  const initial = createOrganizationState(groups, [guests[0], guests[2]]);
  const review = previewInvitation(groups, initial.guests, [], group).review;
  assert.deepEqual(review.recipientIds, ["a"]);
  const moved = reduceOrganization(initial, { type: "move-item", item: { kind: "guest", id: "a" }, destination: null });
  const changed = reduceOrganization(moved, { type: "move-item", item: { kind: "guest", id: "c" }, destination: "root" });
  const action = { type: "create", ids: ["new"], selection: group, review } as const;
  const rejected = reduceOrganization(changed, { type: "invitation", action });
  assert.ok(rejected.invitationOutcome?.kind === "error" && rejected.invitationOutcome.code === "selection-changed");
  assert.match(rejected.invitationOutcome.message, /verifica di nuovo il riepilogo/);
  assert.deepEqual(rejected, { ...changed, invitationOutcome: rejected.invitationOutcome });
  assert.equal(rejected.linkState, changed.linkState);
  const fresh = previewInvitation(groups, changed.guests, [], group).review;
  const created = reduceOrganization(rejected, { type: "invitation", action: { ...action, review: fresh } });
  assert.deepEqual(created.invitations[0].recipientIds, ["c"]);
});

test("a stale collective or individual batch cannot transfer anyone, including when a source would newly become empty", () => {
  const pair = { groupIds: [], guestIds: ["a", "c"], excludedGuestIds: [] };
  const plan = previewInvitation(groups, guests, sources, pair);
  const initial = createOrganizationState(groups, guests, sources);
  const changed = createOrganizationState(groups, guests, [{ ...sources[0], recipientIds: ["a"] }, sources[1]]);
  for (const mode of ["individuals", "collective"] as const) {
    const action = { type: "create", mode, ids: mode === "collective" ? ["all"] : ["one", "two"],
      selection: pair, review: plan.review, transfers: plan.availableTransfers, transfersConfirmed: true } as const;
    for (const [state, request, code] of [
      [initial, { ...action, selection: { ...pair, guestIds: ["a", "b"] }, transfers: transfers.slice(0, 2) }, "selection-changed"],
      [changed, action, "transfer-changed"],
    ] as const) {
      const next = reduceOrganization(state, { type: "invitation", action: request });
      assert.ok(next.invitationOutcome?.kind === "error" && next.invitationOutcome.code === code);
      assert.equal(next.invitations, state.invitations);
      assert.equal(next.linkState, state.linkState);
      assert.deepEqual(next, { ...state, invitationOutcome: next.invitationOutcome });
    }
  }
});

test("review requires unique IDs and preserves individual assignments across a harmless list reorder", () => {
  const review = previewInvitation(groups, guests, [], selection).review;
  const reversed = createOrganizationState(groups, [...guests].reverse());
  const action = { type: "create", selection, ids: ["one", "two", "three"], review } as const;
  // @ts-expect-error Old callers with only a count and selection must fail closed.
  const missing = reduceOrganization(reversed, { type: "invitation", action: { ...action, review: undefined } });
  assert.equal(missing.invitationOutcome?.kind, "error");
  assert.equal(missing.invitations, reversed.invitations);
  const invalid = reduceOrganization(reversed, { type: "invitation", action: { ...action, review: { ...review, recipientIds: ["a", "a", "c"] } } });
  assert.equal(invalid.invitationOutcome?.kind, "error");
  assert.equal(invalid.invitations, reversed.invitations);
  const created = reduceOrganization(reversed, { type: "invitation", action });
  assert.deepEqual(created.invitations.map(invite => [invite.id, ...invite.recipientIds]), [["one", "a"], ["two", "b"], ["three", "c"]]);
});
