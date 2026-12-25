import { useEffect, useRef, useState } from "react";
import type { Guest } from "../../domain/guests/types";
import type { RsvpService } from "../../application/rsvp/contracts";
import { dietaryMaxLength, type RsvpDraft, type RsvpErrors } from "../../domain/rsvp/rsvp";

export function RsvpPersonForm({ guest, mode, errors, error, sending, onSubmit, onChange }: {
  readonly guest: Pick<Guest, "id" | "firstName" | "lastName">;
  readonly mode: RsvpService["mode"];
  readonly errors: RsvpErrors;
  readonly error: string;
  readonly sending: boolean;
  readonly onSubmit: (draft: RsvpDraft) => Promise<void>;
  readonly onChange: () => void;
}) {
  const [draft, setDraft] = useState<RsvpDraft>({ attendance: null, age: "", dietary: "" });
  const heading = useRef<HTMLHeadingElement>(null);
  const feedback = useRef<HTMLDivElement>(null);
  const hasErrors = Object.keys(errors).length > 0 || Boolean(error);
  function changeDraft(next: RsvpDraft) { setDraft(next); onChange(); }
  useEffect(() => {
    const title = heading.current;
    if (!title) return;
    title.focus({ preventScroll: true });
    const choices = title.closest("form")?.querySelector(".rsvp-attendance");
    if (title.getBoundingClientRect().top < 0 ||
        (choices && choices.getBoundingClientRect().bottom > window.innerHeight)) {
      title.scrollIntoView({ block: "start" });
    }
  }, []);
  useEffect(() => {
    if (!hasErrors) return;
    const invalid = feedback.current?.closest("form")?.querySelector<HTMLElement>(
      'fieldset[aria-invalid="true"] input, input[aria-invalid="true"], textarea[aria-invalid="true"]',
    );
    (invalid ?? feedback.current)?.focus();
  }, [hasErrors, errors]);

  return <form id="rsvp-form" className="rsvp-form" noValidate aria-labelledby="rsvp-person" aria-busy={sending} onSubmit={event => { event.preventDefault(); void onSubmit(draft); }}>
    <h3 id="rsvp-person" ref={heading} tabIndex={-1}>{guest.firstName} {guest.lastName}</h3>
    {mode === "demo" && <p className="rsvp-availability" id="rsvp-demo-note">Dimostrazione con dati fittizi: l’invio è simulato e non registra una risposta.</p>}
    <fieldset disabled={sending} className="rsvp-fields">
      <legend className="rsvp-visually-hidden">La tua risposta</legend>
      <fieldset className="rsvp-attendance" aria-describedby={errors.attendance ? "rsvp-attendance-error" : undefined} aria-invalid={Boolean(errors.attendance)}>
        <legend>Ci sarai?</legend>
        <label><input type="radio" name="attendance" value="attending" checked={draft.attendance === "attending"} onChange={() => changeDraft({ ...draft, attendance: "attending" })} />Parteciperò</label>
        <label><input type="radio" name="attendance" value="declined" checked={draft.attendance === "declined"} onChange={() => changeDraft({ attendance: "declined", age: "", dietary: "" })} />Non potrò esserci</label>
        {errors.attendance && <p className="rsvp-error" id="rsvp-attendance-error">{errors.attendance}</p>}
      </fieldset>
      {draft.attendance === "attending" && <>
        <label className="rsvp-field">Età al giorno del matrimonio
          <input type="text" inputMode="numeric" autoComplete="off" required value={draft.age} aria-invalid={Boolean(errors.age)} aria-describedby={`rsvp-age-hint${errors.age ? " rsvp-age-error" : ""}`} onChange={event => changeDraft({ ...draft, age: event.target.value })} />
          <span className="rsvp-availability" id="rsvp-age-hint">Anni compiuti, anche 0 per i neonati.</span>
          {errors.age && <span className="rsvp-error" id="rsvp-age-error">{errors.age}</span>}
        </label>
        <label className="rsvp-field">Allergie, intolleranze ed esigenze alimentari (facoltativo)
          <textarea rows={3} maxLength={dietaryMaxLength} value={draft.dietary} aria-invalid={Boolean(errors.dietary)} aria-describedby={errors.dietary ? "rsvp-dietary-error" : undefined} onChange={event => changeDraft({ ...draft, dietary: event.target.value })} />
          {errors.dietary && <span className="rsvp-error" id="rsvp-dietary-error">{errors.dietary}</span>}
        </label>
      </>}
      {hasErrors && <div className="rsvp-error" role="alert" tabIndex={-1} ref={feedback}>{error || "Controlla i campi indicati prima di inviare."}</div>}
      <button className="rsvp-action" type="submit" aria-describedby={mode === "demo" ? "rsvp-demo-note" : undefined}>{sending ? "Invio in corso…" : mode === "demo" ? "Simula invio risposta" : "Invia risposta"}</button>
    </fieldset>
  </form>;
}
