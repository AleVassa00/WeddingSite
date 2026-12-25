interface AdminPlaceholderProps {
  readonly title: string;
  readonly description: string;
}

export function AdminPlaceholder({ title, description }: AdminPlaceholderProps) {
  return (
    <>
      <div className="admin-page-heading">
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      <section className="admin-panel admin-placeholder" aria-labelledby="placeholder-title">
        <span className="admin-placeholder-rule" aria-hidden="true" />
        <h2 id="placeholder-title">{title === "Pagina non disponibile" ? "Sezione sconosciuta" : "Funzionalità in preparazione"}</h2>
        <a className="admin-text-link" href="#/">Torna alla Dashboard <span aria-hidden="true">→</span></a>
      </section>
    </>
  );
}
