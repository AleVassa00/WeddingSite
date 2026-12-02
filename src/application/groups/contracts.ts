import type { Guest } from "../../domain/guests/types.ts";
import type { Group, GroupDraft, GroupErrorCode, OrganizationItem } from "../../domain/groups/types.ts";
import type { GuestsDependencies, GuestsState } from "../guests/contracts.ts";

export type GroupOutcome =
  | { readonly kind: "saved" | "removed" | "assigned" | "moved" | "undone"; readonly message: string }
  | { readonly kind: "error"; readonly code: GroupErrorCode; readonly message: string };

export interface OrganizationState extends GuestsState {
  readonly groups: readonly Group[];
  readonly groupOutcome: GroupOutcome | null;
  readonly lastMove: { readonly item: OrganizationItem; readonly from: string | null; readonly to: string | null } | null;
}

export interface GroupsController {
  readonly groups: readonly Group[];
  readonly guests: readonly Guest[];
  readonly outcome: GroupOutcome | null;
  readonly saveGroup: (input: GroupDraft, id: string | null) => void;
  readonly deleteGroup: (id: string, confirmed: boolean) => void;
  readonly assignGuests: (ids: readonly string[], groupId: string | null) => void;
  readonly moveItem: (item: OrganizationItem, destination: string | null) => void;
  readonly undoMove: () => void;
  readonly canUndoMove: boolean;
}

export interface OrganizationDependencies extends GuestsDependencies {
  readonly createInitialGroups: () => readonly Group[];
  readonly createGroupId: () => string;
}
