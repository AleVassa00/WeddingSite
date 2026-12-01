import { useEffect, useRef } from "react";
import { AdminLayout } from "./components/AdminLayout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AdminPlaceholder } from "./pages/AdminPlaceholder";
import { AdminMore } from "./pages/AdminMore";
import { adminMoreSection, adminSections, useAdminRoute } from "./routing";
import { useGuests } from "../application/guests/useGuests";
import type { GuestsDependencies } from "../application/guests/contracts";
import type { AdminIdentity } from "./identity";
import { getGuestStatistics } from "../domain/guests/guests";
import { AdminGuests } from "./pages/AdminGuests";

interface AdminAppProps {
  readonly identity: AdminIdentity;
  readonly guestDependencies: GuestsDependencies;
}

export function AdminApp({ identity, guestDependencies }: AdminAppProps) {
  const path = useAdminRoute();
  const guests = useGuests(guestDependencies);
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
        <AdminGuests controller={guests} />
      ) : section?.path === adminMoreSection.path ? (
        <AdminMore />
      ) : (
        <AdminPlaceholder
          title={section?.title ?? "Pagina non disponibile"}
          description={section?.description ?? "Scegli una delle sezioni nel menu per continuare."}
        />
      )}
    </AdminLayout>
  );
}
