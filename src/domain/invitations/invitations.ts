import type { Guest } from "../guests/types.ts";
import { guestNameMaxLength } from "../guests/guests.ts";
import { indexOrganization } from "../groups/groups.ts";
import { GroupRuleError } from "../groups/types.ts";
import type { Group } from "../groups/types.ts";
import { InvitationRuleError } from "./types.ts";
import type { Invitation, InvitationDraft, InvitationOverlap, InvitationSelection, InvitationTransfer } from "./types.ts";

export const invitationTitleMaxLength = guestNameMaxLength * 2 + 1;

export function isInvitationActive(invitation: Invitation): boolean {
  return invitation.status !== "inactive";
}

export function normalizeInvitationTitle(title: string): string {
  const normalized = title.normalize("NFC").trim().replace(/\s+/gu, " ");
  if (normalized.length > invitationTitleMaxLength || /[\p{Cc}]/u.test(normalized)) {
    throw new InvitationRuleError("invalid-title", `Il titolo può contenere al massimo ${invitationTitleMaxLength} caratteri, senza caratteri di controllo.`);
  }
  return normalized;
}

function availableGuestIds(guests: readonly Guest[]): ReadonlySet<string> {
  const ids = new Set<string>();
  for (const guest of guests) {
    if (!guest.id || ids.has(guest.id)) throw new InvitationRuleError("invalid-guest", "Identificativo dell’invitato duplicato o mancante.");
    ids.add(guest.id);
  }
  return ids;
}

function assertRecipients(recipientIds: readonly string[], available: ReadonlySet<string>, allowEmpty = false): void {
  if (!allowEmpty && !recipientIds.length) throw new InvitationRuleError("empty-recipients", "Seleziona almeno un destinatario.");
  const seen = new Set<string>();
  for (const id of recipientIds) {
    if (!available.has(id)) throw new InvitationRuleError("invalid-guest", "Un destinatario non è più presente nella lista degli invitati.");
    if (seen.has(id)) throw new InvitationRuleError("duplicate-recipient", "Un invito non può contenere due volte lo stesso destinatario.");
    seen.add(id);
  }
}

export function validateInvitations(invitations: readonly Invitation[], guests: readonly Guest[]): void {
  const available = availableGuestIds(guests);
  const ids = new Set<string>();
  for (const invitation of invitations) {
    if (invitation.title !== undefined) normalizeInvitationTitle(invitation.title);
    if (invitation.titleSource === "guest-name" && (invitation.recipientIds.length > 1 || !invitation.title?.trim())) {
      throw new InvitationRuleError("invalid-title", "Il titolo nominativo richiede un invito individuale e un nominativo.");
    }
    if (!invitation.id || ids.has(invitation.id)) throw new InvitationRuleError("duplicate-id", "Identificativo dell’invito duplicato o mancante.");
    ids.add(invitation.id);
    assertRecipients(invitation.recipientIds, available, !isInvitationActive(invitation));
  }
  if (findInvitationOverlaps(invitations).length) throw new InvitationRuleError("active-overlap", "Ogni invitato può appartenere al massimo a un invito attivo.");
}

// An empty draft is valid; creation below requires at least one resolved recipient.
// The existing parent-before-child index makes resolution iterative, O(groups + guests + selection).
export function resolveInvitationRecipients(groups: readonly Group[], guests: readonly Guest[], selection: InvitationSelection): readonly string[] {
  let index;
  try {
    index = indexOrganization(groups, guests);
  } catch (error) {
    if (!(error instanceof GroupRuleError)) throw error;
    throw new InvitationRuleError("invalid-organization", error.message);
  }
  const available = availableGuestIds(guests);
  for (const id of [...selection.guestIds, ...selection.excludedGuestIds]) {
    if (!available.has(id)) throw new InvitationRuleError("invalid-guest", "Una persona selezionata o esclusa non è più presente nella lista.");
  }
  const includedGroups = new Set(selection.groupIds);
  for (const id of includedGroups) {
    if (!index.byId.has(id)) throw new InvitationRuleError("missing-group", "Un gruppo selezionato non esiste più.");
  }
  for (const group of index.order) {
    if (group.parentGroupId !== null && includedGroups.has(group.parentGroupId)) includedGroups.add(group.id);
  }
  const includedGuests = new Set(selection.guestIds);
  const excludedGuests = new Set(selection.excludedGuestIds);
  // Source order is only a deterministic representation of the set, not organizational order.
  return guests.filter(guest => !excludedGuests.has(guest.id) &&
    (includedGuests.has(guest.id) || (guest.groupId !== null && includedGroups.has(guest.groupId))))
    .map(guest => guest.id);
}

