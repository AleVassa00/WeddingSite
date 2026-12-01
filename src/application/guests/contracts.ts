import type { Guest, GuestMutation, GuestName } from "../../domain/guests/types.ts";

export interface GuestsState {
  readonly guests: readonly Guest[];
  readonly outcome: GuestMutation | null;
}

export interface GuestsController extends GuestsState {
  readonly saveGuest: (input: GuestName, guestId: string | null, duplicateConfirmed: boolean) => void;
  readonly deleteGuest: (id: string, confirmed: boolean) => void;
}

export interface GuestsDependencies {
  readonly createInitialGuests: () => readonly Guest[];
  readonly createGuestId: () => string;
}
