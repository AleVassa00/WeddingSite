// Composition only: this record grants no RSVP access and contains no RSVP state.
export interface Invitation {
  readonly id: string;
  readonly recipientIds: readonly string[];
  readonly title?: string;
  // Only names generated for individual invitations follow guest edits.
  readonly titleSource?: "guest-name";
  // Missing only on legacy in-memory fixtures; interpreted as active.
  readonly status?: "active" | "inactive";
}

// Transient input. Group references and exclusions are never stored in an invitation.
export interface InvitationSelection {
  readonly guestIds: readonly string[];
  readonly groupIds: readonly string[];
  readonly excludedGuestIds: readonly string[];
}

export interface InvitationOverlap {
  readonly guestId: string;
  readonly invitationIds: readonly string[];
}

export type InvitationCreationMode = "individuals" | "collective";

export interface InvitationTransfer {
  readonly guestId: string;
  readonly fromInvitationId: string;
}

export interface InvitationDraft {
  readonly id: string;
  readonly recipientIds: readonly string[];
  readonly title?: string;
  readonly titleSource?: "guest-name";
}

export interface InvitationLink {
  readonly invitationId: string;
  readonly reference: string;
}

// In-memory demo sequence, deliberately not an access token generator.
export interface InvitationLinkState {
  readonly links: readonly InvitationLink[];
  readonly nextReferenceNumber: number;
}

export type InvitationErrorCode = "duplicate-id" | "empty-recipients" | "invalid-guest" | "duplicate-recipient" | "missing-group" | "invalid-organization" | "invalid-title" | "active-overlap" | "invalid-batch" | "transfer-required" | "transfer-confirmation-required" | "transfer-changed" | "invalid-link" | "missing-invitation" | "inactive-invitation" | "confirmation-required";

export class InvitationRuleError extends Error {
  readonly code: InvitationErrorCode;
  constructor(code: InvitationErrorCode, message: string) {
    super(message);
    this.name = "InvitationRuleError";
    this.code = code;
  }
}
