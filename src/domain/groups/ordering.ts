import type { Guest } from "../guests/types.ts";
import type { Group, OrganizationOrder } from "./types.ts";

export function orderItems<T extends { readonly id: string }>(items: readonly T[], ids: readonly string[] = []): T[] {
  const remaining = new Map(items.map(item => [item.id, item]));
  const result: T[] = [];
  for (const id of ids) {
    const item = remaining.get(id);
    if (item) { result.push(item); remaining.delete(id); }
  }
  return [...result, ...remaining.values()];
}

// Reconcile after create/delete/assignment: retain relative order, prune departed
// IDs and append newcomers. No entity is copied and no membership is inferred.
export function normalizeOrganizationOrder(groups: readonly Group[], guests: readonly Guest[], previous: OrganizationOrder = []): OrganizationOrder {
  const old = new Map(previous.map(list => [list.containerId, list]));
  const grouped = new Map<string | null, Group[]>();
  const people = new Map<string | null, Guest[]>();
  for (const group of groups) {
    const list = grouped.get(group.parentGroupId) ?? [];
    list.push(group); grouped.set(group.parentGroupId, list);
  }
  for (const guest of guests) {
    const list = people.get(guest.groupId) ?? [];
    list.push(guest); people.set(guest.groupId, list);
  }
  return [null, ...groups.map(group => group.id)].map(containerId => ({
    containerId,
    groupIds: orderItems(grouped.get(containerId) ?? [], old.get(containerId)?.groupIds).map(item => item.id),
    guestIds: orderItems(people.get(containerId) ?? [], old.get(containerId)?.guestIds).map(item => item.id),
  }));
}
