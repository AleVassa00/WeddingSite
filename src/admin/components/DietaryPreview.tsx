import { useEffect, useId, useRef, useState } from "react";

export function DietaryPreview({ text, guestName }: { readonly text: string; readonly guestName: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const measureRef = useRef<HTMLSpanElement>(null);
  const [canExpand, setCanExpand] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const textId = useId();

  useEffect(() => {
    const container = containerRef.current;
    const measure = measureRef.current;
    if (!container || !measure) return;
    let active = true;
    let firstMeasurement = true;
    function checkOverflow() {
      if (!active || !measure) return;
      const lineHeight = parseFloat(getComputedStyle(measure).lineHeight);
      const overflowing = measure.scrollHeight > lineHeight * 2 + 1;
      setCanExpand(overflowing);
      if (firstMeasurement || !overflowing) setExpanded(false);
      firstMeasurement = false;
    }
    // Measure against the full column width so the arrow cannot cause its own overflow.
    const observer = new ResizeObserver(checkOverflow);
    observer.observe(container);
    void document.fonts.ready.then(checkOverflow);
    return () => { active = false; observer.disconnect(); };
  }, [text]);

  return <div ref={containerRef} className={`admin-dietary-details${canExpand ? " admin-dietary-expandable" : ""}`} data-expanded={canExpand && expanded}>
    <span ref={measureRef} className="admin-dietary-measure" aria-hidden="true">{text}</span>
    <span className="admin-dietary-preview" id={textId}>{text}</span>
    {canExpand && <button className="admin-dietary-toggle" type="button" aria-expanded={expanded} aria-controls={textId}
      aria-label={`${expanded ? "Riduci" : "Espandi"} le esigenze alimentari di ${guestName}`} onClick={() => setExpanded(value => !value)}>
      <svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="m6 9 6 6 6-6" /></svg>
    </button>}
  </div>;
}
