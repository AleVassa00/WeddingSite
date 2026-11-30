import { adminSections } from "../routing";

interface AdminNavigationProps {
  readonly currentPath: string;
}

export function AdminNavigation({ currentPath }: AdminNavigationProps) {
  return (
    <nav className="admin-navigation" aria-label="Sezioni amministrative">
      {adminSections.map(section => (
        <a
          key={section.path}
          href={`#${section.path}`}
          aria-current={currentPath === section.path ? "page" : undefined}
        >
          {section.title}
        </a>
      ))}
    </nav>
  );
}
