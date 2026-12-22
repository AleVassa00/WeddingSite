import type { OrganizationDependencies } from "../application/groups/contracts";
import type { AdminIdentity } from "../admin/identity";
import { createDemoGuests } from "../admin/data/demoGuests";
import { createDemoGroups, withDemoMembership } from "../admin/data/demoGroups";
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

export const organizationDependencies: OrganizationDependencies = {
  createResponseTimestamp: () => new Date().toISOString(),
  createInitialGuests: () => withDemoMembership(createDemoGuests()),
  createGuestId,
  createInitialGroups: createDemoGroups,
  createGroupId: () => `group-${createGuestId()}`,
  createInitialInvitations: () => [],
  createInvitationId: () => `invitation-${createGuestId()}`,
};
