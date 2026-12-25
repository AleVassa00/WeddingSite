import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../guests/types.ts";
import { createInvitations, findInvitationOverlaps, invitationKind, invitationTitleMaxLength, validateInvitations } from "./invitations.ts";
import { InvitationRuleError } from "./types.ts";
import type { Invitation, InvitationDraft, InvitationErrorCode, InvitationTransfer } from "./types.ts";

const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", groupId: null, status: "attending" }),
  Object.freeze({ id: "b", firstName: "Ada", lastName: "Esempio", groupId: null, status: "declined" }),
  Object.freeze({ id: "c", firstName: "Lia", lastName: "Esempio", groupId: null, status: "pending" }),
]);
const source: readonly Invitation[] = Object.freeze([
  Object.freeze({ id: "family", title: "Famiglia", recipientIds: Object.freeze(["a", "b"]), status: "active", futureField: "preserved" }),
  Object.freeze({ id: "solo", title: "Lia", recipientIds: Object.freeze(["c"]) }),
]);
function rejects(code: InvitationErrorCode, operation: () => unknown) {
  assert.throws(operation, (error: unknown) => error instanceof InvitationRuleError && error.code === code);
}

test("a name-derived title is individual and survives an emptied source", () => {
  const named = { id: "named", titleSource: "guest-name", title: "Ada Esempio", recipientIds: ["a"] } as const;
  rejects("invalid-title", () => createInvitations([], guests, [{ ...named, recipientIds: ["a", "b"] }]));
  rejects("invalid-title", () => createInvitations([], guests, [{ ...named, title: "" }]));
  const result = createInvitations([named], guests, [{ id: "new", recipientIds: ["a", "b"] }],
    [{ guestId: "a", fromInvitationId: "named" }], true);
  assert.deepEqual(result.invitations[0], { ...named, recipientIds: [], status: "inactive" });
});

test("enforces exclusive active associations without structurally limiting historical associations or homonyms", () => {
  validateInvitations(source, guests);
  rejects("active-overlap", () => validateInvitations([...source, { id: "duplicate", recipientIds: ["a"] }], guests));
  const history: Invitation = { id: "historic", status: "inactive", recipientIds: ["a"] };
  validateInvitations([...source, history], guests);
  assert.deepEqual(findInvitationOverlaps([...source, history]), []);
  validateInvitations([{ id: "empty-history", status: "inactive", recipientIds: [] }], guests);
  assert.equal(invitationKind({ status: "inactive", recipientIds: [] }), null);
  rejects("empty-recipients", () => validateInvitations([{ id: "empty-active", status: "active", recipientIds: [] }], guests));
  rejects("invalid-guest", () => validateInvitations([{ id: "bad-history", status: "inactive", recipientIds: ["missing"] }], guests));
});

test("a confirmed partial transfer preserves the source identity and keeps it active", () => {
  const next = createInvitations(source, guests, [{ id: "new", recipientIds: ["a"], title: "Ada" }], [{ guestId: "a", fromInvitationId: "family" }], true);
  assert.deepEqual(next.invitations[0], { ...source[0], recipientIds: ["b"], status: "active" });
  assert.equal(next.invitations[1], source[1]);
  assert.deepEqual(next.created, [{ id: "new", recipientIds: ["a"], title: "Ada", status: "active" }]);
  assert.deepEqual(next.inactivatedInvitationIds, []);
  assert.deepEqual(source[0].recipientIds, ["a", "b"]);
});

test("transfers from multiple sources and batch creation form one result, inactivating only emptied sources", () => {
  const drafts = guests.map(guest => ({ id: `new-${guest.id}`, recipientIds: [guest.id] }));
  const transfers = [{ guestId: "a", fromInvitationId: "family" }, { guestId: "b", fromInvitationId: "family" }, { guestId: "c", fromInvitationId: "solo" }];
  const next = createInvitations(source, guests, drafts, transfers, true);
  assert.deepEqual(next.inactivatedInvitationIds, ["family", "solo"]);
  assert.deepEqual(next.invitations.slice(0, 2), source.map(invitation => ({ ...invitation, recipientIds: [], status: "inactive" })));
  assert.equal(next.created.length, 3);
  assert.deepEqual(next.transferredGuestIds, ["a", "b", "c"]);
  assert.deepEqual(findInvitationOverlaps(next.invitations), []);
  validateInvitations(next.invitations, guests);
  assert.deepEqual(next, createInvitations(source, guests, drafts, transfers, true));
});

