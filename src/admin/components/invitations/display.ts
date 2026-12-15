import type { Invitation } from "../../../domain/invitations/types";

export function invitationDisplayTitles(invitations: readonly Invitation[]): ReadonlyMap<string, string> {
  const bases = invitations.map((invitation, position) => invitation.title || `Invito ${position + 1}`);
  const counts = new Map<string, number>();
  for (const title of bases) counts.set(title, (counts.get(title) ?? 0) + 1);
  return new Map(invitations.map((invitation, position) => [invitation.id,
    counts.get(bases[position])! > 1 ? `${bases[position]} · invito ${position + 1}` : bases[position]]));
}

export function invitationSearchKey(value: string): string {
  return value.normalize("NFD").replace(/\p{M}/gu, "").toLocaleLowerCase("it-IT").trim();
}
