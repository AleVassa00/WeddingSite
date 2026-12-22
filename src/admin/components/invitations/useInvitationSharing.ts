import { useCallback, useEffect, useRef, useState } from "react";
import type { InvitationsController } from "../../../application/invitations/contracts";
import { buildInvitationUrl, buildWhatsAppMessage, buildWhatsAppUrl } from "../../../application/invitations/sharing";
import type { InvitationSharingConfig } from "../../../application/invitations/sharing";

export interface InvitationSharingFeedback { readonly kind: "success" | "error"; readonly message: string }

export function useInvitationSharing(controller: InvitationsController, config: InvitationSharingConfig) {
  const [introduction, setIntroduction] = useState(config.initialIntroduction);
  const [feedback, setFeedback] = useState<InvitationSharingFeedback | null>(null);
  const [fallbackId, setFallbackId] = useState<string | null>(null);
  const clearFeedback = useCallback(() => { setFeedback(null); setFallbackId(null); }, []);
  const { referenceFor } = controller;
  const latestReference = useRef(referenceFor);
  useEffect(() => { latestReference.current = referenceFor; }, [referenceFor]);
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
  const copyLink = useCallback(async (id: string) => {
    const reference = referenceFor(id);
    if (!reference) {
      setFeedback({ kind: "error", message: "Il collegamento non è disponibile: l’invito è inattivo." }); return;
    }
    const url = buildInvitationUrl(config.publicBaseUrl, reference);
    setFallbackId(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(url);
      if (latestReference.current(id) !== reference) {
        setFeedback({ kind: "error", message: "Il riferimento è cambiato. Ricopia il collegamento aggiornato." }); return;
      }
      setFeedback({ kind: "success", message: "Collegamento copiato." });
    } catch {
      if (latestReference.current(id) !== reference) {
        setFeedback({ kind: "error", message: "Il collegamento è cambiato o non è più disponibile." }); return;
      }
      setFallbackId(id);
      setFeedback({ kind: "error", message: "Copia automatica non disponibile. Il collegamento è selezionabile per la copia manuale." });
    }
  }, [referenceFor, config.publicBaseUrl]);
  return { introduction, setIntroduction, feedback, fallbackId, clearFeedback, urlFor, messageFor, whatsAppUrlFor, copyLink };
}

export type InvitationSharingController = ReturnType<typeof useInvitationSharing>;
