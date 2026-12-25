import type { Guest } from "../../domain/guests/types.ts";
import { indexOrganization } from "../../domain/groups/groups.ts";
import type { Group } from "../../domain/groups/types.ts";
import { findInvitationOverlaps, invitationKind, isInvitationActive, resolveInvitationRecipients } from "../../domain/invitations/invitations.ts";
import type { Invitation, InvitationCreationMode, InvitationSelection, InvitationTransfer } from "../../domain/invitations/types.ts";

export const emptyInvitationSelection: InvitationSelection = { guestIds: [], groupIds: [], excludedGuestIds: [] };
export interface GroupSelectionState {
  readonly selected: number;
  readonly total: number;
  readonly state: "all" | "some" | "none";
}

export interface InvitationCreationOptions {
  readonly mode?: InvitationCreationMode;
  readonly transfers?: readonly InvitationTransfer[];
  readonly transfersConfirmed?: boolean;
}

// Only facts that must stay stable while the couple reviews the selection.
export interface InvitationReview {
  readonly recipientIds: readonly string[];
  readonly availableTransfers: readonly InvitationTransfer[];
  readonly emptiedSourceIds: readonly string[];
}

function sameIds(reviewed: readonly string[], current: readonly string[]): boolean {
  const ids = new Set(reviewed);
  return reviewed.length === current.length && ids.size === reviewed.length && current.every(id => ids.has(id));
}

export function reviewChange(review: InvitationReview, current: InvitationReview) {
  if (!review || !sameIds(review.recipientIds, current.recipientIds)) return "selection-changed";
  const owners = new Map(review.availableTransfers.map(item => [item.guestId, item.fromInvitationId]));
  if (owners.size !== review.availableTransfers.length || owners.size !== current.availableTransfers.length ||
    current.availableTransfers.some(item => owners.get(item.guestId) !== item.fromInvitationId) ||
    !sameIds(review.emptiedSourceIds, current.emptiedSourceIds)) return "transfer-changed";
  return null;
}

export const changedReviewMessage = "I destinatari o i trasferimenti sono cambiati. Torna alla selezione e verifica di nuovo il riepilogo.";

export function previewInvitation(groups: readonly Group[], guests: readonly Guest[], invitations: readonly Invitation[], selection: InvitationSelection, options: InvitationCreationOptions = {}) {
  const recipientIds = resolveInvitationRecipients(groups, guests, selection);
  const selectedIds = new Set(recipientIds);
  const index = indexOrganization(groups, guests);
  const counts = new Map(groups.map(group => [group.id, 0]));
  for (const guest of guests) {
    if (guest.groupId !== null && selectedIds.has(guest.id)) counts.set(guest.groupId, counts.get(guest.groupId)! + 1);
  }
  for (let cursor = index.order.length - 1; cursor >= 0; cursor--) {
    const group = index.order[cursor];
    if (group.parentGroupId !== null) counts.set(group.parentGroupId, counts.get(group.parentGroupId)! + counts.get(group.id)!);
  }
  const groupStates = new Map<string, GroupSelectionState>(groups.map(group => {
    const selected = counts.get(group.id)!;
    const total = index.totals.get(group.id)!;
    return [group.id, { selected, total, state: selected === 0 ? "none" : selected === total ? "all" : "some" }];
  }));
  // Use the existing detector with a transient candidate ID guaranteed not to collide.
  const existingIds = new Set(invitations.map(invitation => invitation.id));
  let candidateId = "draft";
  while (existingIds.has(candidateId)) candidateId += ":draft";
  const overlaps = findInvitationOverlaps([...invitations, { id: candidateId, recipientIds }])
    .filter(overlap => selectedIds.has(overlap.guestId) && overlap.invitationIds.includes(candidateId))
    .map(overlap => ({ ...overlap, invitationIds: overlap.invitationIds.filter(id => id !== candidateId) }));
  const availableTransfers = overlaps.flatMap(overlap => overlap.invitationIds.map(fromInvitationId => ({ guestId: overlap.guestId, fromInvitationId })));
  const requests = new Map(options.transfers?.map(request => [request.guestId, request.fromInvitationId]));
  const transfers = availableTransfers.filter(transfer => requests.get(transfer.guestId) === transfer.fromInvitationId);
  const transferredIds = new Set(transfers.map(transfer => transfer.guestId));
  const unresolvedOverlaps = overlaps.filter(overlap => !transferredIds.has(overlap.guestId));
  // Potential effects depend on membership, independently of the checkboxes in the dialog.
  const emptiedSources = invitations.filter(invitation => isInvitationActive(invitation) && invitation.recipientIds.length > 0 && invitation.recipientIds.every(id => selectedIds.has(id)));
  const review: InvitationReview = { recipientIds, availableTransfers, emptiedSourceIds: emptiedSources.map(source => source.id) };
  const inactivatedInvitationIds = emptiedSources.filter(source => source.recipientIds.every(id => transferredIds.has(id))).map(source => source.id);
  const individualGeneration = recipientIds.length > 1 && (options.mode ?? "individuals") === "individuals";
  const invitationCount = !recipientIds.length ? 0 : individualGeneration ? recipientIds.length : 1;
  return { review, recipientIds, groupStates, overlaps, availableTransfers, transfers, unresolvedOverlaps, inactivatedInvitationIds, individualGeneration, invitationCount,
    kind: recipientIds.length ? invitationKind({ id: candidateId, recipientIds }) : null,
    canCreate: recipientIds.length > 0 && unresolvedOverlaps.length === 0 && (!transfers.length || options.transfersConfirmed === true) };
}

export type InvitationPreview = ReturnType<typeof previewInvitation>;
export type InvitationSelectionTarget = { readonly kind: "guest" | "group"; readonly id: string };

// Every edit materializes a recipient set, so selecting/deselecting a subgroup
// can freely refine a selected ancestor without reintroducing excluded people.
export function changeInvitationSelection(groups: readonly Group[], guests: readonly Guest[], selection: InvitationSelection, target: InvitationSelectionTarget, checked: boolean): InvitationSelection {
  const selected = new Set(resolveInvitationRecipients(groups, guests, selection));
  const excluded = new Set(selection.excludedGuestIds);
  const affected = resolveInvitationRecipients(groups, guests, target.kind === "group"
    ? { ...emptyInvitationSelection, groupIds: [target.id] }
    : { ...emptyInvitationSelection, guestIds: [target.id] });
  if (target.kind === "guest") {
    if (checked) excluded.delete(target.id); else excluded.add(target.id);
  }
  for (const id of affected) {
    if (checked && !excluded.has(id)) selected.add(id); else selected.delete(id);
  }
  return { guestIds: [...selected], groupIds: [], excludedGuestIds: [...excluded] };
}

export function excludeInvitationGuests(groups: readonly Group[], guests: readonly Guest[], selection: InvitationSelection, ids: readonly string[]): InvitationSelection {
  const next = { ...selection, excludedGuestIds: [...new Set([...selection.excludedGuestIds, ...ids])] };
  resolveInvitationRecipients(groups, guests, next);
  return next;
}
