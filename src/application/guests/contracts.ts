import type { Guest, GuestMutation, GuestName } from "../../domain/guests/types.ts";

export interface GuestsState {
  readonly guests: readonly Guest[];
  readonly outcome: GuestMutation | null;
}

export interface GuestsController extends GuestsState {
  readonly deletionBlock: GuestDeletionBlock | null;
  readonly saveGuest: (input: GuestName, guestId: string | null, duplicateConfirmed: boolean) => void;
  readonly deleteGuest: (id: string, confirmed: boolean) => void;
}

// Temporary application guard, pending an approved guest deletion policy.
export interface GuestDeletionBlock {
  readonly code: "invitation-deletion-policy-pending";
  readonly guestId: string;
  readonly invitationIds: readonly string[];
  readonly message: string;
}

export interface GuestsDependencies {
  readonly createInitialGuests: () => readonly Guest[];
  readonly createGuestId: () => string;
}
