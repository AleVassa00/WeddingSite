import { useEffect, useRef, useState } from "react";
import { guestNameMaxLength } from "../../domain/guests/guests";
import type { Guest, GuestMutation, GuestName } from "../../domain/guests/types";
import type { GuestEditConfirmations, GuestEditDraft, GuestEditOutcome } from "../../application/guests/contracts";
import { guestEditRemovalMessage } from "../../application/guests/edit";
import { dietaryMaxLength } from "../../domain/rsvp/rsvp";
import { attendanceLabels } from "../guestLabels";
import { AdminDialog } from "./AdminDialog";

interface GuestFormDialogProps {
  readonly guest: Guest | null;
  readonly outcome: GuestMutation | null;
  readonly editOutcome: GuestEditOutcome | null;
  readonly onSave: (name: GuestName, guestId: string | null, duplicateConfirmed: boolean) => void;
  readonly onEdit: (guestId: string, draft: GuestEditDraft, confirmations: GuestEditConfirmations) => void;
  readonly onDismiss: () => void;
}
const formatter = new Intl.DateTimeFormat("it-IT", { dateStyle: "long", timeStyle: "short" });

export function GuestFormDialog({ guest, outcome, editOutcome, onSave, onEdit, onDismiss }: GuestFormDialogProps) {
  const [draft, setDraft] = useState<GuestEditDraft>(() => ({ firstName: guest?.firstName ?? "", lastName: guest?.lastName ?? "",
    status: guest?.status ?? "pending", age: guest?.response?.age == null ? "" : String(guest.response.age), dietary: guest?.response?.dietary ?? "" }));
  const [submitted, setSubmitted] = useState(false);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  const [responseRemovalConfirmed, setResponseRemovalConfirmed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const visibleOutcome = submitted ? guest ? editOutcome : outcome : null;
  const nameErrors = visibleOutcome?.kind === "invalid" || visibleOutcome?.kind === "invalid-name" ? visibleOutcome.errors : {};
  const responseErrors = visibleOutcome?.kind === "invalid-response" ? visibleOutcome.errors : {};
  const matches = visibleOutcome?.kind === "duplicate" ? visibleOutcome.matches : [];
  const removalMessage = guest ? guestEditRemovalMessage(guest, draft) : null;
  const recordedAt = guest?.response?.recordedAt;
  const date = recordedAt && Number.isFinite(Date.parse(recordedAt)) ? formatter.format(new Date(recordedAt)) : "Non disponibile";

  useEffect(() => {
    const form = formRef.current;
    if (visibleOutcome?.kind === "duplicate") form?.querySelector<HTMLInputElement>("#guest-duplicate-confirm")?.focus();
    else if (visibleOutcome?.kind === "confirmation-required") form?.querySelector<HTMLInputElement>("#guest-response-removal-confirm")?.focus();
    else if (visibleOutcome?.kind === "invalid" || visibleOutcome?.kind === "invalid-name" || visibleOutcome?.kind === "invalid-response") {
      form?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus();
    }
  }, [visibleOutcome]);

  function change(field: keyof GuestEditDraft, value: string) {
    setDraft(previous => ({ ...previous, [field]: value })); setSubmitted(false); setResponseRemovalConfirmed(false);
    if (field === "firstName" || field === "lastName") setDuplicateConfirmed(false);
  }

  return <AdminDialog className="admin-person-dialog" title={guest ? "Modifica invitato" : "Aggiungi invitato"} onDismiss={onDismiss}>
    {!guest && <p className="admin-dialog-intro">Nome e cognome sono obbligatori.</p>}
    <form className="admin-guest-form" noValidate ref={formRef} onSubmit={event => {
      event.preventDefault(); setSubmitted(true);
      if (guest) onEdit(guest.id, draft, { duplicateConfirmed, responseRemovalConfirmed });
      else onSave(draft, null, duplicateConfirmed);
    }}>
      <fieldset className={`admin-guest-form-section admin-person-name${guest && (guest.firstName.length > 10 || guest.lastName.length > 16) ? " admin-person-name-long" : ""}`}>
        <legend className={guest ? undefined : "admin-visually-hidden"}>Dati anagrafici</legend>
        <label className="admin-field" htmlFor="guest-first-name">Nome
          <input id="guest-first-name" name="firstName" value={draft.firstName} autoComplete="off" maxLength={guestNameMaxLength} required data-dialog-focus={!guest || undefined}
            onChange={event => change("firstName", event.target.value)} aria-invalid={Boolean(nameErrors.firstName)} aria-describedby={nameErrors.firstName ? "guest-first-name-error" : undefined} />
        </label>
        {nameErrors.firstName && <p className="admin-field-error" id="guest-first-name-error" role="alert">{nameErrors.firstName}</p>}
        <label className="admin-field" htmlFor="guest-last-name">Cognome
          <input id="guest-last-name" name="lastName" value={draft.lastName} autoComplete="off" maxLength={guestNameMaxLength} required
            onChange={event => change("lastName", event.target.value)} aria-invalid={Boolean(nameErrors.lastName)} aria-describedby={nameErrors.lastName ? "guest-last-name-error" : undefined} />
        </label>
        {nameErrors.lastName && <p className="admin-field-error" id="guest-last-name-error" role="alert">{nameErrors.lastName}</p>}
        {matches.length > 0 && <div className="admin-duplicate-warning">
          <div id="guest-duplicate-warning" role="alert"><strong>Possibile omonimo</strong><p>Verifica i nominativi già presenti prima di continuare.</p>
            <ul>{matches.map(match => <li key={match.id}>{match.firstName} {match.lastName} · {attendanceLabels[match.status]}</li>)}</ul>
          </div>
          <label className="admin-confirmation" htmlFor="guest-duplicate-confirm">
            <input type="checkbox" id="guest-duplicate-confirm" checked={duplicateConfirmed} onChange={event => setDuplicateConfirmed(event.target.checked)} aria-describedby="guest-duplicate-warning" />
            Ho verificato il nominativo e desidero mantenere anche questo omonimo.
          </label>
        </div>}
      </fieldset>
      {guest && <fieldset className="admin-guest-form-section">
        <legend>Partecipazione</legend>
        <label className="admin-field" htmlFor="guest-response-status">Stato della partecipazione
          <select id="guest-response-status" value={draft.status} onChange={event => change("status", event.target.value)}>
            <option value="attending">Presente</option><option value="declined">Assente</option><option value="pending">In attesa</option>
          </select>
        </label>
        {draft.status === "attending" && <>
          <label className="admin-field">Età al giorno del matrimonio
            <input type="text" inputMode="numeric" value={draft.age} aria-invalid={Boolean(responseErrors.age)} aria-describedby={`admin-response-age-hint${responseErrors.age ? " admin-response-age-error" : ""}`} onChange={event => change("age", event.target.value)} />
            <small id="admin-response-age-hint">Lascia vuoto se non ancora nota. Zero indica un neonato.</small>
            {responseErrors.age && <span className="admin-field-error" id="admin-response-age-error">{responseErrors.age}</span>}
          </label>
          <label className="admin-field">Allergie, intolleranze ed esigenze alimentari (facoltativo)
            <textarea rows={2} maxLength={dietaryMaxLength} value={draft.dietary} aria-invalid={Boolean(responseErrors.dietary)} aria-describedby={responseErrors.dietary ? "admin-response-dietary-error" : undefined} onChange={event => change("dietary", event.target.value)} />
            {responseErrors.dietary && <span className="admin-field-error" id="admin-response-dietary-error">{responseErrors.dietary}</span>}
          </label>
        </>}
        {responseErrors.attendance && <p className="admin-field-error" role="alert">{responseErrors.attendance}</p>}
        {removalMessage && <label className="admin-confirmation admin-response-removal" htmlFor="guest-response-removal-confirm">
          <input type="checkbox" id="guest-response-removal-confirm" checked={responseRemovalConfirmed} onChange={event => setResponseRemovalConfirmed(event.target.checked)} />
          {removalMessage}
        </label>}
        {guest.status !== "pending" && <dl className="admin-response-data">
          <div><dt>Data dell’ultima registrazione salvata</dt><dd>{date}</dd></div>
          <div><dt>Provenienza</dt><dd>{guest.response?.source === "invitation" ? "Tramite invito" : guest.response?.source === "administrative" ? "Registrazione amministrativa" : "Non disponibile"}</dd></div>
        </dl>}
      </fieldset>}
      {visibleOutcome && "message" in visibleOutcome && <p className="admin-field-error" role="alert">{visibleOutcome.message}</p>}
      {visibleOutcome?.kind === "not-found" && <p role="alert">Questo invitato non è più presente nella lista. Chiudi il modulo e verifica l’elenco.</p>}
      <div className="admin-dialog-actions admin-form-footer">
        <button className="admin-button" type="button" onClick={onDismiss}>Annulla</button>
        <button className="admin-button admin-button-primary" type="submit" disabled={(matches.length > 0 && !duplicateConfirmed) || Boolean(removalMessage && !responseRemovalConfirmed)}>{guest ? "Salva modifiche" : "Aggiungi invitato"}</button>
      </div>
    </form>
  </AdminDialog>;
}
