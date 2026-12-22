import type { Guest } from "../guests/types.ts";
import { isInvitationActive, validateInvitations } from "./invitations.ts";
import { InvitationRuleError } from "./types.ts";
import type { Invitation, InvitationLink, InvitationLinkState } from "./types.ts";

export function isDemoInvitationReference(value: string): boolean {
  if (!/^demo-[1-9]\d*$/u.test(value)) return false;
  return Number.isSafeInteger(Number(value.slice(5)));
}

function assertLinkState(invitations: readonly Invitation[], state: InvitationLinkState, requireActiveLinks: boolean): void {
  if (!Number.isSafeInteger(state.nextReferenceNumber) || state.nextReferenceNumber < 1) throw new InvitationRuleError("invalid-link", "Sequenza dei riferimenti dimostrativi non valida.");
  const invitationIds = new Set(invitations.map(invitation => invitation.id));
  const linked = new Set<string>();
  const references = new Set<string>();
  for (const link of state.links) {
    if (!invitationIds.has(link.invitationId) || linked.has(link.invitationId) || references.has(link.reference) ||
      !isDemoInvitationReference(link.reference) || Number(link.reference.slice(5)) >= state.nextReferenceNumber) {
      throw new InvitationRuleError("invalid-link", "Associazione del collegamento dimostrativo non valida.");
    }
    linked.add(link.invitationId); references.add(link.reference);
  }
  if (requireActiveLinks && invitations.some(invitation => isInvitationActive(invitation) && !linked.has(invitation.id))) {
    throw new InvitationRuleError("invalid-link", "Ogni invito attivo deve avere un collegamento dimostrativo.");
  }
}

export function validateInvitationLinks(invitations: readonly Invitation[], state: InvitationLinkState): void {
  assertLinkState(invitations, state, true);
}

function nextReference(number: number): string {
  if (!Number.isSafeInteger(number) || number < 1 || number >= Number.MAX_SAFE_INTEGER) throw new InvitationRuleError("invalid-link", "Impossibile generare un altro riferimento dimostrativo.");
  return `demo-${number}`;
}

// Pure initialization/reconciliation: existing links survive transfers and inactivity.
export function ensureInvitationLinks(invitations: readonly Invitation[], state: InvitationLinkState = { links: [], nextReferenceNumber: 1 }): InvitationLinkState {
  assertLinkState(invitations, state, false);
  const linked = new Set(state.links.map(link => link.invitationId));
  const added: InvitationLink[] = [];
  let number = state.nextReferenceNumber;
  for (const invitation of invitations) {
    if (isInvitationActive(invitation) && !linked.has(invitation.id)) {
      added.push({ invitationId: invitation.id, reference: nextReference(number++) });
    }
  }
  if (!added.length) return state;
  const result = { links: [...state.links, ...added], nextReferenceNumber: number };
  validateInvitationLinks(invitations, result);
  return result;
}

export function activeInvitationReference(invitations: readonly Invitation[], state: InvitationLinkState, id: string): string | null {
  const invitation = invitations.find(item => item.id === id);
  if (!invitation || !isInvitationActive(invitation)) return null;
  return state.links.find(link => link.invitationId === id)?.reference ?? null;
}

function activeInvitation(invitations: readonly Invitation[], id: string): Invitation {
  const invitation = invitations.find(item => item.id === id);
  if (!invitation) throw new InvitationRuleError("missing-invitation", "L’invito non è più disponibile.");
  if (!isInvitationActive(invitation)) throw new InvitationRuleError("inactive-invitation", "L’invito è inattivo. Il collegamento non può essere condiviso o rigenerato.");
  return invitation;
}

export function regenerateInvitationLink(invitations: readonly Invitation[], state: InvitationLinkState, id: string, confirmed: boolean): InvitationLinkState {
  activeInvitation(invitations, id);
  validateInvitationLinks(invitations, state);
  if (!confirmed) throw new InvitationRuleError("confirmation-required", "Conferma la sostituzione del collegamento dimostrativo.");
  const reference = nextReference(state.nextReferenceNumber);
  return { links: state.links.map(link => link.invitationId === id ? { ...link, reference } : link), nextReferenceNumber: state.nextReferenceNumber + 1 };
}

export function revokeInvitation(invitations: readonly Invitation[], guests: readonly Guest[], id: string, confirmed: boolean): readonly Invitation[] {
  validateInvitations(invitations, guests);
  activeInvitation(invitations, id);
  if (!confirmed) throw new InvitationRuleError("confirmation-required", "Conferma la revoca dell’invito dimostrativo.");
  return invitations.map(invitation => invitation.id === id ? { ...invitation, status: "inactive" } : invitation);
}
