import { useEffect, useMemo, useRef, useState } from "react";
import { focusPageStart } from "../components/focusPageStart";
import { AdminIcon } from "../components/AdminIcon";
import { guestSortOptions, nextGuestSort, selectAdminGuests } from "../guests/sorting";
import type { GuestListView, GuestSortKey } from "../guests/sorting";
import type { Guest, GuestMutation } from "../../domain/guests/types";
import type { GuestEditOutcome, GuestsController } from "../../application/guests/contracts";
import type { Group } from "../../domain/groups/types";
import { GuestList } from "../components/GuestList";
import { GuestFormDialog } from "../components/GuestFormDialog";
import { GuestDeleteDialog } from "../components/GuestDeleteDialog";
import { guestAttendanceFilters, GuestListOptions, GuestParticipationSelect } from "../components/GuestListOptions";

interface AdminGuestsProps {
  readonly view: GuestListView;
  readonly onView: (view: GuestListView) => void;
  readonly controller: GuestsController;
  readonly groups: readonly Group[];
}

type GuestModal =
  | { mode: "add"; guest: null; initialOutcome: GuestMutation | null }
  | { mode: "edit" | "delete"; guest: Guest; initialOutcome: GuestMutation | null; initialEditOutcome: GuestEditOutcome | null };

const pageSize = 20;

