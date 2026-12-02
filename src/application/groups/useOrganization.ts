import { useCallback, useReducer } from "react";
import type { GuestName } from "../../domain/guests/types";
import type { GroupDraft, OrganizationItem } from "../../domain/groups/types";
import type { GuestsController } from "../guests/contracts";
import type { GroupsController, OrganizationDependencies } from "./contracts";
import { createOrganizationState, reduceOrganization } from "./state";

export function useOrganization(dependencies: OrganizationDependencies): { guests: GuestsController; groups: GroupsController } {
  const { createGuestId, createGroupId } = dependencies;
  const [state, dispatch] = useReducer(reduceOrganization, dependencies,
    initial => createOrganizationState(initial.createInitialGroups(), initial.createInitialGuests()));

  const saveGuest = useCallback((input: GuestName, id: string | null, duplicateConfirmed: boolean) => {
    dispatch({ type: "guest", action: { type: "save", input, id: id ?? createGuestId(), editing: id !== null, duplicateConfirmed } });
  }, [createGuestId]);
  const deleteGuest = useCallback((id: string, confirmed: boolean) => {
    dispatch({ type: "guest", action: { type: "remove", id, confirmed } });
  }, []);
  const saveGroup = useCallback((input: GroupDraft, id: string | null) => {
    dispatch({ type: "save-group", input, id: id ?? createGroupId(), editing: id !== null });
  }, [createGroupId]);
  const deleteGroup = useCallback((id: string, confirmed: boolean) => {
    dispatch({ type: "remove-group", id, confirmed });
  }, []);
  const assignGuests = useCallback((ids: readonly string[], groupId: string | null) => {
    dispatch({ type: "assign-guests", ids, groupId });
  }, []);
  const moveItem = useCallback((item: OrganizationItem, destination: string | null, beforeId?: string | null) => {
    dispatch({ type: "move-item", item, destination, beforeId });
  }, []);
  const undoMove = useCallback(() => dispatch({ type: "undo-move" }), []);

  return {
    guests: { guests: state.guests, outcome: state.outcome, saveGuest, deleteGuest },
    groups: { groups: state.groups, guests: state.guests, order: state.order, outcome: state.groupOutcome, saveGroup, deleteGroup, assignGuests, moveItem, undoMove, canUndoMove: state.lastMove !== null, lastMove: state.lastMove },
  };
}