test("unconfirmed, missing, duplicate, stale and unrelated transfer authorizations cannot alter sources", () => {
  const drafts = [{ id: "new", recipientIds: ["a"] }];
  rejects("transfer-required", () => createInvitations(source, guests, drafts));
  rejects("transfer-confirmation-required", () => createInvitations(source, guests, drafts, [{ guestId: "a", fromInvitationId: "family" }]));
  const requests: readonly (readonly InvitationTransfer[])[] = [
    [{ guestId: "a", fromInvitationId: "missing" }],
    [{ guestId: "a", fromInvitationId: "solo" }],
    [{ guestId: "b", fromInvitationId: "family" }],
    [{ guestId: "a", fromInvitationId: "family" }, { guestId: "a", fromInvitationId: "family" }],
    [{ guestId: "missing", fromInvitationId: "family" }],
  ];
  for (const transfers of requests) rejects("transfer-changed", () => createInvitations(source, guests, drafts, transfers, true));
  assert.deepEqual(source[0].recipientIds, ["a", "b"]);
});

test("a failure in the final draft never creates a partial batch or applies any planned transfer", () => {
  const before = structuredClone({ source, guests });
  const valid = { id: "first", recipientIds: ["a"] };
  const failures: readonly [InvitationDraft, InvitationErrorCode][] = [
    [{ id: "first", recipientIds: ["b"] }, "duplicate-id"],
    [{ id: "family", recipientIds: ["b"] }, "duplicate-id"],
    [{ id: "", recipientIds: ["b"] }, "duplicate-id"],
    [{ id: "last", recipientIds: ["missing"] }, "invalid-guest"],
    [{ id: "last", recipientIds: [] }, "empty-recipients"],
    [{ id: "last", recipientIds: ["b", "b"] }, "duplicate-recipient"],
    [{ id: "last", recipientIds: ["a"] }, "active-overlap"],
    [{ id: "last", recipientIds: ["b"], title: "x".repeat(invitationTitleMaxLength + 1) }, "invalid-title"],
  ];
  for (const [invalid, code] of failures) {
    rejects(code, () => createInvitations(source, guests, [valid, invalid], [{ guestId: "a", fromInvitationId: "family" }, { guestId: "b", fromInvitationId: "family" }], true));
    assert.deepEqual({ source, guests }, before);
  }
  rejects("invalid-batch", () => createInvitations(source, guests, []));
  rejects("duplicate-id", () => createInvitations([{ id: "old", status: "inactive", recipientIds: [] }], guests, [{ id: "old", recipientIds: ["a"] }]));
});

test("a changed owner or an emptied source invalidates previously approved transfers", () => {
  const changed: readonly Invitation[] = [{ id: "family", status: "inactive", recipientIds: [] }, { id: "other", recipientIds: ["a"] }];
  rejects("transfer-changed", () => createInvitations(changed, guests, [{ id: "new", recipientIds: ["a"] }], [{ guestId: "a", fromInvitationId: "family" }], true));
  const unassigned: readonly Invitation[] = [{ id: "family", status: "inactive", recipientIds: [] }];
  rejects("transfer-changed", () => createInvitations(unassigned, guests, [{ id: "new", recipientIds: ["a"] }], [{ guestId: "a", fromInvitationId: "family" }], true));
});

test("new records snapshot draft IDs and never mutate guest identity, RSVP or extra fields", () => {
  const recipientIds = ["a"];
  const before = structuredClone(guests);
  const result = createInvitations([], guests, [{ id: "new", recipientIds }]);
  recipientIds.push("b");
  assert.deepEqual(result.created[0].recipientIds, ["a"]);
  assert.deepEqual(guests, before);
});
