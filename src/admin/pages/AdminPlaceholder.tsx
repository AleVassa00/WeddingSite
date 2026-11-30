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
        <h2 id="placeholder-title">Funzionalità in preparazione</h2>
        <p>Questa pagina ospiterà gli strumenti di gestione nelle prossime fasi.</p>
        <a className="admin-text-link" href="#/">Torna alla Dashboard <span aria-hidden="true">→</span></a>
      </section>
    </>
  );
}
