import type { Guest } from "../../domain/guests/types.ts";
import type { Group, GroupDraft, GroupErrorCode, OrganizationItem, OrganizationOrder } from "../../domain/groups/types.ts";
import type { GuestDeletionBlock, GuestEditOutcome, GuestsDependencies, GuestsState, ResponseOutcome } from "../guests/contracts.ts";
import type { InvitationsDependencies, InvitationsState } from "../invitations/contracts.ts";

export type GroupOutcome =
  | { readonly kind: "saved" | "removed" | "assigned" | "moved" | "undone"; readonly message: string }
  | { readonly kind: "error"; readonly code: GroupErrorCode; readonly message: string };

export interface OrganizationState extends GuestsState, InvitationsState {
  readonly editOutcome: GuestEditOutcome | null;
  readonly responseOutcome: ResponseOutcome | null;
  readonly guestDeletionBlock: GuestDeletionBlock | null;
  readonly groups: readonly Group[];
  readonly groupOutcome: GroupOutcome | null;
  readonly order: OrganizationOrder;
  readonly lastMove: { readonly item: OrganizationItem; readonly from: string | null; readonly to: string | null; readonly order: OrganizationOrder } | null;
}

export interface GroupsController {
  readonly groups: readonly Group[];
  readonly guests: readonly Guest[];
  readonly order: OrganizationOrder;
  readonly outcome: GroupOutcome | null;
  readonly saveGroup: (input: GroupDraft, id: string | null) => void;
  readonly deleteGroup: (id: string, confirmed: boolean) => void;
  readonly assignGuests: (ids: readonly string[], groupId: string | null) => void;
  readonly moveItem: (item: OrganizationItem, destination: string | null, beforeId?: string | null) => void;
  readonly undoMove: () => void;
  readonly canUndoMove: boolean;
  readonly lastMove: OrganizationState["lastMove"];
}

export interface OrganizationDependencies extends GuestsDependencies, InvitationsDependencies {
  readonly createResponseTimestamp: () => string;
  readonly createInitialGroups: () => readonly Group[];
  readonly createGroupId: () => string;
}
