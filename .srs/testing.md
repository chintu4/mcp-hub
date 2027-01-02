T Testing
T1. I have automated test using browser.
T2. A smoke test (also called Build Verification Testing) is a quick, high-level check of a software build's most critical functions to ensure it is stable enough for deeper testing.
T3. • Core goal. Answer a simple yes/no question: Does the app launch and do the basic features work without crashing?
T4. • How it works. You run a small set of broad, shallow tests (manually or via CI/CD automation) covering essential user flows—like logging in, loading the main screen, or saving a file.
T5. • Why it matters. If a build fails a smoke test, you reject it immediately and send it back to developers, saving hours of wasted effort on detailed QA or regression testing.

Ta:
To test an OAuth flow effectively with an AI or automated test agent, bypass the live external identity provider (IdP) login screen in automated runs using a mock OAuth server or pre-minted tokens, and reserve full browser-based end-to-end tests for a dedicated staging user without strict 2FA.
Live providers like Google, GitHub, and Microsoft actively block headless browsers and automated agents using CAPTCHAs, device fingerprinting, and MFA prompts.

1. Choose the Right Strategy for Your Agent

Approach Best For How It Works
Local Mock OAuth Server CI/CD pipelines, fast smoke tests, PR checks Spin up a lightweight OAuth2/OIDC mock (e.g., Mock OAuth2 Server or node-oauth2-server) locally and point your app's AUTHORIZATION_URL and TOKEN_URL to it.
Programmatic Token Injection Testing authenticated app routes after login Have the agent call the IdP's token endpoint directly (using Client Credentials or a Resource Owner test grant) to get a valid JWT, then inject it into browser localStorage or session cookies before visiting protected pages.
Dedicated Test Tenant + TOTP Full end-to-end browser verification Use a sandboxed IdP (like Auth0, Clerk, or Keycloak) with bot-detection disabled, or give a browser agent (like Playwright) a test account's TOTP secret key so it can generate 6-digit 2FA codes programmatically.

1. Choose the Right Strategy for Your AgentExport to Sheets

2. Step-by-Step: Browser Agent Flow (Playwright / Computer-Use)

If you are using an agent that drives a real browser to verify the full redirect loop:

1. Expose the OAuth state & callback: Ensure your app runs on a deterministic localhost port (e.g., http://localhost:3000/api/auth/callback) registered in your test IdP's allowed redirect URIs.
2. Isolate browser state: Start the agent in a clean browser context (browser.newContext()) so cached sessions don't hide broken login redirects.
3. Handle 2FA deterministically: Never rely on SMS or email magic links unless your agent has API access to a disposable inbox (like Mailosaur or Mailpit). If MFA is required, configure Authenticator-app TOTP and compute the code in code using a library like otplib.
4. Assert on three checkpoints:
   • Redirect: Clicking "Sign in" redirects to the expected IdP /authorize URL with valid client_id, scope, state, and code_challenge (PKCE) parameters.
   • Token exchange: After consent, the callback URL receives a code and matching state, and your backend exchanges it for tokens without a 400/401 error.
   • Session persistence: Reloading a protected route keeps the user logged in and properly clears tokens on logout.

5. Quick Smoke Test Checklist for Agents

If you are writing a quick smoke test script or agent instruction (SKILL.md), have it verify:
• Unauthenticated guard: Visiting /dashboard redirects to /login.
• PKCE & CSRF protection: Tampering with the state query parameter on the callback URL results in an error rather than a logged-in session.
• Token refresh: Expiring the access token triggers a silent refresh without kicking the user out.
To give you an exact setup or code snippet, let me know:
• Which agent setup you're using (e.g., Playwright/Cypress script, CLI coding agent, or a browser/computer-use agent)
• Which OAuth provider you're integrating (e.g., Google, GitHub, Auth0, Keycloak, or a custom provider)
