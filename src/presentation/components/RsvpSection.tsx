import type { RsvpContent } from "@/src/domain/wedding/types";

interface RsvpSectionProps {
  readonly content: RsvpContent;
}

const deadlineFormatter = new Intl.DateTimeFormat("it-IT", {
  dateStyle: "long",
  timeZone: "UTC",
});

export function RsvpSection({ content }: RsvpSectionProps) {
  const deadline = deadlineFormatter.format(new Date(`${content.deadline}T00:00:00Z`));

  return (
    <section className="rsvp" id="rsvp" aria-labelledby="rsvp-title">
      <div className="rsvp-layout">
        <header className="rsvp-heading">
          <p className="eyebrow">{content.eyebrow}</p>
          <h2 className="section-title" id="rsvp-title">{content.title}</h2>
        </header>
        <div className="rsvp-content">
          <p className="rsvp-intro">
            {content.intro} {content.deadlinePrefix}{" "}
            <time dateTime={content.deadline}>{deadline}</time>.
          </p>
          <div className="rsvp-response">
            <button
              className="rsvp-action"
              type="button"
              disabled
              aria-describedby="rsvp-availability"
            >
              {content.actionLabel}
              <span aria-hidden="true">→</span>
            </button>
            <p className="rsvp-availability" id="rsvp-availability">
              {content.availabilityMessage}
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}
