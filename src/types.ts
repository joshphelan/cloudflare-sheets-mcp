import type { OAuthHelpers } from "@cloudflare/workers-oauth-provider";

export interface Env {
  OAUTH_KV: KVNamespace;
  OAUTH_PROVIDER: OAuthHelpers;
  PASSWORD: string;
  COOKIE_ENCRYPTION_KEY: string;
  GOOGLE_SERVICE_ACCOUNT_JSON: string;
}

export interface GoogleTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export type GetAccessToken = () => Promise<string>;
