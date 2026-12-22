import type { AttendanceStatus, Guest } from "../guests/types.ts";
import { validateRsvp } from "./rsvp.ts";
import type { RsvpDraft, RsvpErrors } from "./rsvp.ts";

export type AdminResponseResult =
  | { readonly kind: "saved" | "reset"; readonly guestId: string; readonly guests: readonly Guest[] }
  | { readonly kind: "invalid"; readonly guestId: string; readonly errors: RsvpErrors }
  | { readonly kind: "error" | "confirmation-required"; readonly guestId: string; readonly message: string };

export function responseRemovalMessage(guest: Guest, next: { readonly status: AttendanceStatus; readonly age: string; readonly dietary: string }): string | null {
  if (next.status === "pending" && guest.status !== "pending") return "Confermo il ritorno in attesa e la rimozione della risposta e dei relativi dettagli.";
  if (guest.status === "attending" && guest.response && (
    (guest.response.age !== null && (next.status !== "attending" || !next.age.trim())) ||
    (Boolean(guest.response.dietary.trim()) && (next.status !== "attending" || !next.dietary.trim()))
  )) return "Confermo la rimozione delle informazioni su età o esigenze alimentari non più presenti nel modulo.";
  return null;
}

export function recordAdministrativeResponse(guests: readonly Guest[], guestId: string, draft: RsvpDraft, recordedAt: string): AdminResponseResult {
  const guest = guests.find(person => person.id === guestId);
  if (!guest) return { kind: "error", guestId, message: "Invitato non trovato. Nessuna risposta modificata." };
  const unknownAge = draft.attendance === "attending" && !draft.age.trim();
  // Reuse every public validation rule; only an unknown administrative age is allowed.
  const result = validateRsvp(unknownAge ? { ...draft, age: "0" } : draft);
  if (result.kind === "invalid") return { kind: "invalid", guestId, errors: result.errors };
  if (!/^\d{4}-\d{2}-\d{2}T/u.test(recordedAt) || !Number.isFinite(Date.parse(recordedAt))) {
    return { kind: "error", guestId, message: "Data di registrazione non valida. Riprova." };
  }
  const response = result.response;
  const updated: Guest = { ...guest, status: response.attendance, response: {
    age: response.attendance === "attending" && !unknownAge ? response.age : null,
    dietary: response.attendance === "attending" ? response.dietary : "",
    recordedAt: new Date(recordedAt).toISOString(), source: "administrative",
  } };
  return { kind: "saved", guestId, guests: guests.map(person => person.id === guestId ? updated : person) };
}

export function resetAdministrativeResponse(guests: readonly Guest[], guestId: string, confirmed: boolean): AdminResponseResult {
  if (!guests.some(person => person.id === guestId)) return { kind: "error", guestId, message: "Invitato non trovato. Nessuna risposta modificata." };
  if (!confirmed) return { kind: "confirmation-required", guestId, message: "Conferma il ripristino allo stato In attesa." };
  return { kind: "reset", guestId, guests: guests.map(person => person.id === guestId ? { ...person, status: "pending", response: null } : person) };
}

export function invitationResponseProgress(recipientIds: readonly string[], guests: ReadonlyMap<string, Guest>) {
  const ids = [...new Set(recipientIds)];
  return { total: ids.length, received: ids.filter(id => { const guest = guests.get(id); return guest !== undefined && guest.status !== "pending"; }).length };
}
