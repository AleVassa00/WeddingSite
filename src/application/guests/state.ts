import { addGuest, removeGuest, updateGuest } from "../../domain/guests/guests.ts";
import type { Guest, GuestMutation, GuestName } from "../../domain/guests/types.ts";
import type { GuestsState } from "./contracts.ts";

export type GuestsAction =
  | { readonly type: "save"; readonly id: string; readonly editing: boolean; readonly input: GuestName; readonly duplicateConfirmed: boolean }
  | { readonly type: "remove"; readonly id: string; readonly confirmed: boolean };

export function createGuestsState(initialGuests: readonly Guest[]): GuestsState {
  return { guests: initialGuests, outcome: null };
}

export function reduceGuests(state: GuestsState, action: GuestsAction): GuestsState {
  let outcome: GuestMutation;
  if (action.type === "remove") {
    outcome = removeGuest(state.guests, action.id, action.confirmed);
  } else if (action.editing) {
    outcome = updateGuest(state.guests, action.id, action.input, action.duplicateConfirmed);
  } else {
    outcome = addGuest(state.guests, action.input, action.id, action.duplicateConfirmed);
  }
  const guests = outcome.kind === "saved" || outcome.kind === "removed" ? outcome.guests : state.guests;
  return { guests, outcome };
}
