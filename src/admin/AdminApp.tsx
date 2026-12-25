import { useCallback, useEffect, useRef, useState } from "react";
import { AdminLayout } from "./components/AdminLayout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AdminPlaceholder } from "./pages/AdminPlaceholder";
import { AdminMore } from "./pages/AdminMore";
import { adminMoreSection, adminSections, useAdminRoute } from "./routing";
import { useOrganization } from "../application/groups/useOrganization";
import type { OrganizationDependencies } from "../application/groups/contracts";
import type { AdminIdentity } from "./identity";
import { getGuestStatistics } from "../domain/guests/guests";
import { AdminGuests } from "./pages/AdminGuests";
import { AdminGroups } from "./pages/AdminGroups";
import { AdminInvitations } from "./pages/AdminInvitations";
import { InvitationCreateDialog } from "./components/invitations/InvitationCreateDialog";
import type { InvitationSharingConfig } from "../application/invitations/sharing";
import { useInvitationSharing } from "./components/invitations/useInvitationSharing";
import { InvitationFeedback } from "./components/invitations/InvitationSharing";

interface AdminAppProps {
  readonly identity: AdminIdentity;
  readonly organizationDependencies: OrganizationDependencies;
  readonly sharingConfig: InvitationSharingConfig;
}

export function AdminApp({ identity, organizationDependencies, sharingConfig }: AdminAppProps) {
  const path = useAdminRoute();
  const { guests, groups, invitations } = useOrganization(organizationDependencies);
  const [invitationDraft, setInvitationDraft] = useState<{ readonly groupId: string | null; readonly createdIds?: readonly string[] } | null>(null);
  const sharing = useInvitationSharing(invitations, sharingConfig, invitationDraft ? "creation" : path);
  const invitationCreated = useCallback((ids: readonly string[]) => {
    setInvitationDraft(previous => previous ? { ...previous, createdIds: ids } : previous);
  }, []);
  const section = path === adminMoreSection.path
    ? adminMoreSection
    : adminSections.find(item => item.path === path);
  const contentRef = useRef<HTMLElement>(null);
  const previousPath = useRef(path);

  useEffect(() => {
    document.title = `${section?.title ?? "Pagina non disponibile"} — WeddingSite · Anteprima`;
    if (previousPath.current !== path) {
      contentRef.current?.focus();
      previousPath.current = path;
    }
  }, [path, section]);

  return (
    <AdminLayout currentPath={path} contentRef={contentRef} identity={identity}>
      {section?.path === "/" ? (
        <AdminDashboard statistics={getGuestStatistics(guests.guests)} />
      ) : section?.path === "/invitati" ? (
        <AdminGuests controller={guests} groups={groups.groups} />
      ) : section?.path === "/gruppi" ? (
        <AdminGroups controller={groups} onCreateInvitation={groupId => setInvitationDraft({ groupId })} />
      ) : section?.path === "/inviti" ? (
        <AdminInvitations controller={invitations} guests={guests.guests} sharing={invitationDraft ? { ...sharing, fallbackId: null } : sharing} onCreate={() => setInvitationDraft({ groupId: null })} />
      ) : section?.path === adminMoreSection.path ? (
        <AdminMore />
      ) : (
        <AdminPlaceholder
          title={section?.title ?? "Pagina non disponibile"}
          description={section?.description ?? "Scegli una delle sezioni nel menu per continuare."}
        />
      )}
      {invitationDraft && <InvitationCreateDialog controller={invitations} guests={guests.guests} groups={groups.groups} order={groups.order}
        initialGroupId={invitationDraft.groupId} createdIds={invitationDraft.createdIds} sharing={sharing} onDismiss={() => setInvitationDraft(null)} onCreated={invitationCreated} />}
      {!invitationDraft && <InvitationFeedback feedback={sharing.feedback} outcome={invitations.outcome} />}
    </AdminLayout>
  );
}
