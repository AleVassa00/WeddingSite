export function InvitationPagination({ page, pages, onChange, label }: {
  readonly page: number; readonly pages: number; readonly onChange: (page: number) => void; readonly label: string;
}) {
  if (pages <= 1) return null;
  return <nav className="admin-pagination" aria-label={label}>
    <button className="admin-button" type="button" disabled={page === 1} onClick={() => onChange(page - 1)}>Precedente</button>
    <span>{page} / {pages}</span>
    <button className="admin-button" type="button" disabled={page === pages} onClick={() => onChange(page + 1)}>Successiva</button>
  </nav>;
}
