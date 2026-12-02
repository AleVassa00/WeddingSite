import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { AdminDialog } from "../AdminDialog";
import { GroupIcon } from "./GroupIcons";
import type { GroupIconKind } from "./GroupIcons";

export interface GroupAction { readonly label: string; readonly icon: GroupIconKind; readonly danger?: boolean; readonly run: () => void }

export function GroupActions({ name, actions }: { readonly name: string; readonly actions: readonly GroupAction[] }) {
  const trigger = useRef<HTMLButtonElement>(null);
  const [position, setPosition] = useState<{ left: number; top: number } | null>(null);
  function locate() {
    const rect = trigger.current?.getBoundingClientRect();
    if (!rect) return;
    const height = 88 + actions.length * 46;
    setPosition({ left: Math.max(12, Math.min(rect.right - 288, window.innerWidth - 300)),
      top: Math.max(12, Math.min(rect.bottom + 6, window.innerHeight - Math.min(height, window.innerHeight - 24) - 12)) });
  }
  useEffect(() => {
    if (!position) return;
    const resize = () => locate();
    window.addEventListener("resize", resize);
    return () => window.removeEventListener("resize", resize);
  });
  return <>
    <button className="admin-context-trigger" ref={trigger} type="button" aria-label={`Azioni per ${name}`} aria-haspopup="dialog" aria-expanded={position !== null}
      onClick={event => { event.currentTarget.focus({ preventScroll: true }); locate(); }}><GroupIcon kind="more" /></button>
    {position && <AdminDialog title={name} className="admin-action-sheet" dismissOnBackdrop onDismiss={() => setPosition(null)}
      style={{ "--menu-left": `${position.left}px`, "--menu-top": `${position.top}px` } as CSSProperties}>
      <div className="admin-context-actions">
        {actions.map((action, index) => <button key={action.label} type="button" data-dialog-focus={index === 0 || undefined} data-destructive={action.danger || undefined}
          onClick={() => { setPosition(null); action.run(); }}><GroupIcon kind={action.icon} /><span>{action.label}</span></button>)}
      </div>
    </AdminDialog>}
  </>;
}
