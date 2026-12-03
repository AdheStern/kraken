// src/server/graph/graph-app-token.ts
// Token de aplicación (client credentials) de Microsoft Graph para un registro de app, con caché hasta poco antes
// de vencer. Lo usa la sincronización de equipos; el correo y SharePoint aún llevan su copia.

export type GraphAppCredentials = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
};

const TOKEN_MARGIN_MS = 60_000;

export class GraphAppToken {
  private token: { value: string; expiresAt: number } | null = null;

  constructor(private readonly credentials: GraphAppCredentials) {}

  async get(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now() + TOKEN_MARGIN_MS)
      return this.token.value;
    const { tenantId, clientId, clientSecret } = this.credentials;
    const response = await fetch(
      `https://login.microsoftonline.com/${tenantId}/oauth2/v2.0/token`,
      {
        method: "POST",
        body: new URLSearchParams({
          grant_type: "client_credentials",
          client_id: clientId,
          client_secret: clientSecret,
          scope: "https://graph.microsoft.com/.default",
        }),
        signal: AbortSignal.timeout(15_000),
      },
    );
    if (!response.ok) {
      const detail = (await response.text().catch(() => "")).slice(0, 300);
      throw new Error(
        `El token de Graph respondió ${response.status}: ${detail}`,
      );
    }
    const data = (await response.json()) as {
      access_token: string;
      expires_in: number;
    };
    this.token = {
      value: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000,
    };
    return this.token.value;
  }

  // POR QUÉ: un token revocado se descarta; la siguiente llamada pide uno nuevo.
  invalidate(): void {
    this.token = null;
  }
}
