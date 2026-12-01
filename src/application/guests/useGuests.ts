import { useCallback, useReducer } from "react";
import type { GuestName } from "../../domain/guests/types";
import type { GuestsController, GuestsDependencies } from "./contracts";
import { createGuestsState, reduceGuests } from "./state";

export function useGuests({ createInitialGuests, createGuestId }: GuestsDependencies): GuestsController {
  const [state, dispatch] = useReducer(reduceGuests, createInitialGuests, initialize => createGuestsState(initialize()));

  const saveGuest = useCallback((input: GuestName, guestId: string | null, duplicateConfirmed: boolean) => {
    dispatch({ type: "save", id: guestId ?? createGuestId(), editing: guestId !== null, input, duplicateConfirmed });
  }, [createGuestId]);

  const deleteGuest = useCallback((id: string, confirmed: boolean) => {
    dispatch({ type: "remove", id, confirmed });
  }, []);

  return { ...state, saveGuest, deleteGuest };
}
