import { useCallback, useMemo, useReducer } from "react";
import type { GuestName } from "../../domain/guests/types";
import type { GroupDraft, OrganizationItem } from "../../domain/groups/types";
import type { GuestEditConfirmations, GuestEditDraft, GuestsController } from "../guests/contracts";
import type { GroupsController, OrganizationDependencies } from "./contracts";
import { findInvitationOverlaps } from "../../domain/invitations/invitations";
import type { InvitationSelection } from "../../domain/invitations/types";
import type { InvitationsController } from "../invitations/contracts";
import { changeInvitationSelection, excludeInvitationGuests, previewInvitation } from "../invitations/selection";
import type { InvitationCreationOptions, InvitationSelectionTarget } from "../invitations/selection";
import { activeInvitationReference } from "../../domain/invitations/links";
import { createOrganizationState, reduceOrganization } from "./state";
import type { RsvpDraft } from "../../domain/rsvp/rsvp";

export function useOrganization(dependencies: OrganizationDependencies): { guests: GuestsController; groups: GroupsController; invitations: InvitationsController } {
  const { createGuestId, createGroupId, createInvitationId, createResponseTimestamp } = dependencies;
  const [state, dispatch] = useReducer(reduceOrganization, dependencies,
    initial => createOrganizationState(initial.createInitialGroups(), initial.createInitialGuests(), initial.createInitialInvitations()));
  const overlaps = useMemo(() => findInvitationOverlaps(state.invitations), [state.invitations]);
  const createInvitation = useCallback((selection: InvitationSelection, title = "", options: InvitationCreationOptions = {}) => {
    const plan = previewInvitation(state.groups, state.guests, state.invitations, selection, options);
    const ids = Array.from({ length: plan.invitationCount }, () => createInvitationId());
    dispatch({ type: "invitation", action: { type: "create", ids, selection, title, ...options } });
  }, [createInvitationId, state.groups, state.guests, state.invitations]);
  const preview = useCallback((selection: InvitationSelection, options: InvitationCreationOptions = {}) => previewInvitation(state.groups, state.guests, state.invitations, selection, options), [state.groups, state.guests, state.invitations]);
  const changeSelection = useCallback((selection: InvitationSelection, target: InvitationSelectionTarget, checked: boolean) =>
    changeInvitationSelection(state.groups, state.guests, selection, target, checked), [state.groups, state.guests]);
  const excludeGuests = useCallback((selection: InvitationSelection, ids: readonly string[]) => excludeInvitationGuests(state.groups, state.guests, selection, ids), [state.groups, state.guests]);
  const referenceFor = useCallback((id: string) => activeInvitationReference(state.invitations, state.linkState, id), [state.invitations, state.linkState]);
  const regenerateLink = useCallback((id: string, confirmed: boolean) => dispatch({ type: "invitation", action: { type: "regenerate-link", id, confirmed } }), []);
  const revokeInvitation = useCallback((id: string, confirmed: boolean) => dispatch({ type: "invitation", action: { type: "revoke", id, confirmed } }), []);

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
  const saveResponse = useCallback((guestId: string, draft: RsvpDraft) => {
    dispatch({ type: "save-response", guestId, draft, recordedAt: createResponseTimestamp() });
  }, [createResponseTimestamp]);
  const resetResponse = useCallback((guestId: string, confirmed: boolean) => dispatch({ type: "reset-response", guestId, confirmed }), []);
  const editGuest = useCallback((guestId: string, draft: GuestEditDraft, confirmations: GuestEditConfirmations) => {
    dispatch({ type: "edit-guest", guestId, draft, confirmations, recordedAt: createResponseTimestamp() });
  }, [createResponseTimestamp]);

  return {
    guests: { guests: state.guests, outcome: state.outcome, deletionBlock: state.guestDeletionBlock, saveGuest, deleteGuest, responseOutcome: state.responseOutcome, saveResponse, resetResponse, editOutcome: state.editOutcome, editGuest },
    invitations: { invitations: state.invitations, outcome: state.invitationOutcome, overlaps, createInvitation, preview, changeSelection, excludeGuests, referenceFor, regenerateLink, revokeInvitation },
    groups: { groups: state.groups, guests: state.guests, order: state.order, outcome: state.groupOutcome, saveGroup, deleteGroup, assignGuests, moveItem, undoMove, canUndoMove: state.lastMove !== null, lastMove: state.lastMove },
  };
}
