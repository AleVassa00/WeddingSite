import { AdminIcon } from "./AdminIcon";
import { adminSidebarSections, returnToSectionStart } from "../routing";

interface AdminNavigationProps {
  readonly currentPath: string;
}

export function AdminNavigation({ currentPath }: AdminNavigationProps) {
  return (
    <nav className="admin-navigation" aria-label="Sezioni amministrative">
      {adminSidebarSections.map(section => (
        <a
          key={section.path}
          href={`#${section.path}`}
          onClick={returnToSectionStart}
          aria-current={currentPath === section.path ? "page" : undefined}
        >
          <AdminIcon name={section.icon} />{section.title}
        </a>
      ))}
    </nav>
  );
}
