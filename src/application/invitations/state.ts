import type { Guest } from "../../domain/guests/types.ts";
import type { Group } from "../../domain/groups/types.ts";
import { createInvitations, validateInvitations } from "../../domain/invitations/invitations.ts";
import { InvitationRuleError } from "../../domain/invitations/types.ts";
import type { Invitation, InvitationSelection } from "../../domain/invitations/types.ts";
import type { InvitationsState } from "./contracts.ts";
import { previewInvitation } from "./selection.ts";
import type { InvitationCreationOptions } from "./selection.ts";
import { ensureInvitationLinks, regenerateInvitationLink, revokeInvitation, validateInvitationLinks } from "../../domain/invitations/links.ts";

export type InvitationsAction =
  | ({ readonly type: "create"; readonly ids: readonly string[]; readonly selection: InvitationSelection; readonly title?: string } & InvitationCreationOptions)
  | { readonly type: "regenerate-link"; readonly id: string; readonly confirmed: boolean }
  | { readonly type: "revoke"; readonly id: string; readonly confirmed: boolean };

export function createInvitationsState(invitations: readonly Invitation[], guests: readonly Guest[]): InvitationsState {
  validateInvitations(invitations, guests);
  return { invitations, invitationOutcome: null, linkState: ensureInvitationLinks(invitations) };
}

export function reduceInvitations(state: InvitationsState, action: InvitationsAction, groups: readonly Group[], guests: readonly Guest[]): InvitationsState {
  try {
    validateInvitationLinks(state.invitations, state.linkState);
    if (action.type === "regenerate-link") {
      return { ...state, linkState: regenerateInvitationLink(state.invitations, state.linkState, action.id, action.confirmed),
        invitationOutcome: { kind: "regenerated", invitationId: action.id, message: "Collegamento dimostrativo rigenerato." } };
    }
    if (action.type === "revoke") {
      return { ...state, invitations: revokeInvitation(state.invitations, guests, action.id, action.confirmed),
        invitationOutcome: { kind: "revoked", invitationId: action.id, message: "Invito reso inattivo. Risposte RSVP conservate." } };
    }
    const preview = previewInvitation(groups, guests, state.invitations, action.selection, action);
    if (!preview.invitationCount) throw new InvitationRuleError("empty-recipients", "Seleziona almeno un destinatario.");
    if (action.ids.length !== preview.invitationCount) throw new InvitationRuleError("invalid-batch", "Il numero di inviti non corrisponde alla selezione. Rivedi il riepilogo.");
    const byGuest = new Map(guests.map(guest => [guest.id, guest]));
    const drafts = preview.individualGeneration ? preview.recipientIds.map((id, position) => {
      const guest = byGuest.get(id)!;
      return { id: action.ids[position], recipientIds: [id], title: `${guest.firstName} ${guest.lastName}` };
    }) : [{ id: action.ids[0], recipientIds: preview.recipientIds, title: action.title }];
    const result = createInvitations(state.invitations, guests, drafts, action.transfers, action.transfersConfirmed);
    return { invitations: result.invitations, linkState: ensureInvitationLinks(result.invitations, state.linkState),
      invitationOutcome: { kind: "created", invitationIds: result.created.map(invitation => invitation.id), transferredGuestIds: result.transferredGuestIds,
        inactivatedInvitationIds: result.inactivatedInvitationIds, message: result.created.length === 1 ? "Invito creato." : `${result.created.length} inviti creati.` } };
  } catch (error) {
    if (!(error instanceof InvitationRuleError)) throw error;
    return { ...state, invitationOutcome: { kind: "error", code: error.code, message: error.message } };
  }
}
