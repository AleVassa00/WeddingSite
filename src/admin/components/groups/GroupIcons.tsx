import { memo } from "react";

export type GroupIconKind = "folder" | "person" | "grip" | "more" | "folder-open" | "folder-plus" | "person-plus" | "invitation" | "edit" | "move" | "trash" | "remove" | "chevron" | "check" | "undo";
// The drag profiler identified repeated SVG creation as the main UI hotspot.
// Icons depend only on kind; colour and state continue to inherit from CSS.
export const GroupIcon = memo(function GroupIcon({ kind = "folder" }: { readonly kind?: GroupIconKind }) {
  return <svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    {kind === "folder" && <path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />}
    {kind === "person" && <><circle cx="12" cy="8" r="3" /><path d="M5 21v-2a7 7 0 0 1 14 0v2" /></>}
    {kind === "grip" && <>{[7,12,17].flatMap(y => [9,15].map(x => <circle key={`${x}-${y}`} cx={x} cy={y} r="1" fill="currentColor" stroke="none" />))}</>}
    {kind === "more" && <>{[5,12,19].map(x => <circle key={x} cx={x} cy="12" r="1.4" fill="currentColor" stroke="none" />)}</>}
    {kind === "folder-open" && <><path d="M3 9V6a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2" /><path d="M3 10h18l-3 10H5L3 10Z" /></>}
    {kind === "folder-plus" && <><path d="M3 7a2 2 0 0 1 2-2h5l2 3h7a2 2 0 0 1 2 2v10H3V7Z" /><path d="M12 11v6m-3-3h6" /></>}
    {kind === "person-plus" && <><circle cx="9" cy="7" r="3" /><path d="M3 20v-2a6 6 0 0 1 12 0v2m4-11v8m-4-4h8" /></>}
    {kind === "invitation" && <path d="M3 5h18v14H3V5Zm0 1 9 7 9-7" />}
    {kind === "edit" && <><path d="m4 16 11-11 4 4L8 20H4v-4Zm9-9 4 4" /></>}
    {kind === "move" && <path d="M12 3v18M3 12h18M8 7l4-4 4 4M8 17l4 4 4-4M7 8l-4 4 4 4m10-8 4 4-4 4" />}
    {kind === "trash" && <><path d="M4 7h16M9 7V4h6v3m-9 0 1 14h10l1-14M10 10v7m4-7v7" /></>}
    {kind === "remove" && <path d="M14 4h6v16h-6M4 12h12m-8-4-4 4 4 4" />}
    {kind === "chevron" && <path d="m6 9 6 6 6-6" />}
    {kind === "check" && <path d="m5 12 4 4L19 6" />}
    {kind === "undo" && <path d="M4 10h10a6 6 0 0 1 0 12M4 10l5-5m-5 5 5 5" />}
  </svg>;
});
