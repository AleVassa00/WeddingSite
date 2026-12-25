import type { Guest } from "../guests/types.ts";
import { GroupRuleError } from "./types.ts";
import type { Group, GroupDraft, OrganizationItem, OrganizationOrder } from "./types.ts";
import { orderItems } from "./ordering.ts";

export const groupNameMaxLength = 120;

export function normalizeGroupName(name: string): string {
  return name.normalize("NFC").trim().replace(/\s+/gu, " ");
}

// Derived adjacency index. Both validation and traversal are iterative, O(groups + guests).
export function indexOrganization(groups: readonly Group[], guests: readonly Guest[] = [], ordering: OrganizationOrder = []) {
  const byId = new Map<string, Group>();
  const children = new Map<string | null, Group[]>();
  for (const group of groups) {
    if (!group.id || byId.has(group.id)) throw new GroupRuleError("duplicate-id", "Identificativo del gruppo non disponibile.");
    byId.set(group.id, group);
    const siblings = children.get(group.parentGroupId) ?? [];
    siblings.push(group);
    children.set(group.parentGroupId, siblings);
  }
  for (const group of groups) {
    if (group.parentGroupId !== null && !byId.has(group.parentGroupId)) {
      throw new GroupRuleError("missing-group", "Il gruppo padre non esiste più.");
    }
  }
  const orderedLists = new Map(ordering.map(list => [list.containerId, list]));
  for (const [container, list] of children) children.set(container, orderItems(list, orderedLists.get(container)?.groupIds));
  const order = [...(children.get(null) ?? [])];
  for (let cursor = 0; cursor < order.length; cursor++) {
    for (const child of children.get(order[cursor].id) ?? []) order.push(child);
  }
  if (order.length !== groups.length) throw new GroupRuleError("cycle", "Un gruppo non può contenere sé stesso o un proprio gruppo superiore.");
  const direct = new Map<string | null, Guest[]>();
  const guestIds = new Set<string>();
  for (const guest of guests) {
    if (!guest.id || guestIds.has(guest.id)) throw new GroupRuleError("duplicate-id", "Identificativo dell’invitato duplicato o mancante.");
    guestIds.add(guest.id);
    if (guest.groupId !== null && !byId.has(guest.groupId)) throw new GroupRuleError("missing-group", "Il gruppo di appartenenza dell’invitato non esiste.");
    const members = direct.get(guest.groupId) ?? [];
    members.push(guest);
    direct.set(guest.groupId, members);
  }
  for (const [container, list] of direct) direct.set(container, orderItems(list, orderedLists.get(container)?.guestIds));
  const totals = new Map(groups.map(group => [group.id, direct.get(group.id)?.length ?? 0]));
  for (let cursor = order.length - 1; cursor >= 0; cursor--) {
    const group = order[cursor];
    if (group.parentGroupId !== null) totals.set(group.parentGroupId, totals.get(group.parentGroupId)! + totals.get(group.id)!);
  }
  return { byId, children, direct, totals, order,
    totalGroups: groups.length, rootGroups: children.get(null)?.length ?? 0,
    ungroupedGuests: direct.get(null)?.length ?? 0,
    groupedGuests: guests.length - (direct.get(null)?.length ?? 0) };
}

export type OrganizationIndex = ReturnType<typeof indexOrganization>;

export function descendantIds(index: OrganizationIndex, id: string): ReadonlySet<string> {
  if (!index.byId.has(id)) throw new GroupRuleError("missing-group", "Il gruppo non esiste più.");
  const ids = new Set<string>();
  const queue = [id];
  for (let cursor = 0; cursor < queue.length; cursor++) {
    for (const child of index.children.get(queue[cursor]) ?? []) {
      ids.add(child.id);
      queue.push(child.id);
    }
  }
  return ids;
}

export function groupPath(index: OrganizationIndex, id: string | null): readonly Group[] {
  const path: Group[] = [];
  for (let current = id; current !== null;) {
    const group = index.byId.get(current);
    if (!group) throw new GroupRuleError("missing-group", "Il gruppo non esiste più.");
    path.push(group);
    current = group.parentGroupId;
  }
  return path.reverse();
}

export function groupDestinations(index: OrganizationIndex, movingId: string | null): readonly Group[] {
  const excluded = movingId === null ? new Set<string>() : new Set([movingId, ...descendantIds(index, movingId)]);
  return index.order.filter(group => !excluded.has(group.id));
}

export function visibleGroupRows(index: OrganizationIndex, parentId: string | null, expanded: ReadonlySet<string>) {
  const rows: { group: Group; depth: number }[] = [];
  const stack = (index.children.get(parentId) ?? []).map(group => ({ group, depth: 0 })).reverse();
  while (stack.length) {
    const row = stack.pop()!;
    rows.push(row);
    if (expanded.has(row.group.id)) {
      const children = index.children.get(row.group.id) ?? [];
      for (let cursor = children.length - 1; cursor >= 0; cursor--) stack.push({ group: children[cursor], depth: row.depth + 1 });
    }
  }
  return rows;
}