export function createInvitation(invitations: readonly Invitation[], groups: readonly Group[], guests: readonly Guest[], id: string, selection: InvitationSelection, title = ""): Invitation {
  const recipientIds = resolveInvitationRecipients(groups, guests, selection);
  return createInvitations(invitations, guests, [{ id, recipientIds, title }]).created[0];
}

// Pure transaction: local candidates are committed only after validating the entire result.
export function createInvitations(invitations: readonly Invitation[], guests: readonly Guest[], drafts: readonly InvitationDraft[], transfers: readonly InvitationTransfer[] = [], transfersConfirmed = false) {
  validateInvitations(invitations, guests);
  if (!drafts.length) throw new InvitationRuleError("invalid-batch", "Nessun invito da creare.");
  const available = availableGuestIds(guests);
  const usedIds = new Set(invitations.map(invitation => invitation.id));
  const created: Invitation[] = [];
  const selectedIds = new Set<string>();
  for (const draft of drafts) {
    if (!draft.id || usedIds.has(draft.id)) throw new InvitationRuleError("duplicate-id", "Identificativo dell’invito non disponibile.");
    usedIds.add(draft.id);
    assertRecipients(draft.recipientIds, available);
    const title = normalizeInvitationTitle(draft.title ?? "");
    for (const id of draft.recipientIds) {
      if (selectedIds.has(id)) throw new InvitationRuleError("active-overlap", "La stessa persona non può ricevere due nuovi inviti attivi.");
      selectedIds.add(id);
    }
    created.push({ id: draft.id, recipientIds: [...draft.recipientIds], status: "active", ...(title ? { title } : {}),
      ...(draft.titleSource ? { titleSource: draft.titleSource } : {}) });
  }
  if (transfers.length && !transfersConfirmed) throw new InvitationRuleError("transfer-confirmation-required", "Conferma esplicitamente i trasferimenti prima di creare gli inviti.");
  const owners = new Map<string, string>();
  for (const invitation of invitations) {
    if (isInvitationActive(invitation)) for (const id of invitation.recipientIds) owners.set(id, invitation.id);
  }
  const requested = new Map<string, string>();
  for (const transfer of transfers) {
    if (requested.has(transfer.guestId) || !selectedIds.has(transfer.guestId) || owners.get(transfer.guestId) !== transfer.fromInvitationId) {
      throw new InvitationRuleError("transfer-changed", "Le associazioni da trasferire sono cambiate. Rivedi la selezione e conferma nuovamente.");
    }
    requested.set(transfer.guestId, transfer.fromInvitationId);
  }
  for (const id of selectedIds) {
    if (owners.has(id) && requested.get(id) !== owners.get(id)) throw new InvitationRuleError("transfer-required", "Alcune persone appartengono già a un invito attivo. Escludile oppure conferma il loro trasferimento.");
  }
  const inactivatedInvitationIds: string[] = [];
  const previous = invitations.map(invitation => {
    if (!isInvitationActive(invitation)) return invitation;
    const recipientIds = invitation.recipientIds.filter(id => requested.get(id) !== invitation.id);
    if (recipientIds.length === invitation.recipientIds.length) return invitation;
    if (!recipientIds.length) inactivatedInvitationIds.push(invitation.id);
    return { ...invitation, recipientIds, status: recipientIds.length ? "active" as const : "inactive" as const };
  });
  const result = [...previous, ...created];
  validateInvitations(result, guests);
  return { invitations: result, created, transferredGuestIds: [...requested.keys()], inactivatedInvitationIds };
}

export function invitationKind(invitation: Pick<Invitation, "recipientIds" | "status">): "individual" | "collective" | null {
  if (!invitation.recipientIds.length) {
    if (invitation.status === "inactive") return null;
    throw new InvitationRuleError("empty-recipients", "Un invito attivo deve contenere almeno un destinatario.");
  }
  return invitation.recipientIds.length === 1 ? "individual" : "collective";
}

export function guestInvitationIds(invitations: readonly Invitation[], guestId: string): readonly string[] {
  return invitations.filter(invitation => invitation.recipientIds.includes(guestId)).map(invitation => invitation.id);
}

// Reports active associations; historical inactive invitations never claim recipients.
export function findInvitationOverlaps(invitations: readonly Invitation[]): readonly InvitationOverlap[] {
  const byGuest = new Map<string, Set<string>>();
  for (const invitation of invitations) {
    if (!isInvitationActive(invitation)) continue;
    for (const guestId of invitation.recipientIds) {
      const ids = byGuest.get(guestId) ?? new Set<string>();
      ids.add(invitation.id);
      byGuest.set(guestId, ids);
    }
  }
  return [...byGuest].filter(([, ids]) => ids.size > 1)
    .map(([guestId, ids]) => ({ guestId, invitationIds: [...ids] }));
}
