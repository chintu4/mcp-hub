import * as Sentry from "@sentry/nextjs";

export async function GET() {
  // This will be captured by Sentry's server-side error handling
  throw new Error("Sentry server test error " + Date.now());
}