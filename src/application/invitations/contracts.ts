import type { Invitation, InvitationErrorCode, InvitationOverlap, InvitationSelection } from "../../domain/invitations/types.ts";
import type { InvitationCreationOptions, InvitationPreview, InvitationSelectionTarget } from "./selection.ts";

export type InvitationOutcome =
  | { readonly kind: "created"; readonly invitationIds: readonly string[]; readonly transferredGuestIds: readonly string[]; readonly inactivatedInvitationIds: readonly string[]; readonly message: string }
  | { readonly kind: "error"; readonly code: InvitationErrorCode; readonly message: string };

export interface InvitationsState {
  readonly invitations: readonly Invitation[];
  readonly invitationOutcome: InvitationOutcome | null;
}

export interface InvitationsController {
  readonly invitations: readonly Invitation[];
  readonly outcome: InvitationOutcome | null;
  readonly overlaps: readonly InvitationOverlap[];
  readonly createInvitation: (selection: InvitationSelection, title?: string, options?: InvitationCreationOptions) => void;
  readonly preview: (selection: InvitationSelection, options?: InvitationCreationOptions) => InvitationPreview;
  readonly changeSelection: (selection: InvitationSelection, target: InvitationSelectionTarget, checked: boolean) => InvitationSelection;
  readonly excludeGuests: (selection: InvitationSelection, ids: readonly string[]) => InvitationSelection;
}

export interface InvitationsDependencies {
  readonly createInitialInvitations: () => readonly Invitation[];
  readonly createInvitationId: () => string;
}
