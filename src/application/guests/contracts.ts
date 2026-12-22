import type { AttendanceStatus, Guest, GuestErrors, GuestMutation, GuestName } from "../../domain/guests/types.ts";
import type { AdminResponseResult } from "../../domain/rsvp/administrative.ts";
import type { RsvpDraft, RsvpErrors } from "../../domain/rsvp/rsvp.ts";

export interface GuestEditDraft extends GuestName {
  readonly status: AttendanceStatus;
  readonly age: string;
  readonly dietary: string;
}
export interface GuestEditConfirmations {
  readonly duplicateConfirmed: boolean;
  readonly responseRemovalConfirmed: boolean;
}
export type GuestEditOutcome =
  | { readonly kind: "saved"; readonly guest: Guest }
  | { readonly kind: "invalid-name"; readonly errors: GuestErrors }
  | { readonly kind: "invalid-response"; readonly errors: RsvpErrors }
  | { readonly kind: "duplicate"; readonly matches: readonly Guest[] }
  | { readonly kind: "confirmation-required" | "error"; readonly message: string };

export type ResponseOutcome = Exclude<AdminResponseResult, { readonly guests: readonly Guest[] }> | { readonly kind: "saved" | "reset"; readonly guestId: string };

export interface GuestsState {
  readonly guests: readonly Guest[];
  readonly outcome: GuestMutation | null;
}

export interface GuestsController extends GuestsState {
  readonly editOutcome: GuestEditOutcome | null;
  readonly editGuest: (guestId: string, draft: GuestEditDraft, confirmations: GuestEditConfirmations) => void;
  readonly responseOutcome: ResponseOutcome | null;
  readonly saveResponse: (guestId: string, draft: RsvpDraft) => void;
  readonly resetResponse: (guestId: string, confirmed: boolean) => void;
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
