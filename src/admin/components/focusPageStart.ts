// Run after React has replaced the results, including a shorter last page.
export function focusPageStart(target: HTMLElement | null) {
  requestAnimationFrame(() => {
    if (!target?.isConnected) return;
    target.focus({ preventScroll: true });
    target.scrollIntoView({ block: "start", behavior: "instant" });
  });
}
