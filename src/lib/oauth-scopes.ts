export const GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE = [
  "https://www.googleapis.com/auth/calendar.calendarlist.readonly",
  "https://www.googleapis.com/auth/calendar.events.freebusy",
  "https://www.googleapis.com/auth/calendar.events.readonly",
  "https://www.googleapis.com/auth/calendar.events",
].join(" ");

export function getDefaultMcpOAuthScope(rawUrl: string): string | undefined {
  try {
    if (new URL(rawUrl).hostname.toLowerCase() === "calendarmcp.googleapis.com") {
      return GOOGLE_CALENDAR_MCP_DEFAULT_SCOPE;
    }
  } catch {
    return undefined;
  }
  return undefined;
}
