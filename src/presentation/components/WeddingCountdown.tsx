import { useEffect, useState } from "react";
import { calculateCountdown } from "@/src/domain/wedding/countdown";
import type { EventDate } from "@/src/domain/wedding/types";

interface WeddingCountdownProps {
  readonly startsAt: string;
  readonly date: EventDate;
}

const ceremonyTimeFormatter = new Intl.DateTimeFormat("it-IT", {
  timeZone: "Europe/Rome",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

export function WeddingCountdown({ startsAt, date }: WeddingCountdownProps) {
  const deadline = Date.parse(startsAt);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    let timer: number;

    function schedule() {
      const delay = Math.max(0, Math.min(1000, deadline - Date.now()));
      timer = window.setTimeout(tick, delay);
    }

    function tick() {
      const currentTime = Date.now();
      setNow(currentTime);
      if (currentTime < deadline) schedule();
    }

    schedule();
    return () => window.clearTimeout(timer);
  }, [deadline]);

  const { giorni, ore, minuti, secondi } = calculateCountdown(startsAt, now);
  const remaining = [["Giorni", giorni], ["Ore", ore], ["Minuti", minuti], ["Secondi", secondi]] as const;

  return (
    <section id="giorno" className="wedding-countdown" aria-labelledby="wedding-day-title">
      <div className="countdown-content">
        <header className="countdown-heading">
          <h2 className="eyebrow" id="wedding-day-title">Il nostro giorno</h2>
          <time dateTime={date.iso}>{date.day} {date.monthAndYear}</time>
        </header>
        <div role="timer" aria-live="off" aria-label="Conto alla rovescia alla cerimonia">
          <dl className="countdown-units">
            {remaining.map(([unit, value]) => (
              <div key={unit}>
                <dt>{unit}</dt>
                <dd>{String(value).padStart(2, "0")}</dd>
              </div>
            ))}
          </dl>
        </div>
        <p className="countdown-ceremony">
          Cerimonia alle <time dateTime={startsAt}>{ceremonyTimeFormatter.format(deadline)}</time>
        </p>
      </div>
    </section>
  );
}
