import type { Guest } from "../../domain/guests/types.ts";
import type { RsvpDraft, RsvpErrors, RsvpResponse } from "../../domain/rsvp/rsvp.ts";

export type RsvpUnavailable = "missing" | "invalid" | "inactive" | "expired" | "unsupported" | "answered" | "unavailable";
export type RsvpContext =
  | { readonly kind: "ready"; readonly guest: Pick<Guest, "id" | "firstName" | "lastName"> }
  | { readonly kind: RsvpUnavailable };
export type RsvpReceipt = { readonly kind: "simulated" } | { readonly kind: "recorded" };
export type RsvpSubmission = RsvpReceipt | { readonly kind: RsvpUnavailable } | { readonly kind: "invalid-fields"; readonly errors: RsvpErrors };

// A future server adapter must resolve authorization and validate the submission itself.
// No administrative collections or sensitive data from previous responses cross this boundary.
export interface RsvpGateway {
  readonly mode: "demo" | "live";
  resolve(reference: string, signal: AbortSignal): Promise<RsvpContext>;
  submit(reference: string, response: RsvpResponse, signal: AbortSignal): Promise<RsvpReceipt | { readonly kind: RsvpUnavailable }>;
}

export interface RsvpService {
  readonly mode: "demo" | "live";
  readonly deadline: string;
  resolve(reference: string | null, signal: AbortSignal): Promise<RsvpContext>;
  submit(reference: string | null, draft: RsvpDraft, signal: AbortSignal): Promise<RsvpSubmission>;
}
