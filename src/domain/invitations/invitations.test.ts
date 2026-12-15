import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../guests/types.ts";
import type { Group } from "../groups/types.ts";
import { createInvitation, findInvitationOverlaps, guestInvitationIds, invitationKind, invitationTitleMaxLength, resolveInvitationRecipients, validateInvitations } from "./invitations.ts";
import { InvitationRuleError } from "./types.ts";
import type { Invitation, InvitationErrorCode, InvitationSelection } from "./types.ts";

const groups: readonly Group[] = Object.freeze([
  Object.freeze({ id: "child", name: "Esempio", parentGroupId: "root" }),
  Object.freeze({ id: "leaf", name: "Esempio", parentGroupId: "child" }),
  Object.freeze({ id: "other", name: "Esempio", parentGroupId: null }),
  Object.freeze({ id: "root", name: "Esempio", parentGroupId: null }),
  Object.freeze({ id: "empty", name: "Vuoto", parentGroupId: null }),
]);
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", status: "attending", groupId: "root" }),
  Object.freeze({ id: "b", firstName: "Lia", lastName: "Esempio", status: "declined", groupId: "leaf" }),
  Object.freeze({ id: "c", firstName: "Ada", lastName: "Esempio", status: "pending", groupId: null }),
  Object.freeze({ id: "d", firstName: "Paolo", lastName: "Esempio", status: "pending", groupId: "other" }),
]);
const empty: InvitationSelection = Object.freeze({ guestIds: Object.freeze([]), groupIds: Object.freeze([]), excludedGuestIds: Object.freeze([]) });
function rejects(code: InvitationErrorCode, operation: () => unknown) {
  assert.throws(operation, (error: unknown) => error instanceof InvitationRuleError && error.code === code);
}

test("composes individuals, whole groups, subgroups and mixed selections using stable guest IDs", () => {
  for (const [selection, expected] of [
    [{ ...empty, guestIds: ["c"] }, ["c"]],
    [{ ...empty, groupIds: ["root"] }, ["a", "b"]],
    [{ ...empty, groupIds: ["child"] }, ["b"]],
    [{ ...empty, groupIds: ["root", "other"], guestIds: ["c"] }, ["a", "b", "c", "d"]],
  ] as const) {
    assert.deepEqual(resolveInvitationRecipients(groups, guests, selection), expected);
  }
});

test("overlapping group selections and repeated guest IDs produce one recipient per ID", () => {
  const selection = { ...empty, groupIds: ["root", "leaf", "child", "root"], guestIds: ["a", "b", "a", "c"] };
  assert.deepEqual(createInvitation([], groups, guests, "invite", selection), { id: "invite", recipientIds: ["a", "b", "c"], status: "active" });
});

test("individual exclusions win over both explicit guests and recursively selected groups", () => {
  assert.deepEqual(resolveInvitationRecipients(groups, guests, {
    groupIds: ["root"], guestIds: ["a", "c"], excludedGuestIds: ["a", "b", "b", "d"],
  }), ["c"]);
});

test("empty drafts can be previewed, while creation rejects zero recipients after exclusions", () => {
  assert.deepEqual(resolveInvitationRecipients(groups, guests, empty), []);
  for (const selection of [empty, { ...empty, groupIds: ["empty"] }, { ...empty, groupIds: ["root"], excludedGuestIds: ["a", "b"] }]) {
    rejects("empty-recipients", () => createInvitation([], groups, guests, "new", selection));
  }
});

test("missing selected groups, people and exclusions are rejected rather than silently discarded", () => {
  rejects("missing-group", () => resolveInvitationRecipients(groups, guests, { ...empty, groupIds: ["root", "missing"] }));
  for (const field of ["guestIds", "excludedGuestIds"] as const) {
    rejects("invalid-guest", () => resolveInvitationRecipients(groups, guests, { ...empty, groupIds: ["root"], [field]: ["missing"] }));
  }
  rejects("invalid-guest", () => resolveInvitationRecipients(groups, guests, { ...empty, guestIds: ["missing"], excludedGuestIds: ["missing"] }));
});

test("uses the existing hierarchy validation for cycles and orphaned group or membership references", () => {
  for (const tree of [
    [{ id: "root", name: "A", parentGroupId: "root" }],
    [{ id: "root", name: "A", parentGroupId: "missing" }],
    [{ id: "root", name: "A", parentGroupId: "child" }, { id: "child", name: "B", parentGroupId: "root" }],
  ]) rejects("invalid-organization", () => resolveInvitationRecipients(tree, [], empty));
  rejects("invalid-organization", () => resolveInvitationRecipients([], guests, empty));
  rejects("invalid-organization", () => resolveInvitationRecipients(groups, [...guests, guests[0]], empty));
});

