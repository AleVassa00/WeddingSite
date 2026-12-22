import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../guests/types.ts";
import type { Invitation, InvitationErrorCode, InvitationLinkState } from "./types.ts";
import { InvitationRuleError } from "./types.ts";
import { activeInvitationReference, ensureInvitationLinks, isDemoInvitationReference, regenerateInvitationLink, revokeInvitation, validateInvitationLinks } from "./links.ts";

const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", groupId: null, status: "attending" }),
  Object.freeze({ id: "b", firstName: "Lia", lastName: "Esempio", groupId: null, status: "declined" }),
]);
const invitations: readonly Invitation[] = Object.freeze([
  Object.freeze({ id: "stable-a", title: "Ada", recipientIds: Object.freeze(["a"]) }),
  Object.freeze({ id: "stable-b", title: "Lia", recipientIds: Object.freeze(["b"]) }),
  Object.freeze({ id: "old", status: "inactive", recipientIds: Object.freeze([]) }),
]);
function rejects(code: InvitationErrorCode, operation: () => unknown) {
  assert.throws(operation, (error: unknown) => error instanceof InvitationRuleError && error.code === code);
}

test("assigns deterministic demo references automatically to active invitations, independently from stable IDs", () => {
  const state = ensureInvitationLinks(invitations);
  assert.deepEqual(state, { links: [{ invitationId: "stable-a", reference: "demo-1" }, { invitationId: "stable-b", reference: "demo-2" }], nextReferenceNumber: 3 });
  assert.deepEqual(state, ensureInvitationLinks(invitations));
  assert.equal(ensureInvitationLinks(invitations, state), state);
  assert.equal(activeInvitationReference(invitations, state, "old"), null);
  assert.equal(activeInvitationReference(invitations, state, "missing"), null);
  assert.equal(activeInvitationReference(invitations, state, "stable-a"), "demo-1");
  assert.deepEqual(ensureInvitationLinks([]), { links: [], nextReferenceNumber: 1 });
});

test("regeneration requires confirmation and only replaces the reference, never reusing an earlier one", () => {
  const initial = Object.freeze(ensureInvitationLinks(invitations));
  rejects("confirmation-required", () => regenerateInvitationLink(invitations, initial, "stable-a", false));
  const next = regenerateInvitationLink(invitations, initial, "stable-a", true);
  assert.equal(activeInvitationReference(invitations, next, "stable-a"), "demo-3");
  assert.equal(next.links[1], initial.links[1]);
  assert.equal(initial.links[0].reference, "demo-1");
  const twice = regenerateInvitationLink(invitations, next, "stable-a", true);
  assert.equal(activeInvitationReference(invitations, twice, "stable-a"), "demo-4");
  assert.equal(twice.links.some(link => link.reference === "demo-1" || link.reference === "demo-3"), false);
  assert.deepEqual(invitations[0], { id: "stable-a", title: "Ada", recipientIds: ["a"] });
});

test("revocation retains identity and historical recipients while disabling the shareable reference", () => {
  const links = ensureInvitationLinks(invitations);
  rejects("confirmation-required", () => revokeInvitation(invitations, guests, "stable-a", false));
  const revoked = revokeInvitation(invitations, guests, "stable-a", true);
  assert.deepEqual(revoked[0], { ...invitations[0], status: "inactive" });
  assert.equal(revoked[0].recipientIds, invitations[0].recipientIds);
  assert.equal(revoked[1], invitations[1]);
  assert.equal(activeInvitationReference(revoked, links, "stable-a"), null);
  assert.equal(ensureInvitationLinks(revoked, links), links);
  assert.equal(guests[0].status, "attending");
  rejects("inactive-invitation", () => regenerateInvitationLink(revoked, links, "stable-a", true));
  rejects("inactive-invitation", () => revokeInvitation(revoked, guests, "stable-a", true));
  rejects("missing-invitation", () => regenerateInvitationLink(invitations, links, "missing", true));
});

test("rejects missing links, duplicate references, orphaned associations and corrupt or exhausted counters", () => {
  const cases: readonly InvitationLinkState[] = [
    { links: [], nextReferenceNumber: 1 },
    { links: [{ invitationId: "stable-a", reference: "demo-1" }, { invitationId: "stable-b", reference: "demo-1" }], nextReferenceNumber: 2 },
    { links: [{ invitationId: "missing", reference: "demo-1" }], nextReferenceNumber: 2 },
    { links: [{ invitationId: "stable-a", reference: "production-token" }], nextReferenceNumber: 2 },
    { links: [{ invitationId: "stable-a", reference: "demo-2" }], nextReferenceNumber: 2 },
    { links: [], nextReferenceNumber: 0 },
  ];
  for (const state of cases) rejects("invalid-link", () => validateInvitationLinks(invitations, state));
  rejects("invalid-link", () => ensureInvitationLinks(invitations, { links: [], nextReferenceNumber: Number.MAX_SAFE_INTEGER }));
  for (const value of ["", "demo-0", "demo-01", "demo--1", "demo-1/path", "demo-1?guest=a", `demo-${Number.MAX_SAFE_INTEGER + 1}`]) assert.equal(isDemoInvitationReference(value), false);
});