export function AdminGuests({ controller, groups, view, onView }: AdminGuestsProps) {
  const { guests, outcome, saveGuest, deleteGuest } = controller;
  const { query, status, sort, page, dietaryOnly } = view;
  function filter(changes: Partial<GuestListView>) {
    onView({ ...view, ...changes, page: 1 });
  }
  const summary = useRef<HTMLParagraphElement>(null);
  function showPage(next: number) {
    onView({ ...view, page: next });
    focusPageStart(summary.current);
  }
  const [modal, setModal] = useState<GuestModal | null>(null);
  const [optionsSheet, setOptionsSheet] = useState<"filters" | "sort" | null>(null);
  const filterCount = Number(status !== "all") + Number(dietaryOnly);
  const sortLabel = guestSortOptions.find(option => option.sort.key === sort.key && option.sort.direction === sort.direction)!.label;
  const selected = useMemo(() => selectAdminGuests(guests, { query, status, dietaryOnly }, sort), [guests, query, status, sort, dietaryOnly]);
  const totalPages = Math.max(1, Math.ceil(selected.length / pageSize));
  const currentPage = Math.min(page, totalPages);
  const pageStart = (currentPage - 1) * pageSize;
  const shown = selected.slice(pageStart, pageStart + pageSize);
  const currentOutcome = outcome !== modal?.initialOutcome ? outcome : null;
  const currentEditOutcome = modal?.mode === "edit" && controller.editOutcome !== modal.initialEditOutcome ? controller.editOutcome : null;
  const completed = modal?.mode === "edit" ? currentEditOutcome?.kind === "saved" : currentOutcome?.kind === "saved" || currentOutcome?.kind === "removed";
  const activeModal = completed ? null : modal;

  function openModal(mode: "edit" | "delete", guest: Guest) {
    setModal({ mode, guest, initialOutcome: outcome, initialEditOutcome: controller.editOutcome });
  }
  function changeSort(key: GuestSortKey) {
    filter({ sort: nextGuestSort(sort, key) });
  }

  const success = modal?.mode === "edit" ? currentEditOutcome : currentOutcome;
  const [expired, setExpired] = useState<typeof success>(null);
  useEffect(() => {
    if (!completed || !modal) return;
    const timer = window.setTimeout(() => setExpired(success), 5000);
    return () => window.clearTimeout(timer);
  }, [completed, modal, success]);
  const feedback = completed && modal && success !== expired && (success?.kind === "saved" || success?.kind === "removed")
    ? `${success.guest.firstName} ${success.guest.lastName} · ${modal.mode === "edit" ? "Modifiche salvate" : modal.mode === "add" ? "Invitato aggiunto" : "Invitato eliminato"}`
    : "";

  return (
    <div className="admin-invitees">
      <div className="admin-page-heading admin-guests-heading">
        <h1>Invitati</h1>
        <button className="admin-button admin-button-primary" type="button" onClick={() => setModal({ mode: "add", guest: null, initialOutcome: outcome })}>
          <AdminIcon name="plus" /> Aggiungi invitato
        </button>
      </div>
      <p className="admin-guest-feedback" role="status">{feedback}</p>
      <div className="admin-guest-controls">
        <label className="admin-field admin-search" htmlFor="guest-search"><span className="admin-visually-hidden">Cerca per nome o cognome</span><AdminIcon name="search" />
          <input id="guest-search" placeholder="Cerca per nome o cognome" type="search" value={query} autoComplete="off" onChange={event => filter({ query: event.target.value })} />
        </label>
        <div className="admin-guest-filter-desktop"><GuestParticipationSelect id="guest-status" value={status} onChange={value => filter({ status: value })} /></div>
        <label className="admin-dietary-filter admin-guest-filter-desktop">
          <input type="checkbox" checked={dietaryOnly} onChange={event => filter({ dietaryOnly: event.target.checked })} />
          Con esigenze alimentari
        </label>
        <div className="admin-guest-mobile-toolbar">
          <button type="button" className="admin-button" data-active={filterCount > 0} aria-haspopup="dialog" aria-expanded={optionsSheet === "filters"}
            aria-label={filterCount ? `Filtri: ${filterCount} attivi` : "Filtri"} onClick={() => setOptionsSheet("filters")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5h16l-6 7v6l-4 2v-8L4 5Z" /></svg>Filtri
            {filterCount > 0 && <span className="admin-guest-filter-count" aria-hidden="true">{filterCount}</span>}
          </button>
          <button type="button" className="admin-button" aria-haspopup="dialog" aria-expanded={optionsSheet === "sort"} aria-describedby="admin-guest-sort-current" onClick={() => setOptionsSheet("sort")}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 4v16m-4-4 4 4 4-4m4-12v16m-4-12 4-4 4 4" /></svg>Ordina
          </button>
          <span id="admin-guest-sort-current" className="admin-sort-current">{sortLabel}</span>
        </div>
        {filterCount > 0 && <div className="admin-guest-active-filters" aria-label="Filtri attivi">
          {status !== "all" && <span>{guestAttendanceFilters.find(option => option.value === status)!.label}</span>}
          {dietaryOnly && <span>Con esigenze alimentari</span>}
          <button type="button" className="admin-row-action" onClick={() => filter({ status: "all", dietaryOnly: false })}>Azzera filtri</button>
        </div>}
      </div>
      {selected.length > 0 ? (
        <>
          <p className="admin-list-summary" aria-live="polite" tabIndex={-1} ref={summary}>
            {pageStart + 1}–{Math.min(pageStart + pageSize, selected.length)} di {selected.length} {selected.length === 1 ? "invitato" : "invitati"}
          </p>
          <GuestList guests={shown} groupNames={new Map(groups.map(group => [group.id, group.name]))} sort={sort} onSort={changeSort} onEdit={guest => openModal("edit", guest)} onDelete={guest => openModal("delete", guest)} />
          {totalPages > 1 && (
            <nav className="admin-pagination" aria-label="Pagine degli invitati">
              <button className="admin-button" type="button" disabled={currentPage === 1} onClick={() => showPage(currentPage - 1)}>Precedente</button>
              <span>Pagina {currentPage} di {totalPages}</span>
              <button className="admin-button" type="button" disabled={currentPage === totalPages} onClick={() => showPage(currentPage + 1)}>Successiva</button>
            </nav>
          )}
        </>
      ) : (
        <div className="admin-guest-empty" role="status">
          <h2>{guests.length === 0 ? "La lista è ancora vuota" : "Nessun invitato trovato"}</h2>
          <p>{guests.length === 0 ? "Usa Aggiungi invitato per iniziare la lista dimostrativa." : dietaryOnly && (status === "pending" || status === "declined")
            ? "Le esigenze alimentari sono disponibili solo per i presenti. Cambia la partecipazione o azzera i filtri."
            : "Prova un altro nominativo o cambia i filtri."}</p>
        </div>
      )}
      {activeModal?.mode === "delete" && (
        <GuestDeleteDialog guest={activeModal.guest} outcome={currentOutcome} deletionBlock={controller.deletionBlock?.guestId === activeModal.guest.id ? controller.deletionBlock : null} onDelete={deleteGuest} onDismiss={() => setModal(null)} />
      )}
      {activeModal && activeModal.mode !== "delete" && (
        <GuestFormDialog guest={activeModal.guest} outcome={currentOutcome} editOutcome={currentEditOutcome} onSave={saveGuest} onEdit={controller.editGuest} onDismiss={() => setModal(null)} />
      )}
      {optionsSheet && <GuestListOptions mode={optionsSheet} status={status} dietaryOnly={dietaryOnly} sort={sort} onDismiss={() => setOptionsSheet(null)} onApply={value => {
        filter(value);
        setOptionsSheet(null);
      }} />}
    </div>
  );
}
