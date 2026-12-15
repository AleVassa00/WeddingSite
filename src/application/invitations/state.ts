import type { Guest } from "../../domain/guests/types.ts";
import type { Group } from "../../domain/groups/types.ts";
import { createInvitations, validateInvitations } from "../../domain/invitations/invitations.ts";
import { InvitationRuleError } from "../../domain/invitations/types.ts";
import type { Invitation, InvitationSelection } from "../../domain/invitations/types.ts";
import type { InvitationsState } from "./contracts.ts";
import { previewInvitation } from "./selection.ts";
import type { InvitationCreationOptions } from "./selection.ts";

export type InvitationsAction = { readonly type: "create"; readonly ids: readonly string[]; readonly selection: InvitationSelection; readonly title?: string } & InvitationCreationOptions;

export function createInvitationsState(invitations: readonly Invitation[], guests: readonly Guest[]): InvitationsState {
  validateInvitations(invitations, guests);
  return { invitations, invitationOutcome: null };
}

export function reduceInvitations(state: InvitationsState, action: InvitationsAction, groups: readonly Group[], guests: readonly Guest[]): InvitationsState {
  try {
    const preview = previewInvitation(groups, guests, state.invitations, action.selection, action);
    if (!preview.invitationCount) throw new InvitationRuleError("empty-recipients", "Seleziona almeno un destinatario.");
    if (action.ids.length !== preview.invitationCount) throw new InvitationRuleError("invalid-batch", "Il numero di inviti non corrisponde alla selezione. Rivedi il riepilogo.");
    const byGuest = new Map(guests.map(guest => [guest.id, guest]));
    const drafts = preview.individualGeneration ? preview.recipientIds.map((id, position) => {
      const guest = byGuest.get(id)!;
      return { id: action.ids[position], recipientIds: [id], title: `${guest.firstName} ${guest.lastName}` };
    }) : [{ id: action.ids[0], recipientIds: preview.recipientIds, title: action.title }];
    const result = createInvitations(state.invitations, guests, drafts, action.transfers, action.transfersConfirmed);
    return { invitations: result.invitations,
      invitationOutcome: { kind: "created", invitationIds: result.created.map(invitation => invitation.id), transferredGuestIds: result.transferredGuestIds,
        inactivatedInvitationIds: result.inactivatedInvitationIds, message: result.created.length === 1 ? "Invito creato." : `${result.created.length} inviti creati.` } };
  } catch (error) {
    if (!(error instanceof InvitationRuleError)) throw error;
    return { ...state, invitationOutcome: { kind: "error", code: error.code, message: error.message } };
  }
}
