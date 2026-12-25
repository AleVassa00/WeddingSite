import { useMemo, useRef, useState } from "react";
import { focusPageStart } from "../components/focusPageStart";
import type { InvitationsController } from "../../application/invitations/contracts";
import type { Guest } from "../../domain/guests/types";
import { invitationKind, isInvitationActive } from "../../domain/invitations/invitations";
import { AdminDialog } from "../components/AdminDialog";
import { AdminIcon } from "../components/AdminIcon";
import { invitationDisplayTitles, invitationSearchKey, recipientLabels } from "../components/invitations/display";
import type { Group } from "../../domain/groups/types";
import { InvitationRecipients } from "../components/invitations/InvitationRecipients";
import { InvitationPagination } from "../components/invitations/InvitationPagination";
import type { InvitationSharingController } from "../components/invitations/useInvitationSharing";
import { InvitationDemoNotice, InvitationLinkActions, InvitationMessageEditor } from "../components/invitations/InvitationSharing";
import { InvitationLifecycleDialog } from "../components/invitations/InvitationLifecycleDialog";
import { GroupActions } from "../components/groups/GroupActions";
import { invitationResponseProgress } from "../../domain/rsvp/administrative";
import type { InvitationOutcome } from "../../application/invitations/contracts";

function progressLabel({ total, received }: ReturnType<typeof invitationResponseProgress>) {
  if (!total) return "Destinatari trasferiti";
  if (total === 1) return received ? "Risposta ricevuta" : "In attesa di risposta";
  return `${received} su ${total} hanno risposto`;
}

export function AdminInvitations({ view, onView, controller, guests, groups, sharing, onCreate }: {
  readonly view: { query: string; page: number };
  readonly onView: (view: { query: string; page: number }) => void;
  readonly groups: readonly Group[];
  readonly controller: InvitationsController; readonly guests: readonly Guest[]; readonly onCreate: () => void;
  readonly sharing: InvitationSharingController;
}) {
  const { query, page } = view;
  const summary = useRef<HTMLParagraphElement>(null);
  const [openedId, setOpenedId] = useState<string | null>(null);
  const [modal, setModal] = useState<{ readonly id: string; readonly operation: "regenerate" | "revoke"; readonly initialOutcome: InvitationOutcome | null } | null>(null);
  const byGuest = useMemo(() => new Map(guests.map(guest => [guest.id, guest])), [guests]);
  const active = controller.invitations.filter(isInvitationActive);
  const titles = invitationDisplayTitles(controller.invitations);
  const associated = new Set(active.flatMap(invitation => invitation.recipientIds));
  const words = invitationSearchKey(query).split(/\s+/u);
  const matches = (value: string) => {
    const key = invitationSearchKey(value);
    return words.every(word => key.includes(word));
  };
  const filtered = !query.trim() ? controller.invitations : controller.invitations.filter(invitation => {
    return matches(titles.get(invitation.id)!) || invitation.recipientIds.some(id => {
      const guest = byGuest.get(id); return guest !== undefined && matches(`${guest.firstName} ${guest.lastName}`);
    });
  });
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pages);
  const opened = controller.invitations.find(invitation => invitation.id === openedId);
  const changing = controller.invitations.find(invitation => invitation.id === modal?.id);
  const createButton = <button className="admin-button admin-button-primary" type="button" onClick={onCreate}><AdminIcon name="plus" /> Nuovo invito</button>;
  return <>
    <div className="admin-page-heading admin-guests-heading">
      <h1>Inviti</h1>
      {controller.invitations.length > 0 && createButton}
    </div>
    {controller.invitations.length > 0 && <div className="admin-guests-summary admin-invitation-overview" aria-label="Riepilogo inviti">
      <p><strong>{controller.invitations.length}</strong> {controller.invitations.length === 1 ? "invito creato" : "inviti creati"}</p><p><strong>{associated.size}</strong> {associated.size === 1 ? "invitato associato" : "invitati associati"}</p>
      <p><strong>{active.length}</strong> {active.length === 1 ? "invito attivo" : "inviti attivi"}</p>
    </div>}
    <InvitationDemoNotice />
    {controller.invitations.length > 0 && <label className="admin-field admin-search admin-invitation-search"><span className="admin-visually-hidden">Cerca inviti o destinatari</span><AdminIcon name="search" />
      <input type="search" placeholder="Cerca inviti o destinatari" value={query} onChange={event => { onView({ query: event.target.value, page: 1 }); }} />
    </label>}
    {controller.invitations.length > 0 && <InvitationMessageEditor sharing={sharing} sampleId={active[0]?.id} />}
    {filtered.length ? <>
      <p className="admin-list-summary" ref={summary} tabIndex={-1} aria-live="polite">{(currentPage - 1) * 20 + 1}–{Math.min(currentPage * 20, filtered.length)} di {filtered.length} {filtered.length === 1 ? "invito" : "inviti"}</p>
      <div className="admin-invitation-cards">
        {filtered.slice((currentPage - 1) * 20, currentPage * 20).map(invitation => { const progress = invitationResponseProgress(invitation.recipientIds, byGuest); return <article className="admin-invitation-card" key={invitation.id}>
          <div className="admin-invitation-card-content">
            <div className="admin-invitation-card-heading"><div><h2>{titles.get(invitation.id)}</h2>
              <p>{invitation.recipientIds.length} {invitation.recipientIds.length === 1 ? "destinatario" : "destinatari"} <span aria-hidden="true">·</span> {isInvitationActive(invitation) ? invitationKind(invitation) === "individual" ? "Individuale" : "Collettivo" : "Inattivo"}</p>
              <p className="admin-invitation-note">{progressLabel(progress)}</p></div>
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
      <InvitationPagination page={currentPage} pages={pages} onChange={next => { onView({ query, page: next }); focusPageStart(summary.current); }} label="Pagine degli inviti" />
    </> : <div className="admin-invitation-empty" role="status">
      <span className="admin-invitation-emblem"><AdminIcon name="invitation" /></span>
      <h2>{controller.invitations.length ? "Nessun invito trovato" : "Ogni invito comincia dalle persone"}</h2>
      <p>{controller.invitations.length ? "Prova un altro titolo o il nome di un destinatario." : "Seleziona persone o gruppi. Potrai scegliere tra un unico invito e più inviti individuali."}</p>
      {!controller.invitations.length && createButton}
    </div>}
    {!controller.invitations.length && <InvitationMessageEditor sharing={sharing} />}
    {opened && <AdminDialog title={titles.get(opened.id)!} onDismiss={() => setOpenedId(null)}>
      <p className="admin-dialog-intro">{opened.recipientIds.length} {opened.recipientIds.length === 1 ? "destinatario" : "destinatari"} · {isInvitationActive(opened) ? invitationKind(opened) === "individual" ? "Individuale" : "Collettivo" : "Inattivo"}</p>
      {!isInvitationActive(opened) && !opened.recipientIds.length && <p className="admin-invitation-note">Tutti i destinatari sono stati trasferiti. L’invito è inattivo e conserva la propria identità.</p>}
      {opened.recipientIds.length > 0 && <InvitationRecipients guests={opened.recipientIds.map(id => byGuest.get(id)!)} labels={recipientLabels(guests, groups)} invitations={controller.invitations} />}
    </AdminDialog>}
    {modal && changing && <InvitationLifecycleDialog invitation={changing} title={titles.get(changing.id)!} operation={modal.operation}
      controller={controller} initialOutcome={modal.initialOutcome} onBeforeConfirm={sharing.clearFeedback} onDismiss={() => setModal(null)} />}
  </>;
}
