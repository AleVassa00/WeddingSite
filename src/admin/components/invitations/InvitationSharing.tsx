import { useEffect, useRef, useState } from "react";
import type { InvitationOutcome } from "../../../application/invitations/contracts";
import type { InvitationSharingController, InvitationSharingFeedback } from "./useInvitationSharing";

export function InvitationDemoNotice() {
  return <p className="admin-invitation-demo">Collegamenti dimostrativi: aprono la partecipazione, ma non risolvono ancora il singolo invito. Le modifiche si azzerano al refresh.</p>;
}

export function InvitationLinkActions({ id, title, sharing }: { readonly id: string; readonly title: string; readonly sharing: InvitationSharingController }) {
  const url = sharing.urlFor(id);
  const whatsAppUrl = sharing.whatsAppUrlFor(id);
  const fallback = sharing.fallbackId === id && url !== null;
  const inputRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (fallback) { inputRef.current?.focus(); inputRef.current?.select(); }
  }, [fallback, url]);
  if (!url || !whatsAppUrl) return null;
  return <div className="admin-invitation-link-actions">
    <button className="admin-button admin-button-copy" type="button" aria-label={`Copia collegamento di ${title}`} onClick={() => { void sharing.copyLink(id); }}>Copia collegamento</button>
    <a className="admin-button" href={whatsAppUrl} target="_blank" rel="noopener noreferrer" aria-label={`Condividi ${title} tramite WhatsApp`}>WhatsApp ↗</a>
    {fallback && <label className="admin-field admin-invitation-copy-fallback">Collegamento dimostrativo di {title}
      <input ref={inputRef} readOnly value={url} onFocus={event => event.currentTarget.select()} />
    </label>}
  </div>;
}

export function InvitationMessageEditor({ sharing, sampleId }: { readonly sharing: InvitationSharingController; readonly sampleId?: string }) {
  return <details className="admin-invitation-message-editor">
    <summary>Messaggio WhatsApp</summary>
    <label className="admin-field">Testo personalizzato
      <textarea rows={3} maxLength={1000} value={sharing.introduction} onChange={event => sharing.setIntroduction(event.target.value)} />
    </label>
    <p className="admin-invitation-note">I nomi degli sposi e il collegamento di ciascun invito vengono aggiunti automaticamente. WhatsApp vi lascerà scegliere il destinatario e inviare il messaggio.</p>
    {sampleId && <p className="admin-invitation-message-preview">{sharing.messageFor(sampleId)}</p>}
  </details>;
}

export function InvitationFeedback({ feedback, outcome }: { readonly feedback: InvitationSharingFeedback | null; readonly outcome: InvitationOutcome | null }) {
  const [expiredFeedback, setExpiredFeedback] = useState<InvitationSharingFeedback | null>(null);
  const [expiredOutcome, setExpiredOutcome] = useState<InvitationOutcome | null>(null);
  const [initialOutcome] = useState(outcome);
  const lifecycle = outcome !== initialOutcome && (outcome?.kind === "regenerated" || outcome?.kind === "revoked") ? outcome : null;
  const current = feedback && feedback !== expiredFeedback ? feedback : lifecycle !== expiredOutcome ? lifecycle : null;
  const visible = current !== null;
  useEffect(() => {
    if (!current) return;
    const timer = window.setTimeout(() => {
      if (current === feedback) setExpiredFeedback(feedback); else setExpiredOutcome(lifecycle);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [current, feedback, lifecycle]);
  return <div className="admin-invitation-feedback" role={current?.kind === "error" ? "alert" : "status"} aria-live="polite" data-visible={visible}>
    {visible ? current.message : ""}
  </div>;
}
