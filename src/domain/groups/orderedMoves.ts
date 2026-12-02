import type { Guest } from "../guests/types.ts";
import { indexOrganization, itemContainer, moveOrganizationItem } from "./groups.ts";
import { normalizeOrganizationOrder } from "./ordering.ts";
import { GroupRuleError } from "./types.ts";
import type { Group, OrganizationItem, OrganizationOrder } from "./types.ts";

export function moveOrderedItem(groups: readonly Group[], guests: readonly Guest[], order: OrganizationOrder,
  item: OrganizationItem, destination: string | null, beforeId?: string | null) {
  const from = itemContainer(indexOrganization(groups, guests), guests, item);
  const key = item.kind === "group" ? "groupIds" : "guestIds";
  const targetIds = order.find(list => list.containerId === destination)?.[key] ?? [];
  if (beforeId !== undefined && beforeId !== null && !targetIds.includes(beforeId)) {
    throw new GroupRuleError("invalid-position", "La posizione scelta non è più disponibile.");
  }
  // Alphabetical lists have no manual positions in the interface or domain.
  if (item.kind === "guest" && destination === null && beforeId !== undefined) {
    throw new GroupRuleError("invalid-position", "Gli invitati senza gruppo sono ordinati alfabeticamente.");
  }
  const moved = moveOrganizationItem(groups, guests, item, destination);
  if (from === destination && (beforeId === undefined || beforeId === item.id)) return { ...moved, order };
  const reconciled = normalizeOrganizationOrder(moved.groups, moved.guests, order);
  const next = reconciled.map(list => {
    if (list.containerId !== destination) return list;
    const ids = list[key].filter(id => id !== item.id);
    const position = beforeId == null ? ids.length : ids.indexOf(beforeId);
    return { ...list, [key]: [...ids.slice(0, position), item.id, ...ids.slice(position)] };
  });
  const same = (a: readonly string[], b: readonly string[] = []) => a.length === b.length && a.every((id, i) => id === b[i]);
  const unchanged = from === destination && next.every((list, i) =>
    same(list.groupIds, order[i]?.groupIds) && same(list.guestIds, order[i]?.guestIds));
  return { ...moved, order: unchanged ? order : next };
}
