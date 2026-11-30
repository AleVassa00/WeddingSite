import { adminMoreSection, adminMoreSections } from "../routing";
import { AdminIcon } from "./AdminIcon";
import type { AdminIconName } from "./AdminIcon";

const items: readonly { path: string; label: string; icon: AdminIconName }[] = [
  { path: "/", label: "Home", icon: "home" },
  { path: "/invitati", label: "Invitati", icon: "guests" },
  { path: "/gruppi", label: "Gruppi", icon: "groups" },
  { path: "/inviti", label: "Inviti", icon: "invitation" },
  { path: adminMoreSection.path, label: "Altro", icon: "menu" },
];

interface AdminBottomNavigationProps {
  readonly currentPath: string;
}

export function AdminBottomNavigation({ currentPath }: AdminBottomNavigationProps) {
  const activePath = adminMoreSections.some(section => section.path === currentPath)
    ? adminMoreSection.path
    : currentPath;

  return (
    <nav className="admin-bottom-navigation" aria-label="Navigazione amministrativa mobile">
      {items.map(item => (
        <a
          key={item.path}
          href={`#${item.path}`}
          aria-current={activePath === item.path ? "page" : undefined}
        >
          <span className="admin-bottom-icon"><AdminIcon name={item.icon} /></span>
          <span className="admin-bottom-label">{item.label}</span>
        </a>
      ))}
    </nav>
  );
}
