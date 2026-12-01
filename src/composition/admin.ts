import type { GuestsDependencies } from "../application/guests/contracts";
import type { AdminIdentity } from "../admin/identity";
import { createDemoGuests } from "../admin/data/demoGuests";
import { weddingConfig } from "../config/wedding.config";

function createGuestId(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  const randomPart = Array.from(bytes, byte => byte.toString(16).padStart(2, "0")).join("");
  return `guest-${randomPart}`;
}

export const adminIdentity: AdminIdentity = {
  couple: weddingConfig.couple,
  date: weddingConfig.date,
};

export const guestsDependencies: GuestsDependencies = {
  createInitialGuests: createDemoGuests,
  createGuestId,
};
