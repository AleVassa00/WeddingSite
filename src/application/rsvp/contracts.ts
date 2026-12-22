import type { RsvpDraft, RsvpErrors, RsvpRecipient, RsvpResponse } from "../../domain/rsvp/rsvp.ts";

export type RsvpUnavailable = "missing" | "invalid" | "inactive" | "expired" | "unsupported" | "answered" | "unavailable";
export type RsvpContext =
  | { readonly kind: "ready"; readonly recipients: readonly RsvpRecipient[] }
  | { readonly kind: RsvpUnavailable };
export type RsvpAcknowledgement = { readonly kind: "simulated" } | { readonly kind: "recorded" };
export type RsvpReceipt = RsvpAcknowledgement & { readonly guestId: string };
export type RsvpSubmission = RsvpReceipt | { readonly kind: RsvpUnavailable } | { readonly kind: "invalid-fields"; readonly errors: RsvpErrors };

// A future server adapter must resolve authorization and validate the submission itself.
// No administrative collections or sensitive data from previous responses cross this boundary.
export interface RsvpGateway {
  readonly mode: "demo" | "live";
  resolve(reference: string, signal: AbortSignal): Promise<RsvpContext>;
  submit(reference: string, guestId: string, response: RsvpResponse, signal: AbortSignal): Promise<RsvpAcknowledgement | { readonly kind: RsvpUnavailable }>;
}

export interface RsvpService {
  readonly mode: "demo" | "live";
  readonly deadline: string;
  resolve(reference: string | null, signal: AbortSignal): Promise<RsvpContext>;
  submit(reference: string | null, guestId: string, draft: RsvpDraft, signal: AbortSignal): Promise<RsvpSubmission>;
}
