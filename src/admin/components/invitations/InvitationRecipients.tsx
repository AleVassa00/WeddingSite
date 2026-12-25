import { useMemo, useRef, useState } from "react";
import { focusPageStart } from "../focusPageStart";
import { selectGuests } from "../../../domain/guests/guests";
import type { Guest } from "../../../domain/guests/types";
import type { Invitation, InvitationOverlap, InvitationTransfer } from "../../../domain/invitations/types";
import { invitationDisplayTitles } from "./display";
import { InvitationPagination } from "./InvitationPagination";
import { attendanceLabels } from "../../guestLabels";

export function InvitationRecipients({ guests, labels, invitations, overlaps = [], transfers = [], onTransfer, onRemove }: {
  readonly labels: ReadonlyMap<string, string>;
  readonly guests: readonly Guest[]; readonly invitations: readonly Invitation[];
  readonly overlaps?: readonly InvitationOverlap[]; readonly onRemove?: (id: string) => void;
  readonly transfers?: readonly InvitationTransfer[]; readonly onTransfer?: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const list = useRef<HTMLUListElement>(null);
  const filtered = useMemo(() => selectGuests(guests, { query, status: "all", sort: "asc" }), [guests, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pages);
  const titles = invitationDisplayTitles(invitations);
  const transferring = new Set(transfers.map(item => item.guestId));
  const byGuest = new Map(overlaps.map(overlap => [overlap.guestId, overlap.invitationIds.map(id => titles.get(id)).join(", ")]));
  return <div className="admin-invitation-recipients">
    {(!onRemove || guests.length > 5 || query) && <label className="admin-field">Cerca tra i destinatari
      <input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
    </label>}
    <ul className="admin-invitation-people" tabIndex={-1} ref={list} aria-label={`Destinatari, pagina ${currentPage} di ${pages}`}>
      {filtered.slice((currentPage - 1) * 20, currentPage * 20).map(guest => <li key={guest.id}>
        <span><strong>{labels.get(guest.id)}</strong><small>{attendanceLabels[guest.status]}</small>{byGuest.has(guest.id) && <small className="admin-invitation-conflict">Già in: {byGuest.get(guest.id)}</small>}
          {transferring.has(guest.id) && <small>Trasferimento previsto alla conferma</small>}</span>
        <div className="admin-invitation-person-actions">
          {onTransfer && byGuest.has(guest.id) && <button className="admin-row-action" type="button" aria-pressed={transferring.has(guest.id)} aria-label={`Trasferisci ${labels.get(guest.id)}`} onClick={() => onTransfer(guest.id)}>
            {transferring.has(guest.id) ? "Non trasferire" : "Trasferisci"}</button>}
          {onRemove && <button className="admin-row-action" type="button" aria-label={`Escludi ${labels.get(guest.id)}`} onClick={() => onRemove(guest.id)}>Escludi</button>}
        </div>
      </li>)}
    </ul>
    {filtered.length === 0 && <p className="admin-invitation-note">Nessun destinatario trovato.</p>}
    <InvitationPagination page={currentPage} pages={pages} onChange={next => { setPage(next); focusPageStart(list.current); }} label="Pagine dei destinatari" />
  </div>;
}
