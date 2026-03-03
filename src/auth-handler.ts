import type { AuthRequest, OAuthHelpers } from "@cloudflare/workers-oauth-provider";
import { Hono } from "hono";
import type { Env } from "./types.js";

const app = new Hono<{ Bindings: Env & { OAUTH_PROVIDER: OAuthHelpers } }>();

// GET /authorize — show password form
app.get("/authorize", async (c) => {
  const oauthReqInfo = await c.env.OAUTH_PROVIDER.parseAuthRequest(c.req.raw);
  if (!oauthReqInfo.clientId) {
    return c.text("Invalid request", 400);
  }

  // Encode the OAuth request info so we can pass it through the form
  const state = btoa(JSON.stringify(oauthReqInfo));

  return c.html(`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sheets MCP — Sign In</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 400px; margin: 80px auto; padding: 0 20px; }
    h1 { font-size: 1.3rem; }
    input[type=password] { width: 100%; padding: 10px; margin: 10px 0; box-sizing: border-box; font-size: 1rem; }
    button { padding: 10px 24px; font-size: 1rem; cursor: pointer; }
    .error { color: red; }
  </style>
</head>
<body>
  <h1>Sheets MCP Server</h1>
  <p>Enter your password to connect.</p>
  <form method="POST" action="/authorize">
    <input type="hidden" name="state" value="${state}" />
    <input type="password" name="password" placeholder="Password" required autofocus />
    <br/>
    <button type="submit">Sign In</button>
  </form>
</body>
</html>`);
});

// POST /authorize — validate password and complete OAuth
app.post("/authorize", async (c) => {
  const formData = await c.req.raw.formData();
  const password = formData.get("password") as string;
  const encodedState = formData.get("state") as string;

  if (!encodedState) {
    return c.text("Missing state", 400);
  }

  let oauthReqInfo: AuthRequest;
  try {
    oauthReqInfo = JSON.parse(atob(encodedState));
  } catch {
    return c.text("Invalid state", 400);
  }

  if (!oauthReqInfo.clientId) {
    return c.text("Invalid request", 400);
  }

  // Check password
  if (password !== c.env.PASSWORD) {
    const state = encodedState;
    return c.html(`<!DOCTYPE html>
<html>
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Sheets MCP — Sign In</title>
  <style>
    body { font-family: system-ui, sans-serif; max-width: 400px; margin: 80px auto; padding: 0 20px; }
    h1 { font-size: 1.3rem; }
    input[type=password] { width: 100%; padding: 10px; margin: 10px 0; box-sizing: border-box; font-size: 1rem; }
    button { padding: 10px 24px; font-size: 1rem; cursor: pointer; }
    .error { color: red; }
  </style>
</head>
<body>
  <h1>Sheets MCP Server</h1>
  <p class="error">Wrong password. Try again.</p>
  <form method="POST" action="/authorize">
    <input type="hidden" name="state" value="${state}" />
    <input type="password" name="password" placeholder="Password" required autofocus />
    <br/>
    <button type="submit">Sign In</button>
  </form>
</body>
</html>`, 401);
  }

  // Password correct — complete the OAuth authorization
  const { redirectTo } = await c.env.OAUTH_PROVIDER.completeAuthorization({
    request: oauthReqInfo,
    userId: "owner",
    metadata: { label: "Owner" },
    scope: oauthReqInfo.scope,
    props: { authorized: true },
  });

  return c.redirect(redirectTo);
});

// Debug endpoint — test Google API directly (remove after debugging)
app.get("/debug/test", async (c) => {
  const password = c.req.query("p");
  if (password !== c.env.PASSWORD) {
    return c.json({ error: "unauthorized" }, 401);
  }

  try {
    const { createTokenFetcher } = await import("./auth.js");
    const getToken = createTokenFetcher(c.env.GOOGLE_SERVICE_ACCOUNT_JSON);
    const token = await getToken();

    const resp = await fetch(
      "https://www.googleapis.com/drive/v3/files?q=mimeType%3D%27application%2Fvnd.google-apps.spreadsheet%27&pageSize=5&fields=files(id%2Cname)",
      { headers: { Authorization: `Bearer ${token}` } }
    );
    const data = await resp.text();
    return c.text(data, resp.status);
  } catch (e: any) {
    return c.json({ error: e.message, stack: e.stack }, 500);
  }
});

export { app as authHandler };
