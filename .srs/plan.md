A1 : use oauth flow for mcps mostly as oauth flow is easier for user. and it is user friendly too.

A2 : for a no-auth MCP, no credentials are required. the dashboard must never ask for a credential, store one, or report a credential error for such a server — it reads as a plain disconnected/connected state with no auth badge beyond "no auth".

A3 : adding a google-backed mcp from the dashboard (sheets, docs, forms, slides, apps script, gmail, blogger — and github) must start the real oauth consent flow, not a bearer-token connect. click add/connect -> browser navigates to the worker's /api/oauth/<service>/login -> user grants permission on the google consent page -> on return the dashboard shows a clear success message naming the service that connected, with a way back to the dashboard. a failed consent shows a clear error and a next step.
