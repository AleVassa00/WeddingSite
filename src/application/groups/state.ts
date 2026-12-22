import type { Guest } from "../../domain/guests/types.ts";
import { assignGuests, indexOrganization, moveOrganizationItem, removeGroup, saveGroup } from "../../domain/groups/groups.ts";
import { GroupRuleError } from "../../domain/groups/types.ts";
import { normalizeOrganizationOrder } from "../../domain/groups/ordering.ts";
import { moveOrderedItem } from "../../domain/groups/orderedMoves.ts";
import type { Group, GroupDraft, OrganizationItem } from "../../domain/groups/types.ts";
import { guestInvitationIds } from "../../domain/invitations/invitations.ts";
import type { Invitation } from "../../domain/invitations/types.ts";
import { createInvitationsState, reduceInvitations } from "../invitations/state.ts";
import type { InvitationsAction } from "../invitations/state.ts";
import { createGuestsState, reduceGuests } from "../guests/state.ts";
import type { GuestsAction } from "../guests/state.ts";
import type { OrganizationState } from "./contracts.ts";
import { recordAdministrativeResponse, resetAdministrativeResponse } from "../../domain/rsvp/administrative.ts";
import type { RsvpDraft } from "../../domain/rsvp/rsvp.ts";
import type { GuestEditConfirmations, GuestEditDraft } from "../guests/contracts.ts";
import { applyGuestEdit } from "../guests/edit.ts";

export type OrganizationAction =
  | { readonly type: "edit-guest"; readonly guestId: string; readonly draft: GuestEditDraft; readonly confirmations: GuestEditConfirmations; readonly recordedAt: string }
  | { readonly type: "save-response"; readonly guestId: string; readonly draft: RsvpDraft; readonly recordedAt: string }
  | { readonly type: "reset-response"; readonly guestId: string; readonly confirmed: boolean }
  | { readonly type: "guest"; readonly action: GuestsAction }
  | { readonly type: "invitation"; readonly action: InvitationsAction }
  | { readonly type: "save-group"; readonly id: string; readonly input: GroupDraft; readonly editing: boolean }
  | { readonly type: "remove-group"; readonly id: string; readonly confirmed: boolean }
  | { readonly type: "assign-guests"; readonly ids: readonly string[]; readonly groupId: string | null }
  | { readonly type: "move-item"; readonly item: OrganizationItem; readonly destination: string | null; readonly beforeId?: string | null }
  | { readonly type: "undo-move" };

export function createOrganizationState(groups: readonly Group[], guests: readonly Guest[], invitations: readonly Invitation[] = []): OrganizationState {
  indexOrganization(groups, guests);
  return { ...createGuestsState(guests), ...createInvitationsState(invitations, guests), guestDeletionBlock: null,
    groups, order: normalizeOrganizationOrder(groups, guests), groupOutcome: null, lastMove: null, responseOutcome: null, editOutcome: null };
}

export function reduceOrganization(state: OrganizationState, action: OrganizationAction): OrganizationState {
  if (action.type === "edit-guest") {
    const result = applyGuestEdit(state.guests, action.guestId, action.draft, action.confirmations, action.recordedAt);
    return { ...state, guests: result.guests, outcome: null, guestDeletionBlock: null, editOutcome: result.outcome, lastMove: result.nameChanged ? null : state.lastMove };
  }
  if (action.type === "save-response" || action.type === "reset-response") {
    const result = action.type === "save-response"
      ? recordAdministrativeResponse(state.guests, action.guestId, action.draft, action.recordedAt)
      : resetAdministrativeResponse(state.guests, action.guestId, action.confirmed);
    if (result.kind === "saved" || result.kind === "reset") {
      return { ...state, guests: result.guests, responseOutcome: { kind: result.kind, guestId: result.guestId } };
    }
    return { ...state, responseOutcome: result };
  }
  if (action.type === "invitation") {
    return { ...state, ...reduceInvitations(state, action.action, state.groups, state.guests) };
  }
  if (action.type === "guest") {
    if (action.action.type === "remove" && action.action.confirmed) {
      const invitationIds = guestInvitationIds(state.invitations, action.action.id);
      if (invitationIds.length) {
        return { ...state, outcome: null, editOutcome: null, guestDeletionBlock: {
          code: "invitation-deletion-policy-pending", guestId: action.action.id, invitationIds,
          message: "Cancellazione sospesa: l’invitato è destinatario di inviti esistenti. La politica di cancellazione deve essere approvata; nessun dato è stato modificato.",
        } };
      }
    }
    const next = reduceGuests(state, action.action);
    return { ...state, ...next, editOutcome: null, guestDeletionBlock: null, order: next.guests === state.guests ? state.order : normalizeOrganizationOrder(state.groups, next.guests, state.order), lastMove: next.guests === state.guests ? state.lastMove : null };
  }
  try {
    if (action.type === "move-item") {
      const { groups, guests, from, order } = moveOrderedItem(state.groups, state.guests, state.order, action.item, action.destination, action.beforeId);
      if (groups === state.groups && guests === state.guests && order === state.order) return state;
      return { ...state, groups, guests, order, lastMove: { item: action.item, from, to: action.destination, order: state.order },
        groupOutcome: { kind: "moved", message: "Spostamento completato." } };
    }
    if (action.type === "undo-move") {
      if (!state.lastMove) return state;
      const { groups, guests } = moveOrganizationItem(state.groups, state.guests, state.lastMove.item, state.lastMove.from);
      return { ...state, groups, guests, order: state.lastMove.order, lastMove: null, groupOutcome: { kind: "undone", message: "Ultimo spostamento annullato." } };
    }
    if (action.type === "save-group") {
      const groups = saveGroup(state.groups, action.id, action.input, action.editing);
      return { ...state, groups, order: normalizeOrganizationOrder(groups, state.guests, state.order), lastMove: null, groupOutcome: { kind: "saved", message: "Gruppo salvato." } };
    }
    if (action.type === "remove-group") {
      const groups = removeGroup(state.groups, state.guests, action.id, action.confirmed);
      return { ...state, groups, order: normalizeOrganizationOrder(groups, state.guests, state.order), lastMove: null, groupOutcome: { kind: "removed", message: "Gruppo vuoto eliminato. Nessun invitato eliminato." } };
    }
    const guests = assignGuests(state.groups, state.guests, action.ids, action.groupId);
    return { ...state, guests, order: normalizeOrganizationOrder(state.groups, guests, state.order), lastMove: null, groupOutcome: { kind: "assigned", message: "Appartenenza aggiornata. Identità e stato RSVP conservati." } };
  } catch (error) {
    if (!(error instanceof GroupRuleError)) throw error;
    return { ...state, groupOutcome: { kind: "error", code: error.code, message: error.message } };
  }
}
