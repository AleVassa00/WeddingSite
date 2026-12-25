import assert from "node:assert/strict";
import test from "node:test";
import type { Guest } from "../../domain/guests/types.ts";
import type { InvitationSelection } from "../../domain/invitations/types.ts";
import { createInvitation } from "../../domain/invitations/invitations.ts";
import { changeInvitationSelection, emptyInvitationSelection, excludeInvitationGuests, previewInvitation } from "./selection.ts";

const groups = Object.freeze([
  Object.freeze({ id: "root", name: "Esempio", parentGroupId: null }),
  Object.freeze({ id: "child", name: "Esempio", parentGroupId: "root" }),
  Object.freeze({ id: "leaf", name: "Esempio", parentGroupId: "child" }),
  Object.freeze({ id: "empty", name: "Vuoto", parentGroupId: null }),
]);
const guests: readonly Guest[] = Object.freeze([
  Object.freeze({ id: "a", firstName: "Ada", lastName: "Esempio", groupId: "root", status: "attending" }),
  Object.freeze({ id: "b", firstName: "Lia", lastName: "Esempio", groupId: "child", status: "declined" }),
  Object.freeze({ id: "c", firstName: "Lia", lastName: "Esempio", groupId: "leaf", status: "pending" }),
  Object.freeze({ id: "d", firstName: "Anna", lastName: "Esempio", groupId: null, status: "pending" }),
]);

test("previews actual counts and complete, partial, empty groups including descendants", () => {
  const preview = previewInvitation(groups, guests, [], { guestIds: ["b"], groupIds: [], excludedGuestIds: [] });
  assert.deepEqual(preview.groupStates.get("root"), { selected: 1, total: 3, state: "some" });
  assert.deepEqual(preview.groupStates.get("child"), { selected: 1, total: 2, state: "some" });
  assert.deepEqual(preview.groupStates.get("leaf"), { selected: 0, total: 1, state: "none" });
  assert.deepEqual(preview.groupStates.get("empty"), { selected: 0, total: 0, state: "none" });
  assert.equal(preview.canCreate, true);
  assert.equal(preview.kind, "individual");
  assert.equal(previewInvitation(groups, guests, [], { ...emptyInvitationSelection, groupIds: ["root"] }).kind, "collective");
  assert.equal(previewInvitation(groups, guests, [], emptyInvitationSelection).kind, null);
  assert.equal(previewInvitation(groups, guests, [], emptyInvitationSelection).canCreate, false);
});

test("freely combines groups and people, deselects a subgroup and selects it again without duplication", () => {
  let selection = changeInvitationSelection(groups, guests, emptyInvitationSelection, { kind: "group", id: "root" }, true);
  selection = changeInvitationSelection(groups, guests, selection, { kind: "guest", id: "d" }, true);
  selection = changeInvitationSelection(groups, guests, selection, { kind: "group", id: "leaf" }, true);
  assert.deepEqual(previewInvitation(groups, guests, [], selection).recipientIds, ["a", "b", "c", "d"]);
  selection = changeInvitationSelection(groups, guests, selection, { kind: "group", id: "child" }, false);
  assert.deepEqual(previewInvitation(groups, guests, [], selection).recipientIds, ["a", "d"]);
  selection = changeInvitationSelection(groups, guests, selection, { kind: "group", id: "child" }, true);
  assert.deepEqual(previewInvitation(groups, guests, [], selection).groupStates.get("root"), { selected: 3, total: 3, state: "all" });
});

test("refines a group preselection and preserves exclusions while modifying unrelated people", () => {
  const initial = Object.freeze({ guestIds: Object.freeze([]), groupIds: Object.freeze(["root"]), excludedGuestIds: Object.freeze([]) });
  let selection = changeInvitationSelection(groups, guests, initial, { kind: "guest", id: "b" }, false);
  selection = changeInvitationSelection(groups, guests, selection, { kind: "guest", id: "d" }, true);
  assert.deepEqual(previewInvitation(groups, guests, [], selection).recipientIds, ["a", "c", "d"]);
  assert.deepEqual(initial.groupIds, ["root"]);
  assert.deepEqual(selection, changeInvitationSelection(groups, guests, selection, { kind: "guest", id: "d" }, true));
  assert.throws(() => changeInvitationSelection(groups, guests, selection, { kind: "group", id: "missing" }, true));
  assert.throws(() => changeInvitationSelection(groups, guests, selection, { kind: "guest", id: "missing" }, false));
});

test("excluding the sole member of a subgroup survives ancestor selection until explicit personal reinclusion", () => {
  let selection: InvitationSelection = { ...emptyInvitationSelection, groupIds: ["leaf"] };
  selection = changeInvitationSelection(groups, guests, selection, { kind: "guest", id: "c" }, false);
  for (const [id, checked] of [["root", true], ["child", false], ["child", true], ["leaf", true]] as const) {
    selection = changeInvitationSelection(groups, guests, selection, { kind: "group", id }, checked);
    assert.deepEqual(selection.excludedGuestIds, ["c"]);
  }
  const partial = previewInvitation(groups, guests, [], selection);
  assert.deepEqual(partial.recipientIds, ["a", "b"]);
  assert.deepEqual(partial.groupStates.get("child"), { selected: 1, total: 2, state: "some" });
  selection = changeInvitationSelection(groups, guests, selection, { kind: "guest", id: "c" }, true);
  assert.deepEqual(selection.excludedGuestIds, []);
  assert.equal(previewInvitation(groups, guests, [], selection).groupStates.get("root")?.state, "all");
});

test("bulk exclusions survive group selections and only a reselected person requires transfer again", () => {
  const invitations = [{ id: "old", recipientIds: ["b", "c"] }];
  const excluded = excludeInvitationGuests(groups, guests, { ...emptyInvitationSelection, groupIds: ["child"] }, ["b", "c"]);
  const parent = changeInvitationSelection(groups, guests, excluded, { kind: "group", id: "root" }, true);
  assert.deepEqual(previewInvitation(groups, guests, invitations, parent).recipientIds, ["a"]);
  const restored = changeInvitationSelection(groups, guests, parent, { kind: "guest", id: "b" }, true);
  const preview = previewInvitation(groups, guests, invitations, restored);
  assert.deepEqual(preview.recipientIds, ["a", "b"]);
  assert.deepEqual(preview.availableTransfers, [{ guestId: "b", fromInvitationId: "old" }]);
  assert.equal(preview.canCreate, false);
});

test("overlap preview identifies only selected people and existing invitation IDs, even with draft-like IDs", () => {
  const invitations = [{ id: "draft", recipientIds: ["a"] }, { id: "draft:draft", recipientIds: ["c"] }];
  const preview = previewInvitation(groups, guests, invitations, { guestIds: [], groupIds: ["root"], excludedGuestIds: ["c"] });
  assert.deepEqual(preview.overlaps, [{ guestId: "a", invitationIds: ["draft"] }]);
  assert.equal(preview.canCreate, false);
  const selection = changeInvitationSelection(groups, guests, { guestIds: [], groupIds: ["root"], excludedGuestIds: ["c"] }, { kind: "guest", id: "a" }, false);
  assert.equal(previewInvitation(groups, guests, invitations, selection).canCreate, true);
  assert.throws(() => createInvitation(invitations, groups, guests, "new", { ...emptyInvitationSelection, guestIds: ["a"] }));
});
