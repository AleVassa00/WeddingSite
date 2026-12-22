import { normalizeGuestName, updateGuest } from "../../domain/guests/guests.ts";
import type { Guest } from "../../domain/guests/types.ts";
import { recordAdministrativeResponse, resetAdministrativeResponse, responseRemovalMessage } from "../../domain/rsvp/administrative.ts";
import type { GuestEditConfirmations, GuestEditDraft, GuestEditOutcome } from "./contracts.ts";

export const guestEditRemovalMessage = responseRemovalMessage;

// All intermediate collections are private to this operation: never dispatch separate saves.
export function applyGuestEdit(guests: readonly Guest[], guestId: string, draft: GuestEditDraft, confirmations: GuestEditConfirmations, recordedAt: string): {
  readonly guests: readonly Guest[]; readonly outcome: GuestEditOutcome; readonly nameChanged: boolean;
} {
  const reject = (outcome: GuestEditOutcome) => ({ guests, outcome, nameChanged: false });
  const current = guests.find(guest => guest.id === guestId);
  if (!current) return reject({ kind: "error", message: "Questo invitato non è più presente nella lista." });
  const sameName = normalizeGuestName(draft.firstName) === current.firstName && normalizeGuestName(draft.lastName) === current.lastName;
  const renamed = updateGuest(guests, guestId, draft, confirmations.duplicateConfirmed || sameName);
  if (renamed.kind === "invalid") return reject({ kind: "invalid-name", errors: renamed.errors });
  if (renamed.kind === "duplicate") return reject({ kind: "duplicate", matches: renamed.matches });
  if (renamed.kind !== "saved") return reject({ kind: "error", message: "Impossibile aggiornare l’invitato. Nessun dato modificato." });
  if (!["pending", "attending", "declined"].includes(draft.status)) return reject({ kind: "error", message: "Scegli uno stato di partecipazione valido." });

  let next = renamed.guests;
  if (draft.status !== "pending") {
    const response = recordAdministrativeResponse(next, guestId, { attendance: draft.status, age: draft.age, dietary: draft.dietary }, recordedAt);
    if (response.kind === "invalid") return reject({ kind: "invalid-response", errors: response.errors });
    if (response.kind !== "saved") return reject({ kind: "error", message: "Impossibile aggiornare la risposta. Nessun dato modificato." });
    const candidate = response.guests.find(guest => guest.id === guestId)!;
    const unchanged = current.status === candidate.status && (candidate.status !== "attending" || (
      (current.response?.age ?? null) === candidate.response?.age && (current.response?.dietary.trim() ?? "") === candidate.response?.dietary
    ));
    if (!unchanged) next = response.guests;
  }
  const removal = guestEditRemovalMessage(current, draft);
  if (removal && !confirmations.responseRemovalConfirmed) return reject({ kind: "confirmation-required", message: removal });
  if (draft.status === "pending" && current.status !== "pending") {
    const reset = resetAdministrativeResponse(next, guestId, confirmations.responseRemovalConfirmed);
    if (reset.kind !== "reset") return reject({ kind: "error", message: "Impossibile ripristinare la risposta. Nessun dato modificato." });
    next = reset.guests;
  }
  return { guests: next, outcome: { kind: "saved", guest: next.find(guest => guest.id === guestId)! }, nameChanged: !sameName };
}
