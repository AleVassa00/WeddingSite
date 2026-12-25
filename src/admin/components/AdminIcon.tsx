export type AdminIconName = "home" | "guests" | "groups" | "invitation" | "menu" | "bell" | "settings" | "search" | "plus";

const paths: Record<AdminIconName, string> = {
  settings: "M10 3h4l.6 2.4 2 .9 2.2-1.1 2 3.5-1.9 1.7v3.2l1.9 1.7-2 3.5-2.2-1.1-2 .9L14 21h-4l-.6-2.4-2-.9-2.2 1.1-2-3.5 1.9-1.7v-3.2L3.2 8.7l2-3.5 2.2 1.1 2-.9ZM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0ZM15 15l6 6",
  plus: "M12 5v14M5 12h14",
  home: "M3 10.5 12 3l9 7.5M5 9v12h5v-7h4v7h5V9",
  guests: "M15 21v-2a5 5 0 0 0-10 0v2M14 4a3.5 3.5 0 0 1 0 7M21 21v-2a5 5 0 0 0-4-4.9M13.5 7.5a3.5 3.5 0 1 0-7 0 3.5 3.5 0 0 0 7 0",
  groups: "M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4",
  invitation: "M3 5h18v14H3zM3 6l9 7 9-7",
  menu: "M4 6h16M4 12h16M4 18h16",
  bell: "M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4",
};

interface AdminIconProps {
  readonly name: AdminIconName;
}

export function AdminIcon({ name }: AdminIconProps) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      <path d={paths[name]} />
    </svg>
  );
}
