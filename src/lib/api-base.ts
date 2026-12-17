/**
 * The dashboard is served at the root on Pages and under /yantra behind the
 * worker proxy, so every client call goes through this one helper.
 */
export function getApiBase(): string {
  if (typeof window === "undefined") return "/api";
  return window.location.pathname.startsWith("/yantra") ? "/yantra/api" : "/api";
}
