import { useEffect, useRef, useState } from "react";
import { guestNameMaxLength } from "../../domain/guests/guests";
import type { Guest, GuestMutation, GuestName } from "../../domain/guests/types";
import { attendanceLabels } from "../guestLabels";
import { AdminDialog } from "./AdminDialog";

interface GuestFormDialogProps {
  readonly guest: Guest | null;
  readonly outcome: GuestMutation | null;
  readonly onSave: (name: GuestName, guestId: string | null, duplicateConfirmed: boolean) => void;
  readonly onDismiss: () => void;
}

export function GuestFormDialog({ guest, outcome, onSave, onDismiss }: GuestFormDialogProps) {
  const [firstName, setFirstName] = useState(guest?.firstName ?? "");
  const [lastName, setLastName] = useState(guest?.lastName ?? "");
  const [submittedName, setSubmittedName] = useState<GuestName | null>(null);
  const [duplicateConfirmed, setDuplicateConfirmed] = useState(false);
  const formRef = useRef<HTMLFormElement>(null);
  const visibleOutcome = submittedName?.firstName === firstName && submittedName?.lastName === lastName ? outcome : null;
  const errors = visibleOutcome?.kind === "invalid" ? visibleOutcome.errors : {};
  const matches = visibleOutcome?.kind === "duplicate" ? visibleOutcome.matches : [];

  useEffect(() => {
    if (visibleOutcome?.kind === "invalid") {
      const field = visibleOutcome.errors.firstName ? "firstName" : "lastName";
      formRef.current?.querySelector<HTMLInputElement>(`[name="${field}"]`)?.focus();
    } else if (visibleOutcome?.kind === "duplicate") {
      formRef.current?.querySelector<HTMLInputElement>("#guest-duplicate-confirm")?.focus();
    }
  }, [visibleOutcome]);

  function changeName(field: "firstName" | "lastName", value: string) {
    if (field === "firstName") setFirstName(value);
    else setLastName(value);
    setSubmittedName(null);
    setDuplicateConfirmed(false);
  }

  return (
    <AdminDialog title={guest ? "Modifica invitato" : "Aggiungi invitato"} onDismiss={onDismiss}>
      <p className="admin-dialog-intro">Inserisci nome e cognome. Entrambi i campi sono obbligatori.</p>
      <form className="admin-guest-form" noValidate ref={formRef} onSubmit={event => {
        event.preventDefault();
        setSubmittedName({ firstName, lastName });
        onSave({ firstName, lastName }, guest?.id ?? null, duplicateConfirmed);
      }}>
        <label className="admin-field" htmlFor="guest-first-name">
          Nome
          <input
            id="guest-first-name" name="firstName" value={firstName}
            autoComplete="off" maxLength={guestNameMaxLength} required data-dialog-focus
            onChange={event => changeName("firstName", event.target.value)}
            aria-invalid={Boolean(errors.firstName)}
            aria-describedby={errors.firstName ? "guest-first-name-error" : undefined}
          />
        </label>
        {errors.firstName && <p className="admin-field-error" id="guest-first-name-error" role="alert">{errors.firstName}</p>}
        <label className="admin-field" htmlFor="guest-last-name">
          Cognome
          <input
            id="guest-last-name" name="lastName" value={lastName}
            autoComplete="off" maxLength={guestNameMaxLength} required
            onChange={event => changeName("lastName", event.target.value)}
            aria-invalid={Boolean(errors.lastName)}
            aria-describedby={errors.lastName ? "guest-last-name-error" : undefined}
          />
        </label>
        {errors.lastName && <p className="admin-field-error" id="guest-last-name-error" role="alert">{errors.lastName}</p>}
        {matches.length > 0 && (
          <div className="admin-duplicate-warning">
            <div id="guest-duplicate-warning" role="alert">
              <strong>Possibile omonimo</strong>
              <p>Verifica i nominativi già presenti prima di continuare.</p>
              <ul>{matches.map(match => (
                <li key={match.id}>{match.firstName} {match.lastName} · {attendanceLabels[match.status]}</li>
              ))}</ul>
            </div>
            <label className="admin-confirmation" htmlFor="guest-duplicate-confirm">
              <input
                type="checkbox" id="guest-duplicate-confirm" checked={duplicateConfirmed}
                onChange={event => setDuplicateConfirmed(event.target.checked)}
                aria-describedby="guest-duplicate-warning"
              />
              Ho verificato il nominativo e desidero mantenere anche questo omonimo.
            </label>
          </div>
        )}
        {visibleOutcome?.kind === "not-found" && <p role="alert">Questo invitato non è più presente nella lista. Chiudi il modulo e verifica l’elenco.</p>}
        <div className="admin-dialog-actions">
          <button className="admin-button" type="button" onClick={onDismiss}>Annulla</button>
          <button className="admin-button admin-button-primary" type="submit" disabled={matches.length > 0 && !duplicateConfirmed}>
            {guest ? "Salva modifiche" : "Aggiungi invitato"}
          </button>
        </div>
      </form>
    </AdminDialog>
  );
}
