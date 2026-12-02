// Presentation descriptors only: positions select containers, never a stored order.
export type DropIntent = "inside" | "beside" | "outside";
export interface DropTarget {
  readonly destination: string | null;
  readonly label: string;
  readonly intent: DropIntent;
  readonly valid: boolean;
  readonly depth: number;
  readonly expandId?: string;
  readonly focusId?: string | null;
}

export function siblingSlots(container: string | null, children: readonly string[]) {
  const prefix = `drop:gap:${container === null ? "root" : `group:${encodeURIComponent(container)}`}`;
  return [...children.map(id => ({ id: `${prefix}:before:${encodeURIComponent(id)}`, before: id })), { id: `${prefix}:end`, before: null }];
}

export function resolveDropTarget<T>(hitPath: readonly string[], registered: ReadonlyMap<string, T>): T | null {
  // An invalid or stale inner zone must never fall through to a valid ancestor.
  return hitPath.length ? registered.get(hitPath[0]) ?? null : null;
}

export function dropInstruction(target: Pick<DropTarget, "intent" | "destination" | "label">): string {
  if (target.intent === "inside") return `Dentro ${target.label}`;
  if (target.destination === null) return "Fuori dai gruppi";
  return target.intent === "outside" ? `Estrai in ${target.label}` : `In ${target.label}, insieme agli altri gruppi`;
}
