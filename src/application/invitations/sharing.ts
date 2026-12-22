import { isDemoInvitationReference } from "../../domain/invitations/links.ts";

export interface InvitationSharingConfig {
  readonly publicBaseUrl: string;
  readonly coupleNames: string;
  readonly initialIntroduction: string;
}

// Query format reserved for future public resolution; no resolver or authorization here.
export function buildInvitationUrl(publicBaseUrl: string, reference: string): string {
  if (!isDemoInvitationReference(reference)) throw new Error("Riferimento dimostrativo non valido.");
  const url = new URL(publicBaseUrl);
  if (url.protocol !== "https:" && url.protocol !== "http:") throw new Error("Indirizzo della partecipazione non valido.");
  url.search = ""; url.hash = "";
  url.searchParams.set("invito", reference);
  return url.href;
}

export function buildWhatsAppMessage(config: InvitationSharingConfig, introduction: string, invitationUrl: string): string {
  return [introduction.trim(), config.coupleNames, invitationUrl].filter(Boolean).join("\n\n");
}

export function buildWhatsAppUrl(message: string): string {
  return `https://wa.me/?text=${encodeURIComponent(message)}`;
}
