export const PAYMENTS_CHANGED_EVENT = "school-transport:payments-changed";

export function notifyPaymentsChanged(): void {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(PAYMENTS_CHANGED_EVENT));
  }
}

export function onPaymentsChanged(listener: () => void): () => void {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(PAYMENTS_CHANGED_EVENT, listener);
  return () => window.removeEventListener(PAYMENTS_CHANGED_EVENT, listener);
}
