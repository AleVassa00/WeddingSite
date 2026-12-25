import type { AttendanceStatus, Guest, GuestMutation, GuestName, GuestStatistics } from "./types.ts";

export const guestNameMaxLength = 80;

export function normalizeGuestName(value: string): string {
  return value.normalize("NFC").trim().replace(/\s+/gu, " ");
}

function nameKey(value: string): string {
  return normalizeGuestName(value).toLocaleLowerCase("it-IT").replace(/[’ʼ]/gu, "'").replace(/[‐‑]/gu, "-");
}

export function searchKey(value: string): string {
  return nameKey(value).normalize("NFD").replace(/\p{M}/gu, "");
}

export function validateGuestName(input: GuestName) {
  const value = {
    firstName: normalizeGuestName(input.firstName),
    lastName: normalizeGuestName(input.lastName),
  };
  const errors: { firstName?: string; lastName?: string } = {};
  for (const field of ["firstName", "lastName"] as const) {
    const label = field === "firstName" ? "nome" : "cognome";
    if (!value[field]) {
      errors[field] = `Inserisci il ${label}.`;
    } else if (value[field].length > guestNameMaxLength) {
      errors[field] = `Il ${label} può contenere al massimo ${guestNameMaxLength} caratteri.`;
    } else if (!/^[\p{L}\p{M} '’ʼ‐‑-]+$/u.test(value[field]) || !/\p{L}/u.test(value[field])) {
      errors[field] = `Il ${label} può contenere lettere, spazi, apostrofi e trattini.`;
    }
  }
  return { value, errors, valid: Object.keys(errors).length === 0 };
}

export function findDuplicateGuests(guests: readonly Guest[], input: GuestName, excludedId?: string): readonly Guest[] {
  return guests.filter(guest => guest.id !== excludedId &&
    nameKey(guest.firstName) === nameKey(input.firstName) &&
    nameKey(guest.lastName) === nameKey(input.lastName));
}

export function addGuest(guests: readonly Guest[], input: GuestName, id: string, duplicateConfirmed = false): GuestMutation {
  const { value, errors, valid } = validateGuestName(input);
  if (!valid) return { kind: "invalid", errors };
  const matches = findDuplicateGuests(guests, value);
  if (matches.length && !duplicateConfirmed) return { kind: "duplicate", matches };
  if (!id.trim() || guests.some(guest => guest.id === id)) {
    return { kind: "id-conflict", message: "Non è stato possibile assegnare un identificativo. Nessun invitato aggiunto. Riprova." };
  }
  const guest: Guest = { ...value, id, status: "pending", groupId: null };
  return { kind: "saved", guests: [...guests, guest], guest };
}

export function updateGuest(guests: readonly Guest[], id: string, input: GuestName, duplicateConfirmed = false): GuestMutation {
  const current = guests.find(guest => guest.id === id);
  if (!current) return { kind: "not-found" };
  const { value, errors, valid } = validateGuestName(input);
  if (!valid) return { kind: "invalid", errors };
  const matches = findDuplicateGuests(guests, value, id);
  if (matches.length && !duplicateConfirmed) return { kind: "duplicate", matches };
  const guest: Guest = { ...current, ...value };
  return { kind: "saved", guests: guests.map(item => item.id === id ? guest : item), guest };
}

export function removeGuest(guests: readonly Guest[], id: string, confirmed: boolean): GuestMutation {
  if (!confirmed) return { kind: "confirmation-required" };
  const guest = guests.find(item => item.id === id);
  if (!guest) return { kind: "not-found" };
  return { kind: "removed", guests: guests.filter(item => item.id !== id), guest };
}

const collator = new Intl.Collator("it-IT", { sensitivity: "base" });

export interface GuestQuery {
  readonly query: string;
  readonly status: AttendanceStatus | "all";
  readonly sort: "asc" | "desc";
  readonly dietaryOnly?: boolean;
}

export function hasDietaryNeeds(guest: Guest): boolean {
  return guest.status === "attending" && Boolean(guest.response?.dietary.trim());
}

export function filterGuests(guests: readonly Guest[], { query, status, dietaryOnly = false }: Omit<GuestQuery, "sort">): Guest[] {
  const words = searchKey(query).split(" ").filter(Boolean);
  return guests.filter(guest => {
    if ((status !== "all" && guest.status !== status) || (dietaryOnly && !hasDietaryNeeds(guest))) return false;
    if (!words.length) return true;
    const searchable = searchKey(`${guest.firstName} ${guest.lastName}`);
    return words.every(word => searchable.includes(word));
  });
}

export function selectGuests(guests: readonly Guest[], filters: GuestQuery): readonly Guest[] {
  return filterGuests(guests, filters).sort((a, b) => {
    const comparison = collator.compare(a.lastName, b.lastName) || collator.compare(a.firstName, b.firstName);
    const ordered = filters.sort === "desc" ? -comparison : comparison;
    return ordered || a.id.localeCompare(b.id);
  });
}

export function getGuestStatistics(guests: readonly Guest[]): GuestStatistics {
  const totalGuests = guests.length;
  const attending = guests.filter(guest => guest.status === "attending").length;
  const declining = guests.filter(guest => guest.status === "declined").length;
  const received = attending + declining;
  return {
    totalGuests, attending, declining, received,
    pending: totalGuests - received,
    responseRate: totalGuests === 0 ? 0 : Math.round(received / totalGuests * 100),
  };
}
