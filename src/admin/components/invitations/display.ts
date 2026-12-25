import type { Invitation } from "../../../domain/invitations/types";
import type { Guest } from "../../../domain/guests/types";
import type { Group } from "../../../domain/groups/types";
import { searchKey } from "../../../domain/guests/guests";

export function invitationDisplayTitles(invitations: readonly Invitation[]): ReadonlyMap<string, string> {
  const bases = invitations.map((invitation, position) => invitation.title || `Invito ${position + 1}`);
  const counts = new Map<string, number>();
  for (const title of bases) counts.set(title, (counts.get(title) ?? 0) + 1);
  return new Map(invitations.map((invitation, position) => [invitation.id,
    counts.get(bases[position])! > 1 ? `${bases[position]} · invito ${position + 1}` : bases[position]]));
}

export { searchKey as invitationSearchKey };

// Use the full catalogue, so filtering, paging and exclusions never renumber homonyms.
export function recipientLabels(guests: readonly Guest[], groups: readonly Group[]): ReadonlyMap<string, string> {
  const groupNames = new Map(groups.map(group => [group.id, group.name]));
  const names = guests.map(guest => `${guest.firstName} ${guest.lastName}`);
  const counts = new Map<string, number>();
  const keys = names.map(searchKey);
  for (const key of keys) counts.set(key, (counts.get(key) ?? 0) + 1);
  const seen = new Map<string, number>();
  return new Map(guests.map((guest, index) => {
    const key = keys[index];
    if (counts.get(key) === 1) return [guest.id, names[index]];
    const number = (seen.get(key) ?? 0) + 1;
    seen.set(key, number);
    const group = guest.groupId === null ? "Senza gruppo" : groupNames.get(guest.groupId);
    return [guest.id, `${names[index]} · ${group} · omonimo ${number}`];
  }));
}
