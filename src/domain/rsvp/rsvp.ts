import type { AttendanceStatus, Guest } from "../guests/types.ts";

// Public projection, independent of organizational membership and private response data.
export interface RsvpRecipient extends Pick<Guest, "id" | "firstName" | "lastName"> {
  readonly responseStatus: "pending" | "answered";
}

export function rsvpRecipientState(recipients: readonly RsvpRecipient[], guestId: string): "pending" | "answered" | "invalid" {
  return recipients.find(person => person.id === guestId)?.responseStatus ?? "invalid";
}

export interface RsvpDraft {
  readonly attendance: Exclude<AttendanceStatus, "pending"> | null;
  readonly age: string;
  readonly dietary: string;
}

export type RsvpResponse =
  | { readonly attendance: "attending"; readonly age: number; readonly dietary: string }
  | { readonly attendance: "declined" };

export interface RsvpErrors {
  readonly attendance?: string;
  readonly age?: string;
  readonly dietary?: string;
}

export const dietaryMaxLength = 1000;

export function validateRsvp(draft: RsvpDraft):
  | { readonly kind: "valid"; readonly response: RsvpResponse }
  | { readonly kind: "invalid"; readonly errors: RsvpErrors } {
  if (draft.attendance === "declined") return { kind: "valid", response: { attendance: "declined" } };
  if (draft.attendance !== "attending") return { kind: "invalid", errors: { attendance: "Scegli se parteciperai o se sarai assente." } };
  const errors: { age?: string; dietary?: string } = {};
  const ageText = draft.age.trim();
  const age = Number(ageText);
  if (!/^\d+$/.test(ageText) || !Number.isSafeInteger(age)) {
    errors.age = "Indica l’età in anni interi al giorno del matrimonio, anche 0 per un neonato.";
  }
  const dietary = draft.dietary.trim();
  if (dietary.length > dietaryMaxLength) errors.dietary = `Usa al massimo ${dietaryMaxLength} caratteri.`;
  return Object.keys(errors).length ? { kind: "invalid", errors } : { kind: "valid", response: { attendance: "attending", age, dietary } };
}

// The configured calendar day is inclusive, in UTC, like its public date label.
export function rsvpExpiresAt(deadline: string): number {
  return Date.parse(`${deadline}T23:59:59.999Z`) + 1;
}

export function isRsvpExpired(deadline: string, now: Date): boolean {
  const end = rsvpExpiresAt(deadline);
  return !Number.isFinite(end) || !Number.isFinite(now.getTime()) || now.getTime() >= end;
}
