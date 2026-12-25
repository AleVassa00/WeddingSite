import type { RsvpDetails } from "../rsvp/details.ts";

export type AttendanceStatus = "pending" | "attending" | "declined";

export interface GuestName {
  readonly firstName: string;
  readonly lastName: string;
}

export interface Guest extends GuestName {
  readonly id: string;
  readonly status: AttendanceStatus;
  readonly groupId: string | null;
  readonly response?: RsvpDetails | null;
}

export interface GuestErrors {
  readonly firstName?: string;
  readonly lastName?: string;
}

export type GuestMutation =
  | { readonly kind: "saved" | "removed"; readonly guests: readonly Guest[]; readonly guest: Guest }
  | { readonly kind: "invalid"; readonly errors: GuestErrors }
  | { readonly kind: "duplicate"; readonly matches: readonly Guest[] }
  | { readonly kind: "id-conflict"; readonly message: string }
  | { readonly kind: "confirmation-required" | "not-found" };

export interface GuestStatistics {
  readonly totalGuests: number;
  readonly attending: number;
  readonly declining: number;
  readonly pending: number;
  readonly received: number;
  readonly responseRate: number;
}
