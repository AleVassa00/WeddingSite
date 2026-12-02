export interface Group {
  readonly id: string;
  readonly name: string;
  readonly parentGroupId: string | null;
}

export interface GroupDraft {
  readonly name: string;
  readonly parentGroupId: string | null;
}

export type OrganizationItem = { readonly kind: "group" | "guest"; readonly id: string };

// Each list belongs to one container; groups and people never share positions.
// The index in each ID list is its contiguous, zero-based position.
export interface ContainerOrder {
  readonly containerId: string | null;
  readonly groupIds: readonly string[];
  readonly guestIds: readonly string[];
}
export type OrganizationOrder = readonly ContainerOrder[];

export type GroupErrorCode = "invalid-name" | "duplicate-id" | "missing-group" | "cycle" | "invalid-guest" | "not-empty" | "confirmation-required" | "invalid-position";

export class GroupRuleError extends Error {
  readonly code: GroupErrorCode;
  constructor(code: GroupErrorCode, message: string) {
    super(message);
    this.name = "GroupRuleError";
    this.code = code;
  }
}
