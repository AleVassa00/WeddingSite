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

interface AdminAppProps {
  readonly identity: AdminIdentity;
  readonly organizationDependencies: OrganizationDependencies;
}

export function AdminApp({ identity, organizationDependencies }: AdminAppProps) {
  const path = useAdminRoute();
  const { guests, groups, invitations } = useOrganization(organizationDependencies);
  const [invitationDraft, setInvitationDraft] = useState<{ readonly groupId: string | null } | null>(null);
  const invitationCreated = useCallback(() => {
    setInvitationDraft(null);
    window.location.hash = "/inviti";
    requestAnimationFrame(() => document.getElementById("admin-content")?.focus());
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
        <AdminInvitations controller={invitations} guests={guests.guests} onCreate={() => setInvitationDraft({ groupId: null })} />
      ) : section?.path === adminMoreSection.path ? (
        <AdminMore />
      ) : (
        <AdminPlaceholder
          title={section?.title ?? "Pagina non disponibile"}
          description={section?.description ?? "Scegli una delle sezioni nel menu per continuare."}
        />
      )}
      {invitationDraft && <InvitationCreateDialog controller={invitations} guests={guests.guests} groups={groups.groups} order={groups.order}
        initialGroupId={invitationDraft.groupId} onDismiss={() => setInvitationDraft(null)} onCreated={invitationCreated} />}
    </AdminLayout>
  );
}
