import { useEffect, useRef } from "react";
import { AdminLayout } from "./components/AdminLayout";
import { AdminDashboard } from "./pages/AdminDashboard";
import { AdminPlaceholder } from "./pages/AdminPlaceholder";
import { AdminMore } from "./pages/AdminMore";
import { adminMoreSection, adminSections, useAdminRoute } from "./routing";

export function AdminApp() {
  const path = useAdminRoute();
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
    <AdminLayout currentPath={path} contentRef={contentRef}>
      {section?.path === "/" ? (
        <AdminDashboard />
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
