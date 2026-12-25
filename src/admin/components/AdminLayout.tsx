import type { ReactNode, Ref } from "react";
import type { AdminIdentity } from "../identity";
import { Monogram } from "../../shared/ui/Monogram";
import { AdminNavigation } from "./AdminNavigation";
import { AdminBottomNavigation } from "./AdminBottomNavigation";
import { AdminIcon } from "./AdminIcon";

interface AdminLayoutProps {
  readonly identity: AdminIdentity;
  readonly currentPath: string;
  readonly contentRef: Ref<HTMLElement>;
  readonly children: ReactNode;
}

export function AdminLayout({ currentPath, contentRef, children, identity }: AdminLayoutProps) {
  const { couple, date } = identity;

  return (
    <div className="admin-app">
      <a className="admin-skip" href="#admin-content" onClick={event => {
        event.preventDefault();
        document.getElementById("admin-content")?.focus();
      }}>
        Vai al contenuto
      </a>
      <header className="admin-header">
        <a className="admin-identity" aria-label={`Dashboard di ${couple.firstPartner} e ${couple.secondPartner}`} href="#/">
          <div className="admin-brand-mark" aria-hidden="true">
            <Monogram couple={couple} />
          </div>
          <strong>{couple.firstPartner} &amp; {couple.secondPartner}</strong>
          {date && <time dateTime={date.iso}>{date.day} {date.monthAndYear}</time>}
        </a>
        <div className="admin-header-actions">
          <a className="admin-notifications" href="#/notifiche" aria-label="Notifiche" aria-current={currentPath === "/notifiche" ? "page" : undefined}>
            <span className="admin-notifications-icon"><AdminIcon name="bell" /></span>
            <span className="admin-notification-dot" hidden aria-hidden="true" />
          </a>
          <a className="admin-invitation-link" href="../" target="_blank" rel="noopener noreferrer">Apri partecipazione <span aria-hidden="true">↗</span></a>
        </div>
      </header>
      <aside className="admin-sidebar">
        <AdminNavigation currentPath={currentPath} />
      </aside>
      <main className="admin-main" id="admin-content" ref={contentRef} tabIndex={-1}>
        <div className="admin-demo-notice">
          <strong>Demo</strong> Le modifiche si perdono al ricaricamento.
        </div>
        {children}
      </main>
      <AdminBottomNavigation currentPath={currentPath} />
    </div>
  );
}
