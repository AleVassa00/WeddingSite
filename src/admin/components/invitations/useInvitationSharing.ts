import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { InvitationsController } from "../../../application/invitations/contracts";
import { buildInvitationUrl, buildWhatsAppMessage, buildWhatsAppUrl } from "../../../application/invitations/sharing";
import type { InvitationSharingConfig } from "../../../application/invitations/sharing";

export interface InvitationSharingFeedback {
  readonly invitationId: string;
  readonly operationId: number;
  readonly kind: "success" | "error";
  readonly message: string;
}

export function useInvitationSharing(controller: InvitationsController, config: InvitationSharingConfig, scope: string) {
  const [introduction, setIntroduction] = useState(config.initialIntroduction);
  const [feedback, setFeedback] = useState<InvitationSharingFeedback | null>(null);
  const [fallbackId, setFallbackId] = useState<string | null>(null);
  const latestCopy = useRef(0);
  const clearFeedback = useCallback(() => { setFeedback(null); setFallbackId(null); }, []);
  // Leaving the catalogue or creation dialog also retires pending clipboard requests.
  useLayoutEffect(() => () => {
    latestCopy.current++;
    clearFeedback();
  }, [scope, clearFeedback]);
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(() => {
      setFeedback(current => current?.operationId === feedback.operationId ? null : current);
    }, 5000);
    return () => window.clearTimeout(timer);
  }, [feedback]);
  const { referenceFor } = controller;
  const latestReference = useRef(referenceFor);
  useLayoutEffect(() => { latestReference.current = referenceFor; }, [referenceFor]);
  const urlFor = useCallback((id: string) => {
    const reference = referenceFor(id);
    return reference ? buildInvitationUrl(config.publicBaseUrl, reference) : null;
  }, [referenceFor, config.publicBaseUrl]);
  const messageFor = useCallback((id: string) => {
    const url = urlFor(id);
    return url ? buildWhatsAppMessage(config, introduction, url) : null;
  }, [urlFor, config, introduction]);
  const whatsAppUrlFor = useCallback((id: string) => {
    const message = messageFor(id);
    return message ? buildWhatsAppUrl(message) : null;
  }, [messageFor]);
  const copyLink = useCallback(async (id: string, title: string) => {
    const operationId = ++latestCopy.current;
    clearFeedback();
    function report(kind: InvitationSharingFeedback["kind"], message: string) {
      setFeedback({ invitationId: id, operationId, kind, message: `${title} · ${message}` });
    }
    const reference = referenceFor(id);
    if (!reference) {
      report("error", "Il collegamento non è disponibile: l’invito è inattivo."); return;
    }
    const url = buildInvitationUrl(config.publicBaseUrl, reference);
    let copied = false;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      copied = true;
    } catch {
      // Offer manual copy only if this request and its reference are still current.
    }
    if (operationId !== latestCopy.current) return;
    const current = latestReference.current(id);
    if (current !== reference) {
      report("error", current ? "Il riferimento è cambiato. Ricopia il collegamento aggiornato." : "Il collegamento non è più disponibile.");
    } else if (copied) {
      report("success", "Collegamento copiato.");
    } else {
      setFallbackId(id);
      report("error", "Copia automatica non disponibile. Il collegamento è selezionabile per la copia manuale.");
    }
  }, [referenceFor, config.publicBaseUrl, clearFeedback]);
  return { introduction, setIntroduction, feedback, fallbackId, clearFeedback, urlFor, messageFor, whatsAppUrlFor, copyLink };
}

export type InvitationSharingController = ReturnType<typeof useInvitationSharing>;
