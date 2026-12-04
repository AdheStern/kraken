// src/server/mail/graph-mail-sender.ts
// Envío por Microsoft Graph con credenciales de aplicación desde el buzón de servicio (ADR-08). Sin SDK:
// dos llamadas HTTP no justifican la dependencia (AGENTS.md §0.14).
import { GraphAppToken, GraphTokenError } from "@/server/graph/graph-app-token";
import {
  failFromResponse,
  fetchOrTransient,
  isTransientStatus,
  type MailMessage,
  MailSendError,
  type MailSender,
} from "./mail-sender";

export type GraphConfig = {
  tenantId: string;
  clientId: string;
  clientSecret: string;
  sender: string;
};

const GRAPH_URL = "https://graph.microsoft.com/v1.0";

export class GraphMailSender implements MailSender {
  readonly name = "graph";
  private readonly token: GraphAppToken;

  constructor(private readonly config: GraphConfig) {
    this.token = new GraphAppToken(config);
  }

  async send({ to, subject, html }: MailMessage): Promise<void> {
    const sender = encodeURIComponent(this.config.sender);
    const response = await fetchOrTransient(
      "Graph",
      `${GRAPH_URL}/users/${sender}/sendMail`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${await this.accessToken()}`,
          "content-type": "application/json",
        },
        body: JSON.stringify({
          message: {
            subject,
            body: { contentType: "HTML", content: html },
            toRecipients: [{ emailAddress: { address: to } }],
          },
          saveToSentItems: false,
        }),
      },
    );
    // POR QUÉ: un token revocado se descarta; el reintento pide uno nuevo.
    if (response.status === 401) this.token.invalidate();
    if (!response.ok) await failFromResponse("Graph sendMail", response);
  }

  private async accessToken(): Promise<string> {
    try {
      return await this.token.get();
    } catch (error) {
      if (!(error instanceof GraphTokenError)) throw error;
      const transient =
        error.status === null || isTransientStatus(error.status);
      throw new MailSendError(error.message, transient);
    }
  }
}
