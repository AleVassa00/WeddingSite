import { useEffect, useRef, useState } from "react";
import type { RsvpDraft, RsvpErrors } from "../../domain/rsvp/rsvp";
import type { RsvpContext, RsvpReceipt, RsvpService } from "./contracts";

export function useRsvp(service: RsvpService, reference: string | null) {
  const [context, setContext] = useState<RsvpContext | null>(null);
  const [receipt, setReceipt] = useState<RsvpReceipt | null>(null);
  const [errors, setErrors] = useState<RsvpErrors>({});
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const request = useRef<AbortController | null>(null);
  const locked = useRef(false);
  useEffect(() => {
    const controller = new AbortController();
    service.resolve(reference, controller.signal).then(result => {
      if (!controller.signal.aborted) setContext(result);
    }).catch(() => {
      if (!controller.signal.aborted) setContext({ kind: "unavailable" });
    });
    return () => { controller.abort(); request.current?.abort(); };
  }, [service, reference, attempt]);

  useEffect(() => {
    if (context?.kind !== "ready" || receipt) return;
    let timer: ReturnType<typeof setTimeout>;
    function schedule() {
      const remaining = Date.parse(`${service.deadline}T23:59:59.999Z`) - Date.now() + 1;
      if (remaining <= 0) { setContext({ kind: "expired" }); return; }
      timer = setTimeout(schedule, Math.min(remaining, 2147483647));
    }
    // Schedule asynchronously; the service remains the submission gate.
    timer = setTimeout(schedule, 0);
    return () => clearTimeout(timer);
  }, [context, receipt, service]);

  async function submit(draft: RsvpDraft) {
    if (locked.current || context?.kind !== "ready" || receipt) return;
    locked.current = true;
    const controller = new AbortController();
    request.current = controller;
    setSending(true); setErrors({}); setError("");
    try {
      const result = await service.submit(reference, draft, controller.signal);
      if (controller.signal.aborted) return;
      if (result.kind === "invalid-fields") setErrors(result.errors);
      else if (result.kind === "simulated" || result.kind === "recorded") setReceipt(result);
      else if (result.kind === "unavailable") setError("Non è stato possibile inviare la risposta. Riprova tra poco.");
      else setContext(result);
    } catch {
      if (!controller.signal.aborted) setError("Non è stato possibile inviare la risposta. Riprova tra poco.");
    } finally {
      locked.current = false;
      if (!controller.signal.aborted) setSending(false);
    }
  }
  return {
    context, receipt, errors, error, sending, submit,
    clearFeedback: () => { setErrors({}); setError(""); },
    retry: () => { setContext(null); setAttempt(value => value + 1); },
  };
}
