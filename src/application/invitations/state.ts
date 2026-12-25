import type { Guest } from "../../domain/guests/types.ts";
import type { Group } from "../../domain/groups/types.ts";
import { createInvitations, isInvitationActive, validateInvitations } from "../../domain/invitations/invitations.ts";
import { InvitationRuleError } from "../../domain/invitations/types.ts";
import type { Invitation, InvitationSelection } from "../../domain/invitations/types.ts";
import type { InvitationsState } from "./contracts.ts";
import { changedReviewMessage, previewInvitation, reviewChange } from "./selection.ts";
import type { InvitationCreationOptions, InvitationReview } from "./selection.ts";
import { ensureInvitationLinks, regenerateInvitationLink, revokeInvitation, validateInvitationLinks } from "../../domain/invitations/links.ts";

export type InvitationsAction =
  | ({ readonly type: "create"; readonly ids: readonly string[]; readonly selection: InvitationSelection; readonly review: InvitationReview; readonly title?: string } & InvitationCreationOptions)
  | { readonly type: "regenerate-link"; readonly id: string; readonly confirmed: boolean }
  | { readonly type: "revoke"; readonly id: string; readonly confirmed: boolean };

export function createInvitationsState(invitations: readonly Invitation[], guests: readonly Guest[]): InvitationsState {
  validateInvitations(invitations, guests);
  return { invitations, invitationOutcome: null, linkState: ensureInvitationLinks(invitations) };
}

function guestTitle(guest: Guest): string {
  return `${guest.firstName} ${guest.lastName}`;
}

export function updateGuestInvitationTitle(invitations: readonly Invitation[], guest: Guest): readonly Invitation[] {
  const active = invitations.find(invitation => invitation.titleSource === "guest-name" && isInvitationActive(invitation)
    && invitation.recipientIds.length === 1 && invitation.recipientIds[0] === guest.id);
  const title = guestTitle(guest);
  if (!active || active.title === title) return invitations;
  return invitations.map(invitation => invitation === active ? { ...invitation, title } : invitation);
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
    if (!preview.invitationCount) throw new InvitationRuleError("empty-recipients", "Seleziona almeno un destinatario e verifica di nuovo il riepilogo.");
    const change = reviewChange(action.review, preview.review);
    if (change) return { ...state, invitationOutcome: { kind: "error", code: change, message: changedReviewMessage } };
    if (action.ids.length !== preview.invitationCount) throw new InvitationRuleError("invalid-batch", "Il numero di inviti non corrisponde alla selezione. Rivedi il riepilogo.");
    const byGuest = new Map(guests.map(guest => [guest.id, guest]));
    const drafts = preview.individualGeneration ? action.review.recipientIds.map((id, position) => {
      const guest = byGuest.get(id)!;
      return { id: action.ids[position], recipientIds: [id], title: guestTitle(guest), titleSource: "guest-name" as const };
    }) : [{ id: action.ids[0], recipientIds: action.review.recipientIds, title: action.title }];
    const result = createInvitations(state.invitations, guests, drafts, action.transfers, action.transfersConfirmed);
    return { invitations: result.invitations, linkState: ensureInvitationLinks(result.invitations, state.linkState),
      invitationOutcome: { kind: "created", invitationIds: result.created.map(invitation => invitation.id), transferredGuestIds: result.transferredGuestIds,
        inactivatedInvitationIds: result.inactivatedInvitationIds, message: result.created.length === 1 ? "Invito creato." : `${result.created.length} inviti creati.` } };
  } catch (error) {
    if (!(error instanceof InvitationRuleError)) throw error;
    const missingSelection = action.type === "create" && (error.code === "missing-group" || error.code === "invalid-guest");
    return { ...state, invitationOutcome: { kind: "error", code: error.code,
      message: missingSelection ? `${error.message} Torna alla selezione e verifica di nuovo il riepilogo.` : error.message } };
  }
}
