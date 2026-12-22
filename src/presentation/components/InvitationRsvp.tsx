import { useEffect, useRef, useState } from "react";
import type { RsvpService, RsvpUnavailable } from "../../application/rsvp/contracts";
import { useRsvp } from "../../application/rsvp/useRsvp";
import { RsvpPersonForm } from "./RsvpPersonForm";

const messages: Record<RsvpUnavailable, string> = {
  missing: "Per rispondere, apri il collegamento personale ricevuto dagli sposi.",
  invalid: "Questo collegamento non è valido. Chiedi agli sposi il tuo collegamento personale.",
  inactive: "Questo invito non è più attivo. Contatta gli sposi per ricevere un nuovo collegamento.",
  expired: "Il termine per rispondere è trascorso. Contatta direttamente gli sposi.",
  unsupported: "La risposta per questo invito non è ancora disponibile.",
  answered: "È già stata inviata una risposta per questo invito. La modifica non è ancora disponibile.",
  unavailable: "Il modulo non è al momento disponibile. Riprova più tardi.",
};

export function InvitationRsvp({ service, reference, actionLabel }: {
  readonly service: RsvpService; readonly reference: string | null; readonly actionLabel: string;
}) {
  const rsvp = useRsvp(service, reference);
  const [open, setOpen] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  useEffect(() => { if (open) heading.current?.focus(); }, [open]);
  useEffect(() => { if (rsvp.receipt || rsvp.notice) feedback.current?.focus(); }, [rsvp.receipt, rsvp.notice]);

  if (rsvp.context?.kind !== "ready") return <div className="rsvp-response">
    <button className="rsvp-action" type="button" disabled aria-describedby="rsvp-availability">{actionLabel}<span aria-hidden="true">→</span></button>
    <p className="rsvp-availability" id="rsvp-availability" role="status">{rsvp.context ? messages[rsvp.context.kind] : "Verifica dell’invito…"}</p>
    {rsvp.context?.kind === "unavailable" && <button className="rsvp-retry" type="button" onClick={rsvp.retry}>Riprova</button>}
  </div>;

  const people = rsvp.context.recipients;
  const collective = people.length > 1;
  const completed = people.every(person => person.responseStatus === "answered");
  const selected = people.find(person => person.id === rsvp.selectedGuestId && person.responseStatus === "pending");
  const receiptPerson = people.find(person => person.id === rsvp.receipt?.guestId);

  return <div className="rsvp-individual">
    {rsvp.receipt && <div className="rsvp-result" role="status" tabIndex={-1} ref={feedback}>
      <h3>{rsvp.receipt.kind === "simulated" ? "Risposta simulata" : "Grazie per la tua risposta"}</h3>
      <p>{rsvp.receipt.kind === "simulated" ? collective && receiptPerson
        ? `La risposta per ${receiptPerson.firstName} ${receiptPerson.lastName} è stata simulata. Nessuna risposta è stata registrata o comunicata agli sposi.`
        : "La prova è completata. Nessuna risposta è stata registrata o comunicata agli sposi. Ricaricando la pagina potrai ripetere la demo."
        : "La tua risposta è stata registrata."}</p>
    </div>}
    {rsvp.notice && <div className="rsvp-availability" role="status" tabIndex={-1} ref={feedback}>{rsvp.notice}</div>}
    {!open && !completed && !rsvp.receipt && <button className="rsvp-action" type="button" aria-expanded={false} aria-controls={collective ? "rsvp-recipients" : "rsvp-form"} onClick={() => {
      setOpen(true);
      if (!collective && people[0]) rsvp.selectGuest(people[0].id);
    }}>{actionLabel}<span aria-hidden="true">→</span></button>}
    {collective && (open || completed) && <div className="rsvp-people" id="rsvp-recipients">
      <h3 ref={heading} tabIndex={-1}>Le persone di questo invito</h3>
      <p className="rsvp-availability">Puoi rispondere per una persona alla volta, senza completare tutte le risposte adesso.</p>
      {service.mode === "demo" && !selected && !rsvp.receipt && <p className="rsvp-availability">Dimostrazione con dati fittizi. Le risposte simulate si azzerano al refresh.</p>}
      <ul className="rsvp-recipient-list" aria-label="Destinatari dell’invito">
        {people.map(person => <li key={person.id}>
          {person.responseStatus === "pending" ? <button className="rsvp-recipient" type="button" aria-label={`Rispondi per ${person.firstName} ${person.lastName}`} aria-describedby={`rsvp-status-${person.id}`} aria-pressed={selected?.id === person.id} disabled={rsvp.sending} onClick={() => rsvp.selectGuest(person.id)}>
            <strong>{person.firstName} {person.lastName}</strong><span id={`rsvp-status-${person.id}`}>In attesa di risposta</span>
          </button> : <div className="rsvp-recipient"><strong>{person.firstName} {person.lastName}</strong><span>Ha già risposto</span></div>}
        </li>)}
      </ul>
      {completed && <p className="rsvp-availability" role="status">Tutte le persone di questo invito hanno già risposto.</p>}
    </div>}
    {selected && !rsvp.receipt && <RsvpPersonForm key={selected.id} guest={selected} mode={service.mode} errors={rsvp.errors} error={rsvp.error} sending={rsvp.sending} onSubmit={rsvp.submit} onChange={rsvp.clearFeedback} />}
  </div>;
}
