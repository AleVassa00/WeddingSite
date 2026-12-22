import type { InvitationSharingConfig } from "../application/invitations/sharing";
import { weddingConfig } from "../config/wedding.config";
import { invitationSharingConfig } from "../config/invitation-sharing.config";

export function createInvitationSharingConfig(adminPageUrl: string): InvitationSharingConfig {
  return {
    publicBaseUrl: invitationSharingConfig.publicBaseUrl ?? new URL("../", adminPageUrl).href,
    coupleNames: `${weddingConfig.couple.firstPartner} e ${weddingConfig.couple.secondPartner}`,
    initialIntroduction: invitationSharingConfig.introduction,
  };
}
