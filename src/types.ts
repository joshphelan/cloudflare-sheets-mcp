export interface Env {
  BEARER_TOKEN: string;
  GOOGLE_SERVICE_ACCOUNT_JSON: string;
}

export interface GoogleTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
}

export type GetAccessToken = () => Promise<string>;
