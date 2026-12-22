import { useMemo, useState } from "react";
import { selectGuests } from "../../../domain/guests/guests";
import type { Guest } from "../../../domain/guests/types";
import type { Invitation, InvitationOverlap, InvitationTransfer } from "../../../domain/invitations/types";
import { invitationDisplayTitles } from "./display";
import { InvitationPagination } from "./InvitationPagination";
import { attendanceLabels } from "../../guestLabels";

export function InvitationRecipients({ guests, invitations, overlaps = [], transfers = [], onTransfer, onRemove }: {
  readonly guests: readonly Guest[]; readonly invitations: readonly Invitation[];
  readonly overlaps?: readonly InvitationOverlap[]; readonly onRemove?: (id: string) => void;
  readonly transfers?: readonly InvitationTransfer[]; readonly onTransfer?: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const filtered = useMemo(() => selectGuests(guests, { query, status: "all", sort: "asc" }), [guests, query]);
  const pages = Math.max(1, Math.ceil(filtered.length / 20));
  const currentPage = Math.min(page, pages);
  const titles = invitationDisplayTitles(invitations);
  const byGuest = new Map(overlaps.map(overlap => [overlap.guestId, overlap.invitationIds.map(id => titles.get(id)).join(", ")]));
  return <div className="admin-invitation-recipients">
    <label className="admin-field">Cerca tra i destinatari
      <input type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} />
    </label>
    <ul className="admin-invitation-people">
      {filtered.slice((currentPage - 1) * 20, currentPage * 20).map(guest => <li key={guest.id}>
        <span><strong>{guest.firstName} {guest.lastName}</strong><small>{attendanceLabels[guest.status]}</small>{byGuest.has(guest.id) && <small className="admin-invitation-conflict">Già in: {byGuest.get(guest.id)}</small>}
          {transfers.some(transfer => transfer.guestId === guest.id) && <small>Trasferimento previsto alla conferma</small>}</span>
        <div className="admin-invitation-person-actions">
          {onTransfer && byGuest.has(guest.id) && <button className="admin-row-action" type="button" aria-pressed={transfers.some(transfer => transfer.guestId === guest.id)} aria-label={`Trasferisci ${guest.firstName} ${guest.lastName}`} onClick={() => onTransfer(guest.id)}>
            {transfers.some(transfer => transfer.guestId === guest.id) ? "Non trasferire" : "Trasferisci"}</button>}
          {onRemove && <button className="admin-row-action" type="button" aria-label={`Escludi ${guest.firstName} ${guest.lastName}`} onClick={() => onRemove(guest.id)}>Escludi</button>}
        </div>
      </li>)}
    </ul>
    {filtered.length === 0 && <p className="admin-invitation-note">Nessun destinatario trovato.</p>}
    <InvitationPagination page={currentPage} pages={pages} onChange={setPage} label="Pagine dei destinatari" />
  </div>;
}
