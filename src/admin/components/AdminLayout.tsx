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
        <a className="admin-identity" href="#/">
          <div className="admin-brand-mark" aria-hidden="true">
            <Monogram couple={couple} />
          </div>
          <span className="admin-wordmark">Area amministrativa</span>
          <strong>{couple.firstPartner} &amp; {couple.secondPartner}</strong>
          {date && <time dateTime={date.iso}>{date.day} {date.monthAndYear}</time>}
        </a>
        <div className="admin-header-actions">
          <a className="admin-notifications" href="#/notifiche" aria-label="Notifiche">
            <span className="admin-notifications-icon"><AdminIcon name="bell" /></span>
            <span className="admin-notification-dot" hidden aria-hidden="true" />
          </a>
          <a className="admin-invitation-link" href="/">Apri partecipazione <span aria-hidden="true">↗</span></a>
        </div>
      </header>
      <aside className="admin-sidebar">
        <p className="admin-navigation-label">Organizzazione</p>
        <AdminNavigation currentPath={currentPath} />
      </aside>
      <main className="admin-main" id="admin-content" ref={contentRef} tabIndex={-1}>
        <div className="admin-demo-notice">
          <strong>Anteprima dimostrativa</strong>
          <p>Dati di esempio. Le modifiche sono temporanee e si azzerano ricaricando la pagina.</p>
        </div>
        {children}
      </main>
      <AdminBottomNavigation currentPath={currentPath} />
    </div>
  );
}
