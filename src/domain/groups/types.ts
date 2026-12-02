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

export type GroupErrorCode = "invalid-name" | "duplicate-id" | "missing-group" | "cycle" | "invalid-guest" | "not-empty" | "confirmation-required";

export class GroupRuleError extends Error {
  readonly code: GroupErrorCode;
  constructor(code: GroupErrorCode, message: string) {
    super(message);
    this.name = "GroupRuleError";
    this.code = code;
  }
}
