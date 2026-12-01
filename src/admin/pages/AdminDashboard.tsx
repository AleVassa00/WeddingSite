import type { GuestStatistics } from "../../domain/guests/types";
import { demoActivities } from "../data/demoDashboard";

interface AdminDashboardProps {
  readonly statistics: GuestStatistics;
}

export function AdminDashboard({ statistics }: AdminDashboardProps) {
  const { totalGuests, attending, declining, received, pending, responseRate } = statistics;
  const metrics = [
    { label: "Invitati totali", value: totalGuests, note: "Persone nella lista di esempio" },
    { label: "Presenti", value: attending, note: "Hanno confermato la presenza" },
    { label: "Assenti", value: declining, note: "Hanno declinato l’invito" },
    { label: "In attesa", value: pending, note: "Devono ancora rispondere" },
  ];

  return (
    <>
      <div className="admin-page-heading">
        <h1>Dashboard</h1>
        <p>Il riepilogo delle risposte al vostro invito.</p>
      </div>
      <dl className="admin-metrics">
        {metrics.map(metric => (
          <div className="admin-metric" key={metric.label}>
            <dt>{metric.label}</dt>
            <dd>{metric.value}<span>{metric.note}</span></dd>
          </div>
        ))}
      </dl>
      <div className="admin-dashboard-grid">
        <section className="admin-panel" aria-labelledby="response-summary-title">
          <h2 id="response-summary-title">Risposte ricevute</h2>
          <p className="admin-response-rate">{responseRate}<span>%</span></p>
          <p className="admin-secondary">{received} risposte su {totalGuests} invitati</p>
          <progress className="admin-progress" value={received} max={totalGuests || 1} aria-label="Risposte ricevute" />
          <dl className="admin-response-details">
            <div><dt>Hanno risposto</dt><dd>{received}</dd></div>
            <div><dt>In attesa di risposta</dt><dd>{pending}</dd></div>
          </dl>
        </section>
        <section className="admin-panel" aria-labelledby="recent-activity-title">
          <h2 id="recent-activity-title">Attività recenti</h2>
          <p className="admin-secondary">Una dimostrazione degli aggiornamenti futuri.</p>
          <ul className="admin-activity-list">
            {demoActivities.map(activity => (
              <li key={activity.id}>
                <strong>{activity.title}</strong>
                <p>{activity.detail}</p>
                <span>{activity.when}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
