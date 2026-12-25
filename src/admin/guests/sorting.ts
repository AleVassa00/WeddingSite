import type { Guest } from "../../domain/guests/types.ts";
import { filterGuests, hasDietaryNeeds } from "../../domain/guests/guests.ts";
import type { GuestQuery } from "../../domain/guests/guests.ts";

export type GuestSortKey = "firstName" | "lastName" | "status" | "dietary";
export interface GuestSort {
  readonly key: GuestSortKey;
  readonly direction: "asc" | "desc";
}
export const defaultGuestSort: GuestSort = { key: "lastName", direction: "asc" };
export interface GuestListView {
  readonly query: string;
  readonly status: GuestQuery["status"];
  readonly dietaryOnly: boolean;
  readonly sort: GuestSort;
  readonly page: number;
}
export const initialGuestView: GuestListView = { query: "", status: "all", dietaryOnly: false, sort: defaultGuestSort, page: 1 };

export const guestSortOptions: readonly { readonly value: string; readonly label: string; readonly sort: GuestSort }[] = [
  { value: "lastName:asc", label: "Cognome: A–Z", sort: defaultGuestSort },
  { value: "lastName:desc", label: "Cognome: Z–A", sort: { key: "lastName", direction: "desc" } },
  { value: "firstName:asc", label: "Nome: A–Z", sort: { key: "firstName", direction: "asc" } },
  { value: "firstName:desc", label: "Nome: Z–A", sort: { key: "firstName", direction: "desc" } },
  { value: "status:asc", label: "Partecipazione: presenti → assenti → in attesa", sort: { key: "status", direction: "asc" } },
  { value: "status:desc", label: "Partecipazione: in attesa → assenti → presenti", sort: { key: "status", direction: "desc" } },
  { value: "dietary:asc", label: "Esigenze alimentari: con indicazioni prima", sort: { key: "dietary", direction: "asc" } },
  { value: "dietary:desc", label: "Esigenze alimentari: senza indicazioni prima", sort: { key: "dietary", direction: "desc" } },
];

export function nextGuestSort(current: GuestSort, key: GuestSortKey): GuestSort {
  return { key, direction: current.key === key && current.direction === "asc" ? "desc" : "asc" };
}

const collator = new Intl.Collator("it-IT", { sensitivity: "base" });
const attendanceRank = { attending: 0, declined: 1, pending: 2 } as const;

export function sortAdminGuests(guests: readonly Guest[], sort: GuestSort): readonly Guest[] {
  const direction = sort.direction === "asc" ? 1 : -1;
  return [...guests].sort((a, b) => {
    let primary: number;
    if (sort.key === "status") primary = attendanceRank[a.status] - attendanceRank[b.status];
    else if (sort.key === "dietary") primary = Number(hasDietaryNeeds(b)) - Number(hasDietaryNeeds(a));
    else primary = collator.compare(a[sort.key], b[sort.key]);
    return primary * direction || collator.compare(a.lastName, b.lastName) || collator.compare(a.firstName, b.firstName) ||
      (a.id < b.id ? -1 : a.id > b.id ? 1 : 0);
  });
}

// Reuse existing domain filters; this presentation order only concerns the Invitati view.
export function selectAdminGuests(guests: readonly Guest[], filters: Omit<GuestQuery, "sort">, sort: GuestSort): readonly Guest[] {
  return sortAdminGuests(filterGuests(guests, filters), sort);
}
