import { useMemo, useState } from "react";
import type { InvitationsController } from "../../application/invitations/contracts";
import type { Guest } from "../../domain/guests/types";
import { invitationKind, isInvitationActive } from "../../domain/invitations/invitations";
import { AdminDialog } from "../components/AdminDialog";
import { AdminIcon } from "../components/AdminIcon";
import { invitationDisplayTitles, invitationSearchKey } from "../components/invitations/display";
import { InvitationRecipients } from "../components/invitations/InvitationRecipients";
import { InvitationPagination } from "../components/invitations/InvitationPagination";
import type { InvitationSharingController } from "../components/invitations/useInvitationSharing";
import { InvitationDemoNotice, InvitationLinkActions, InvitationMessageEditor } from "../components/invitations/InvitationSharing";
import { InvitationLifecycleDialog } from "../components/invitations/InvitationLifecycleDialog";
import { GroupActions } from "../components/groups/GroupActions";
import { invitationResponseProgress } from "../../domain/rsvp/administrative";
import type { InvitationOutcome } from "../../application/invitations/contracts";

export function AdminInvitations({ controller, guests, sharing, onCreate }: {
  readonly controller: InvitationsController; readonly guests: readonly Guest[]; readonly onCreate: () => void;
  readonly sharing: InvitationSharingController;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ readonly id: string; readonly operation: "regenerate" | "revoke"; readonly initialOutcome: InvitationOutcome | null } | null>(null);
  const byGuest = useMemo(() => new Map(guests.map(guest => [guest.id, guest])), [guests]);
  const active = controller.invitations.filter(isInvitationActive);
  const titles = invitationDisplayTitles(controller.invitations);
  const associated = new Set(active.flatMap(invitation => invitation.recipientIds));
  const filtered = controller.invitations.filter(invitation => {
    const words = invitationSearchKey(query).split(/\s+/u);
    const matches = (value: string) => words.every(word => invitationSearchKey(value).includes(word));
    return matches(titles.get(invitation.id)!) || invitation.recipientIds.some(id => {
      const guest = byGuest.get(id); return guest !== undefined && matches(`${guest.firstName} ${guest.lastName}`);
    });
  });
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pages);
  const opened = controller.invitations.find(invitation => invitation.id === openedId);
  const changing = controller.invitations.find(invitation => invitation.id === modal?.id);
  return <>
    <div className="admin-page-heading admin-guests-heading">
      <div><h1>Inviti</h1><p>Le persone che desiderate riunire, invito per invito.</p></div>
      <button className="admin-button admin-button-primary" type="button" onClick={onCreate}>Nuovo invito</button>
    </div>
    <div className="admin-guests-summary admin-invitation-overview" aria-label="Riepilogo inviti">
      <p><strong>{controller.invitations.length}</strong> {controller.invitations.length === 1 ? "invito creato" : "inviti creati"}</p><p><strong>{associated.size}</strong> {associated.size === 1 ? "invitato associato" : "invitati associati"}</p>
      <p><strong>{active.length}</strong> {active.length === 1 ? "invito attivo" : "inviti attivi"}</p>
    </div>
    <InvitationDemoNotice />
    <InvitationMessageEditor sharing={sharing} sampleId={active[0]?.id} />
    <label className="admin-field admin-invitation-search">Cerca inviti o destinatari
      <input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
    </label>
    {filtered.length ? <>
      <p className="admin-list-summary">{(currentPage - 1) * 20 + 1}–{Math.min(currentPage * 20, filtered.length)} di {filtered.length} inviti</p>
      <div className="admin-invitation-cards">
        {filtered.slice((currentPage - 1) * 20, currentPage * 20).map(invitation => { const progress = invitationResponseProgress(invitation.recipientIds, byGuest); return <article className="admin-invitation-card" key={invitation.id}>
          <span className="admin-invitation-emblem"><AdminIcon name="invitation" /></span>
          <div className="admin-invitation-card-content">
            <div className="admin-invitation-card-heading"><div><h2>{titles.get(invitation.id)}</h2>
              <p>{invitation.recipientIds.length} {invitation.recipientIds.length === 1 ? "destinatario" : "destinatari"} <span aria-hidden="true">·</span> {isInvitationActive(invitation) ? invitationKind(invitation) === "individual" ? "Individuale" : "Collettivo" : "Inattivo"}</p>
              <p className="admin-invitation-note">{progress.received} su {progress.total} hanno risposto</p></div>
              {isInvitationActive(invitation) && <GroupActions name={titles.get(invitation.id)!} actions={[
                { label: "Rigenera collegamento", icon: "undo", run: () => setModal({ id: invitation.id, operation: "regenerate", initialOutcome: controller.outcome }) },
                { label: "Revoca invito", icon: "remove", danger: true, run: () => setModal({ id: invitation.id, operation: "revoke", initialOutcome: controller.outcome }) },
              ]} />}
            </div>
            <div className="admin-invitation-card-footer"><InvitationLinkActions id={invitation.id} title={titles.get(invitation.id)!} sharing={sharing} />
              <button className="admin-row-action" type="button" aria-label={`Destinatari di ${titles.get(invitation.id)}`} onClick={() => setOpenedId(invitation.id)}>Destinatari →</button>
            </div>
          </div>
        </article>; })}
      </div>
      <InvitationPagination page={currentPage} pages={pages} onChange={setPage} label="Pagine degli inviti" />
    </> : <div className="admin-invitation-empty">
      <span className="admin-invitation-emblem"><AdminIcon name="invitation" /></span>
      <h2>{controller.invitations.length ? "Nessun invito trovato" : "Ogni invito comincia dalle persone"}</h2>
      <p>{controller.invitations.length ? "Provate un altro titolo o il nome di un destinatario." : "Scegliete singoli invitati, gruppi o una combinazione dei due. Al resto penserà il riepilogo."}</p>
      {!controller.invitations.length && <button className="admin-button" type="button" onClick={onCreate}>Crea il primo invito</button>}
    </div>}
    {opened && <AdminDialog title={titles.get(opened.id)!} onDismiss={() => setOpenedId(null)}>
      <p className="admin-dialog-intro">{opened.recipientIds.length} destinatari · {isInvitationActive(opened) ? invitationKind(opened) === "individual" ? "Individuale" : "Collettivo" : "Inattivo"}</p>
      {!isInvitationActive(opened) && !opened.recipientIds.length && <p className="admin-invitation-note">Tutti i destinatari sono stati trasferiti. L’invito è inattivo e conserva la propria identità.</p>}
      <InvitationRecipients guests={guests.filter(guest => opened.recipientIds.includes(guest.id))} invitations={controller.invitations} />
    </AdminDialog>}
    {modal && changing && <InvitationLifecycleDialog invitation={changing} title={titles.get(changing.id)!} operation={modal.operation}
      controller={controller} initialOutcome={modal.initialOutcome} onBeforeConfirm={sharing.clearFeedback} onDismiss={() => setModal(null)} />}
  </>;
}
