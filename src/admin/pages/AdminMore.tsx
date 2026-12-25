import { adminMoreSections } from "../routing";

export function AdminMore() {
  return (
    <>
      <div className="admin-page-heading"><h1>Altro</h1></div>
      <nav className="admin-more-list" aria-label="Altre sezioni amministrative">
        {adminMoreSections.map(section => (
          <a key={section.path} href={`#${section.path}`}>
            {section.title}<span aria-hidden="true">→</span>
          </a>
        ))}
        <a href="../" target="_blank" rel="noopener noreferrer">Apri partecipazione <span aria-hidden="true">↗</span></a>
      </nav>
    </>
  );
}
