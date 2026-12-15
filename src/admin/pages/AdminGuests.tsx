import { useMemo, useState } from "react";
import { selectGuests } from "../../domain/guests/guests";
import type { GuestQuery } from "../../domain/guests/guests";
import type { Guest, GuestMutation } from "../../domain/guests/types";
import type { GuestsController } from "../../application/guests/contracts";
import type { Group } from "../../domain/groups/types";
import { GuestList } from "../components/GuestList";
import { GuestFormDialog } from "../components/GuestFormDialog";
import { GuestDeleteDialog } from "../components/GuestDeleteDialog";

interface AdminGuestsProps {
  readonly controller: GuestsController;
  readonly groups: readonly Group[];
}

type GuestModal =
  | { mode: "add"; guest: null; initialOutcome: GuestMutation | null }
  | { mode: "edit" | "delete"; guest: Guest; initialOutcome: GuestMutation | null };

const pageSize = 20;

export function AdminGuests({ controller, groups }: AdminGuestsProps) {
  const { guests, outcome, saveGuest, deleteGuest } = controller;
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState<GuestQuery["status"]>("all");
  const [sort, setSort] = useState<GuestQuery["sort"]>("asc");
  const [page, setPage] = useState(1);
  const [modal, setModal] = useState<GuestModal | null>(null);
  const selected = useMemo(() => selectGuests(guests, { query, status, sort }), [guests, query, status, sort]);
  const totalPages = Math.max(1, Math.ceil(selected.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const shown = selected.slice(pageStart, pageStart + pageSize);
  const currentOutcome = outcome !== modal?.initialOutcome ? outcome : null;
  const completed = currentOutcome?.kind === "saved" || currentOutcome?.kind === "removed";
  const activeModal = completed ? null : modal;

  function openModal(mode: "edit" | "delete", guest: Guest) {
    setModal({ mode, guest, initialOutcome: outcome });
  }

  let feedback = "";
  if (outcome?.kind === "saved") feedback = `Salvato ${outcome.guest.firstName} ${outcome.guest.lastName} nella lista dimostrativa.`;
  if (outcome?.kind === "removed") feedback = `Eliminato ${outcome.guest.firstName} ${outcome.guest.lastName} dalla lista dimostrativa.`;

  return (
    <>
      <div className="admin-page-heading admin-guests-heading">
        <div>
          <h1>Invitati</h1>
          <p>La lista dimostrativa delle persone invitate.</p>
        </div>
        <button className="admin-button admin-button-primary" type="button" onClick={() => setModal({ mode: "add", guest: null, initialOutcome: outcome })}>
          Aggiungi invitato
        </button>
      </div>
      <div className="admin-guests-summary">
        <p><strong>{guests.length}</strong> invitati totali</p>
        <p className="admin-guest-feedback" role="status">{feedback}</p>
      </div>
      <div className="admin-guest-controls">
        <label className="admin-field" htmlFor="guest-search">Cerca per nome o cognome
          <input id="guest-search" type="search" value={query} autoComplete="off" onChange={event => { setQuery(event.target.value); setPage(1); }} />
        </label>
        <label className="admin-field" htmlFor="guest-status">Partecipazione
          <select id="guest-status" value={status} onChange={event => { setStatus(event.target.value as GuestQuery["status"]); setPage(1); }}>
            <option value="all">Tutti</option>
            <option value="attending">Presenti</option>
            <option value="declined">Assenti</option>
            <option value="pending">In attesa</option>
          </select>
        </label>
        <label className="admin-field" htmlFor="guest-sort">Ordina per cognome
          <select id="guest-sort" value={sort} onChange={event => { setSort(event.target.value as GuestQuery["sort"]); setPage(1); }}>
            <option value="asc">A–Z</option><option value="desc">Z–A</option>
          </select>
        </label>
      </div>
      {selected.length > 0 ? (
        <>
          <p className="admin-list-summary" aria-live="polite">
            {pageStart + 1}–{Math.min(pageStart + pageSize, selected.length)} di {selected.length} invitati
          </p>
          <GuestList guests={shown} groupNames={new Map(groups.map(group => [group.id, group.name]))} onEdit={guest => openModal("edit", guest)} onDelete={guest => openModal("delete", guest)} />
          {totalPages > 1 && (
            <nav className="admin-pagination" aria-label="Pagine degli invitati">
              <button className="admin-button" type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Precedente</button>
              <span>Pagina {currentPage} di {totalPages}</span>
              <button className="admin-button" type="button" disabled={currentPage === totalPages} onClick={() => setPage(currentPage + 1)}>Successiva</button>
            </nav>
          )}
        </>
      ) : (
        <div className="admin-guest-empty" role="status">
          <h2>{guests.length === 0 ? "La lista è ancora vuota" : "Nessun invitato trovato"}</h2>
          <p>{guests.length === 0 ? "Usa Aggiungi invitato per iniziare la lista dimostrativa." : "Prova un altro nominativo o cambia il filtro della partecipazione."}</p>
        </div>
      )}
      {activeModal?.mode === "delete" && (
        <GuestDeleteDialog guest={activeModal.guest} outcome={currentOutcome} deletionBlock={controller.deletionBlock?.guestId === activeModal.guest.id ? controller.deletionBlock : null} onDelete={deleteGuest} onDismiss={() => setModal(null)} />
      )}
      {activeModal && activeModal.mode !== "delete" && (
        <GuestFormDialog guest={activeModal.guest} outcome={currentOutcome} onSave={saveGuest} onDismiss={() => setModal(null)} />
      )}
    </>
  );
}
