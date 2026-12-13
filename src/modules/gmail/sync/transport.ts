import { z } from "zod";
import { gmailGet, GoogleError } from "../oauth/google";
import { messageId, messageSchema } from "../parsers/providers";

const opaque = z.string().regex(/^[0-9]{1,40}$/);
const pageToken = z.string().min(1).max(2048);
const messageRef = z.object({ id: messageId });

export function gmailTransport(accessToken: string, signal?: AbortSignal) {
  const get = (path: string, params: Record<string, string> = {}, limit?: number) =>
    gmailGet(path, new URLSearchParams(params), accessToken, signal, limit);
  return {
    async profile() {
      return z.object({ historyId: opaque, emailAddress: z.email().max(254) }).parse(await get("profile"));
    },
    async search(query: string, token?: string) {
      return z.object({ messages: z.array(messageRef).max(10).default([]), nextPageToken: pageToken.optional() }).parse(
        await get("messages", { q: query, maxResults: "10", fields: "messages(id),nextPageToken", ...(token && { pageToken: token }) }));
    },
    async history(historyId: string, token?: string) {
      const page = await get("history", { startHistoryId: historyId, historyTypes: "messageAdded", maxResults: "10",
        fields: "history(messagesAdded(message(id)),id),nextPageToken,historyId", ...(token && { pageToken: token }) });
      return z.object({ historyId: opaque, nextPageToken: pageToken.optional(),
        history: z.array(z.object({ id: opaque, messagesAdded: z.array(z.object({ message: messageRef })).default([]) })).max(10).default([]),
      }).parse(page);
    },
    async message(id: string, full = false) {
      try {
        messageId.parse(id);
        const path = `messages/${encodeURIComponent(id)}`;
        if (full) return messageSchema.parse(await get(path, { format: "full", fields: "id,internalDate,labelIds,payload" }, 320_000));
        const params = new URLSearchParams({ format: "metadata", fields: "id,internalDate,labelIds,payload(headers)" });
        for (const header of ["From", "Subject"]) params.append("metadataHeaders", header);
        return messageSchema.parse(await gmailGet(path, params, accessToken, signal, 32_000));
      } catch (error) {
        if (error instanceof GoogleError && error.status === 404) return null;
        throw error;
      }
    },
  };
}
export type GmailTransport = ReturnType<typeof gmailTransport>;
