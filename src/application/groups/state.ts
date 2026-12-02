import type { Guest } from "../../domain/guests/types.ts";
import { assignGuests, indexOrganization, moveOrganizationItem, removeGroup, saveGroup } from "../../domain/groups/groups.ts";
import { GroupRuleError } from "../../domain/groups/types.ts";
import type { Group, GroupDraft, OrganizationItem } from "../../domain/groups/types.ts";
import { createGuestsState, reduceGuests } from "../guests/state.ts";
import type { GuestsAction } from "../guests/state.ts";
import type { OrganizationState } from "./contracts.ts";

export type OrganizationAction =
  | { readonly type: "guest"; readonly action: GuestsAction }
  | { readonly type: "save-group"; readonly id: string; readonly input: GroupDraft; readonly editing: boolean }
  | { readonly type: "remove-group"; readonly id: string; readonly confirmed: boolean }
  | { readonly type: "assign-guests"; readonly ids: readonly string[]; readonly groupId: string | null }
  | { readonly type: "move-item"; readonly item: OrganizationItem; readonly destination: string | null }
  | { readonly type: "undo-move" };

export function createOrganizationState(groups: readonly Group[], guests: readonly Guest[]): OrganizationState {
  indexOrganization(groups, guests);
  return { ...createGuestsState(guests), groups, groupOutcome: null, lastMove: null };
}

export function reduceOrganization(state: OrganizationState, action: OrganizationAction): OrganizationState {
  if (action.type === "guest") {
    const next = reduceGuests(state, action.action);
    return { ...state, ...next, lastMove: next.guests === state.guests ? state.lastMove : null };
  }
  try {
    if (action.type === "move-item") {
      const { groups, guests, from } = moveOrganizationItem(state.groups, state.guests, action.item, action.destination);
      if (groups === state.groups && guests === state.guests) return state;
      return { ...state, groups, guests, lastMove: { item: action.item, from, to: action.destination },
        groupOutcome: { kind: "moved", message: "Spostamento completato." } };
    }
    if (action.type === "undo-move") {
      if (!state.lastMove) return state;
      const { groups, guests } = moveOrganizationItem(state.groups, state.guests, state.lastMove.item, state.lastMove.from);
      return { ...state, groups, guests, lastMove: null, groupOutcome: { kind: "undone", message: "Ultimo spostamento annullato." } };
    }
    if (action.type === "save-group") {
      const groups = saveGroup(state.groups, action.id, action.input, action.editing);
      return { ...state, groups, lastMove: null, groupOutcome: { kind: "saved", message: "Gruppo salvato." } };
    }
    if (action.type === "remove-group") {
      const groups = removeGroup(state.groups, state.guests, action.id, action.confirmed);
      return { ...state, groups, lastMove: null, groupOutcome: { kind: "removed", message: "Gruppo vuoto eliminato. Nessun invitato eliminato." } };
    }
    const guests = assignGuests(state.groups, state.guests, action.ids, action.groupId);
    return { ...state, guests, lastMove: null, groupOutcome: { kind: "assigned", message: "Appartenenza aggiornata. Identità e stato RSVP conservati." } };
  } catch (error) {
    if (!(error instanceof GroupRuleError)) throw error;
    return { ...state, groupOutcome: { kind: "error", code: error.code, message: error.message } };
  }
}
