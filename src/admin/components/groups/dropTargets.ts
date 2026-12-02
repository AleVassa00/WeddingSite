// Presentation intent: a manual position is an anchor in its own typed list.
export type DropIntent = "inside" | "beside" | "outside";
export interface DropTarget {
  readonly destination: string | null;
  readonly label: string;
  readonly intent: DropIntent;
  readonly valid: boolean;
  readonly depth: number;
  readonly expandId?: string;
  readonly focusId?: string | null;
  readonly beforeId?: string | null;
  readonly itemKind?: "group" | "guest";
  readonly targetId?: string;
}

export function dropSlotId(container: string | null, before: string | null, kind: "group" | "guest" = "group") {
  const prefix = kind === "group" ? `drop:gap:${container === null ? "root" : `group:${encodeURIComponent(container)}`}` : `drop:guest-gap:${encodeURIComponent(container ?? "")}`;
  return before === null ? `${prefix}:end` : `${prefix}:before:${encodeURIComponent(before)}`;
}

export function siblingSlots(container: string | null, children: readonly string[]) {
  return [...children.map(id => ({ id: dropSlotId(container, id), before: id })), { id: dropSlotId(container, null), before: null }];
}

export function resolveDropTarget<T>(hitPath: readonly string[], registered: ReadonlyMap<string, T>): T | null {
  // An invalid or stale inner zone must never fall through to a valid ancestor.
  return hitPath.length ? registered.get(hitPath[0]) ?? null : null;
}

export function dropInstruction(target: Pick<DropTarget, "intent" | "destination" | "label" | "itemKind">): string {
  if (target.intent === "inside") return `Sposta in ${target.label}`;
  if (target.intent === "beside" && target.itemKind === "guest") return `Posiziona tra gli invitati di ${target.label}`;
  if (target.intent === "beside" && target.itemKind === "group") return target.destination === null ? "Posiziona tra i gruppi principali" : `Posiziona tra i gruppi di ${target.label}`;
  if (target.destination === null) return "Sposta fuori dal gruppo · livello principale";
  return target.intent === "outside" ? `Sposta fuori dal gruppo, in ${target.label}` : `Sposta tra i gruppi di ${target.label}`;
}
