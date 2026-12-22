import { useEffect, useRef, useState } from "react";
import type { RsvpService, RsvpUnavailable } from "../../application/rsvp/contracts";
import { useRsvp } from "../../application/rsvp/useRsvp";
import { dietaryMaxLength, type RsvpDraft } from "../../domain/rsvp/rsvp";

const messages: Record<RsvpUnavailable, string> = {
  missing: "Per rispondere, apri il collegamento personale ricevuto dagli sposi.",
  invalid: "Questo collegamento non è valido. Chiedi agli sposi il tuo collegamento personale.",
  inactive: "Questo invito non è più attivo. Contatta gli sposi per ricevere un nuovo collegamento.",
  expired: "Il termine per rispondere è trascorso. Contatta direttamente gli sposi.",
  unsupported: "La risposta per gli inviti collettivi non è ancora disponibile.",
  answered: "È già stata inviata una risposta per questo invito. La modifica non è ancora disponibile.",
  unavailable: "Il modulo non è al momento disponibile. Riprova più tardi.",
};

export function IndividualRsvp({ service, reference, actionLabel }: {
  readonly service: RsvpService; readonly reference: string | null; readonly actionLabel: string;
}) {
  const rsvp = useRsvp(service, reference);
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState<RsvpDraft>({ attendance: null, age: "", dietary: "" });
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const hasErrors = Object.keys(rsvp.errors).length > 0 || Boolean(rsvp.error);
  function changeDraft(next: RsvpDraft) { setDraft(next); rsvp.clearFeedback(); }
  useEffect(() => { if (open) heading.current?.focus(); }, [open]);
  useEffect(() => { if (hasErrors || rsvp.receipt) feedback.current?.focus(); }, [hasErrors, rsvp.errors, rsvp.receipt]);

  if (rsvp.receipt) return <div className="rsvp-result" role="status" tabIndex={-1} ref={feedback}>
    <h3>{rsvp.receipt.kind === "simulated" ? "Risposta simulata" : "Grazie per la tua risposta"}</h3>
    <p>{rsvp.receipt.kind === "simulated" ? "La prova è completata. Nessuna risposta è stata registrata o comunicata agli sposi. Ricaricando la pagina potrai ripetere la demo." : "La tua risposta è stata registrata."}</p>
  </div>;

  if (rsvp.context?.kind !== "ready") return <div className="rsvp-response">
    <button className="rsvp-action" type="button" disabled aria-describedby="rsvp-availability">{actionLabel}<span aria-hidden="true">→</span></button>
    <p className="rsvp-availability" id="rsvp-availability" role="status">{rsvp.context ? messages[rsvp.context.kind] : "Verifica dell’invito…"}</p>
    {rsvp.context?.kind === "unavailable" && <button className="rsvp-retry" type="button" onClick={rsvp.retry}>Riprova</button>}
  </div>;

  return <div className="rsvp-individual">
    {!open ? <button className="rsvp-action" type="button" aria-expanded={false} aria-controls="rsvp-form" onClick={() => setOpen(true)}>{actionLabel}<span aria-hidden="true">→</span></button> : <form id="rsvp-form" className="rsvp-form" noValidate aria-labelledby="rsvp-person" aria-busy={rsvp.sending} onSubmit={event => { event.preventDefault(); void rsvp.submit(draft); }}>
      <h3 id="rsvp-person" ref={heading} tabIndex={-1}>{rsvp.context.guest.firstName} {rsvp.context.guest.lastName}</h3>
      {service.mode === "demo" && <p className="rsvp-availability" id="rsvp-demo-note">Dimostrazione con dati fittizi: l’invio è simulato e non registra una risposta.</p>}
      <fieldset disabled={rsvp.sending} className="rsvp-fields">
        <legend className="rsvp-visually-hidden">La tua risposta</legend>
        <fieldset className="rsvp-attendance" aria-describedby={rsvp.errors.attendance ? "rsvp-attendance-error" : undefined} aria-invalid={Boolean(rsvp.errors.attendance)}>
          <legend>Ci sarai?</legend>
          <label><input type="radio" name="attendance" value="attending" checked={draft.attendance === "attending"} onChange={() => changeDraft({ ...draft, attendance: "attending" })} />Parteciperò</label>
          <label><input type="radio" name="attendance" value="declined" checked={draft.attendance === "declined"} onChange={() => changeDraft({ attendance: "declined", age: "", dietary: "" })} />Non potrò esserci</label>
          {rsvp.errors.attendance && <p className="rsvp-error" id="rsvp-attendance-error">{rsvp.errors.attendance}</p>}
        </fieldset>
        {draft.attendance === "attending" && <>
          <label className="rsvp-field">Età al giorno del matrimonio
            <input type="text" inputMode="numeric" autoComplete="off" required value={draft.age} aria-invalid={Boolean(rsvp.errors.age)} aria-describedby={`rsvp-age-hint${rsvp.errors.age ? " rsvp-age-error" : ""}`} onChange={event => changeDraft({ ...draft, age: event.target.value })} />
            <span className="rsvp-availability" id="rsvp-age-hint">Anni compiuti, anche 0 per i neonati.</span>
            {rsvp.errors.age && <span className="rsvp-error" id="rsvp-age-error">{rsvp.errors.age}</span>}
          </label>
          <label className="rsvp-field">Allergie, intolleranze ed esigenze alimentari (facoltativo)
            <textarea rows={3} maxLength={dietaryMaxLength} value={draft.dietary} aria-invalid={Boolean(rsvp.errors.dietary)} aria-describedby={rsvp.errors.dietary ? "rsvp-dietary-error" : undefined} onChange={event => changeDraft({ ...draft, dietary: event.target.value })} />
            {rsvp.errors.dietary && <span className="rsvp-error" id="rsvp-dietary-error">{rsvp.errors.dietary}</span>}
          </label>
        </>}
        {hasErrors && <div className="rsvp-error" role="alert" tabIndex={-1} ref={feedback}>{rsvp.error || "Controlla i campi indicati prima di inviare."}</div>}
        <button className="rsvp-action" type="submit" aria-describedby={service.mode === "demo" ? "rsvp-demo-note" : undefined}>{rsvp.sending ? "Invio in corso…" : service.mode === "demo" ? "Simula invio risposta" : "Invia risposta"}</button>
      </fieldset>
    </form>}
  </div>;
}