export function saveGroup(groups: readonly Group[], id: string, input: GroupDraft, editing: boolean): readonly Group[] {
  const index = indexOrganization(groups);
  const name = normalizeGroupName(input.name);
  if (!name || name.length > groupNameMaxLength || /[\p{Cc}]/u.test(name)) {
    throw new GroupRuleError("invalid-name", `Inserisci un nome del gruppo da 1 a ${groupNameMaxLength} caratteri, senza caratteri di controllo.`);
  }
  if (editing && !index.byId.has(id)) throw new GroupRuleError("missing-group", "Il gruppo non esiste più.");
  if (!editing && (!id || index.byId.has(id))) throw new GroupRuleError("duplicate-id", "Identificativo del gruppo non disponibile.");
  assertGroupDestination(index, id, input.parentGroupId);
  const current = index.byId.get(id);
  if (current?.name === name && current.parentGroupId === input.parentGroupId) return groups;
  const group: Group = { id, name, parentGroupId: input.parentGroupId };
  return editing ? groups.map(item => item.id === id ? group : item) : [...groups, group];
}

function assertGroupDestination(index: OrganizationIndex, id: string, destination: string | null): void {
  if (destination !== null && !index.byId.has(destination)) throw new GroupRuleError("missing-group", "Il gruppo di destinazione non esiste più.");
  for (let parent = destination; parent !== null; parent = index.byId.get(parent)!.parentGroupId) {
    if (parent === id) throw new GroupRuleError("cycle", "Scegli una destinazione esterna al gruppo e ai suoi discendenti.");
  }
}

export function removeGroup(groups: readonly Group[], guests: readonly Guest[], id: string, confirmed: boolean): readonly Group[] {
  const index = indexOrganization(groups, guests);
  if (!index.byId.has(id)) throw new GroupRuleError("missing-group", "Il gruppo non esiste più.");
  if ((index.direct.get(id)?.length ?? 0) > 0 || (index.children.get(id)?.length ?? 0) > 0) {
    throw new GroupRuleError("not-empty", "Sposta prima tutti gli invitati diretti e i sottogruppi. L’eliminazione non trasferisce né cancella i contenuti.");
  }
  if (!confirmed) throw new GroupRuleError("confirmation-required", "Conferma esplicitamente l’eliminazione del gruppo vuoto.");
  return groups.filter(group => group.id !== id);
}

export function assignGuests(groups: readonly Group[], guests: readonly Guest[], ids: readonly string[], groupId: string | null): readonly Guest[] {
  const index = indexOrganization(groups, guests);
  if (groupId !== null && !index.byId.has(groupId)) throw new GroupRuleError("missing-group", "La destinazione non esiste più.");
  const selected = new Set(ids);
  const available = new Set(guests.map(guest => guest.id));
  if (selected.size === 0 || ids.some(id => !available.has(id))) throw new GroupRuleError("invalid-guest", "Seleziona almeno un invitato presente nella lista.");
  let changed = false;
  const next = guests.map(guest => {
    if (!selected.has(guest.id) || guest.groupId === groupId) return guest;
    changed = true;
    return { ...guest, groupId };
  });
  return changed ? next : guests;
}

export function itemContainer(index: OrganizationIndex, guests: readonly Guest[], item: OrganizationItem): string | null {
  if (item.kind === "group") {
    const group = index.byId.get(item.id);
    if (!group) throw new GroupRuleError("missing-group", "Il gruppo non è più disponibile.");
    return group.parentGroupId;
  }
  const guest = guests.find(person => person.id === item.id);
  if (!guest) throw new GroupRuleError("invalid-guest", "L’invitato non è più disponibile.");
  return guest.groupId;
}

export function moveTargetIds(index: OrganizationIndex, guests: readonly Guest[], item: OrganizationItem): ReadonlySet<string | null> {
  const current = itemContainer(index, guests, item);
  const targets = new Set<string | null>([null, ...groupDestinations(index, item.kind === "group" ? item.id : null).map(group => group.id)]);
  targets.delete(current);
  return targets;
}

export function moveOrganizationItem(groups: readonly Group[], guests: readonly Guest[], item: OrganizationItem, destination: string | null) {
  const index = indexOrganization(groups, guests);
  const from = itemContainer(index, guests, item);
  if (from === destination) return { groups, guests, from };
  if (item.kind === "guest") return { groups, guests: assignGuests(groups, guests, [item.id], destination), from };
  assertGroupDestination(index, item.id, destination);
  return { groups: groups.map(group => group.id === item.id ? { ...group, parentGroupId: destination } : group), guests, from };
}