test("validates explicit recipient sets and unique invitation IDs on initialization", () => {
  for (const invitations of [[{ id: "", recipientIds: ["a"] }], [{ id: "same", recipientIds: ["a"] }, { id: "same", recipientIds: ["b"] }]]) {
    rejects("duplicate-id", () => validateInvitations(invitations, guests));
  }
  rejects("empty-recipients", () => validateInvitations([{ id: "one", recipientIds: [] }], guests));
  rejects("invalid-guest", () => validateInvitations([{ id: "one", recipientIds: ["a", "missing"] }], guests));
  rejects("duplicate-recipient", () => validateInvitations([{ id: "one", recipientIds: ["a", "a"] }], guests));
  rejects("invalid-guest", () => validateInvitations([], [...guests, guests[0]]));
  rejects("invalid-guest", () => validateInvitations([], [{ ...guests[0], id: "" }]));
  assert.doesNotThrow(() => validateInvitations([], []));
});

test("creation rejects missing or reused IDs and keeps existing invitations intact", () => {
  const invitations = Object.freeze([Object.freeze({ id: "one", recipientIds: Object.freeze(["a"]) })]);
  for (const id of ["", "one"]) rejects("duplicate-id", () => createInvitation(invitations, groups, guests, id, { ...empty, guestIds: ["c"] }));
  rejects("transfer-required", () => createInvitation(invitations, groups, guests, "two", { ...empty, guestIds: ["a"] }));
  const created = createInvitation(invitations, groups, guests, "two", { ...empty, guestIds: ["c"] });
  assert.deepEqual(created, { id: "two", recipientIds: ["c"], status: "active" });
  assert.equal(invitations.length, 1);
});

test("an optional title is normalized and validated independently from recipient composition", () => {
  const selection = { ...empty, guestIds: ["a"] };
  assert.equal(createInvitation([], groups, guests, "one", selection, "  E\u0301sempio   famiglia ").title, "Ésempio famiglia");
  assert.equal(createInvitation([], groups, guests, "one", selection, "  ").title, undefined);
  for (const title of ["a".repeat(invitationTitleMaxLength + 1), "A\u0000B"]) {
    rejects("invalid-title", () => createInvitation([], groups, guests, "one", selection, title));
    rejects("invalid-title", () => validateInvitations([{ id: "one", recipientIds: ["a"], title }], guests));
  }
});

test("stores only a recipient snapshot and derives the invitation kind without a type choice", () => {
  const selectedIds = ["c"];
  const invitation = createInvitation([], groups, guests, "one", { ...empty, guestIds: selectedIds });
  selectedIds.push("a");
  assert.deepEqual(invitation, { id: "one", recipientIds: ["c"], status: "active" });
  assert.equal(invitationKind(invitation), "individual");
  assert.equal(invitationKind(createInvitation([], groups, guests, "two", { ...empty, groupIds: ["root"] })), "collective");
  rejects("empty-recipients", () => invitationKind({ id: "empty", recipientIds: [] }));
});

test("detects invalid active overlaps by ID without conflating homonyms", () => {
  const invitations: readonly Invitation[] = Object.freeze([
    Object.freeze({ id: "one", recipientIds: Object.freeze(["a", "b"]) }),
    Object.freeze({ id: "two", recipientIds: Object.freeze(["b", "c"]) }),
    Object.freeze({ id: "three", recipientIds: Object.freeze(["b", "d"]) }),
  ]);
  rejects("active-overlap", () => validateInvitations(invitations, guests));
  assert.deepEqual(findInvitationOverlaps(invitations), [{ guestId: "b", invitationIds: ["one", "two", "three"] }]);
  assert.deepEqual(guestInvitationIds(invitations, "b"), ["one", "two", "three"]);
  assert.deepEqual(guestInvitationIds(invitations, "missing"), []);
  assert.deepEqual(findInvitationOverlaps([]), []);
  assert.deepEqual(findInvitationOverlaps(invitations.slice(0, 1)), []);
});

test("selection and creation are deterministic and never modify guest identity, RSVP or input arrays", () => {
  const selection = Object.freeze({ guestIds: Object.freeze(["c"]), groupIds: Object.freeze(["root"]), excludedGuestIds: Object.freeze(["b"]) });
  const before = structuredClone({ groups, guests, selection });
  assert.deepEqual(createInvitation([], groups, guests, "one", selection), createInvitation([], groups, guests, "one", selection));
  assert.deepEqual({ groups, guests, selection }, before);
});

test("resolves a 20000-level hierarchy iteratively even when every overlapping ancestor is selected", () => {
  const deep: Group[] = Array.from({ length: 20000 }, (_, i) => ({ id: `g${i}`, name: "Esempio", parentGroupId: i ? `g${i - 1}` : null }));
  const members: Guest[] = [{ ...guests[0], groupId: "g19999" }, { ...guests[1], groupId: "g10000" }];
  assert.deepEqual(resolveInvitationRecipients(deep, members, { ...empty, groupIds: deep.map(group => group.id) }), ["a", "b"]);
  assert.deepEqual(resolveInvitationRecipients(deep, members, { ...empty, groupIds: ["g15000"] }), ["a"]);
});
