import type { GuestStatistics } from "../../domain/guests/types";
import type { GuestQuery } from "../../domain/guests/guests";
import { demoActivities } from "../data/demoDashboard";

interface AdminDashboardProps {
  readonly statistics: GuestStatistics;
  readonly dietaryCount: number;
  readonly onGuests: (status: GuestQuery["status"], dietaryOnly?: boolean) => void;
}

export function AdminDashboard({ statistics, dietaryCount, onGuests }: AdminDashboardProps) {
  const { totalGuests, attending, declining, received, pending, responseRate } = statistics;
  const metrics = [
    { label: "Invitati totali", value: totalGuests, status: "all" },
    { label: "Presenti", value: attending, status: "attending" },
    { label: "Assenti", value: declining, status: "declined" },
    { label: "In attesa", value: pending, status: "pending" },
  ] as const;

  return (
    <>
      <div className="admin-page-heading"><h1>Dashboard</h1></div>
      <section className="admin-response-summary" aria-labelledby="response-summary-title">
        <div className="admin-response-rate" role="progressbar" aria-labelledby="response-summary-title" aria-valuenow={responseRate}>
          <svg viewBox="0 0 100 100" aria-hidden="true">
            <circle cx="50" cy="50" r="46" />
            <circle cx="50" cy="50" r="46" pathLength="100" strokeDasharray={`${responseRate} 100`} />
          </svg>
          <span>{responseRate}<small>%</small></span>
        </div>
        <div>
          <h2 id="response-summary-title">Risposte ricevute</h2>
          <p>{received} {received === 1 ? "risposta" : "risposte"} su {totalGuests} {totalGuests === 1 ? "invitato" : "invitati"}</p>
        </div>
      </section>
      <div className="admin-dashboard-grid">
        <section className="admin-panel" aria-label="Riepilogo invitati">
          {metrics.map(metric => (
            <button type="button" className="admin-metric" key={metric.status} onClick={() => onGuests(metric.status)}>
              <span className={metric.status === "all" ? undefined : `admin-attendance admin-attendance-${metric.status}`}>{metric.label}</span>
              <strong>{metric.value}</strong>
            </button>
          ))}
          <button type="button" className="admin-metric" onClick={() => onGuests("all", true)}>
            <span>Con esigenze alimentari</span><strong>{dietaryCount}</strong>
          </button>
        </section>
        <section className="admin-panel" aria-labelledby="recent-activity-title">
          <h2 id="recent-activity-title">Attività recenti</h2>
          <p className="admin-secondary">Esempi di notifiche, indipendenti dalla lista.</p>
          <ul className="admin-activity-list">
            {demoActivities.map(activity => (
              <li key={activity.id}>
                <strong>{activity.title}</strong>
                <span>{activity.when}</span>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </>
  );
}
