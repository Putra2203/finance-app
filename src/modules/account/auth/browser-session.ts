export const sessionEndEvent = "compound-session-ended";
export const sessionStorageKey = "compound-session-ended-at";

export function notifyOtherTabsOfLogout() {
  try {
    localStorage.setItem(sessionStorageKey, crypto.randomUUID());
  } catch {
    // Protected tabs also revalidate the session when they regain focus.
  }
}
