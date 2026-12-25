import { adminMoreSection, adminMoreSections, adminSections, returnToSectionStart } from "../routing";
import { AdminIcon } from "./AdminIcon";

const items = [
  ...adminSections.filter(section => section.path !== "/notifiche" && section.path !== "/impostazioni"),
  { ...adminMoreSection, icon: "menu" },
] as const;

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
          onClick={returnToSectionStart}
          aria-current={activePath === item.path ? "page" : undefined}
        >
          <span className="admin-bottom-icon"><AdminIcon name={item.icon} /></span>
          <span className="admin-bottom-label">{item.path === "/" ? "Home" : item.title}</span>
        </a>
      ))}
    </nav>
  );
}
