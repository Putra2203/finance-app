import { createCipheriv, createDecipheriv, createHash, randomBytes, timingSafeEqual } from "node:crypto";
import type { GmailEnv } from "../env";

type Keyring = Pick<GmailEnv, "keyVersion" | "keys">;
const digest = (value: string) => createHash("sha256").update(value).digest();
export const hash = (value: string) => digest(value).toString("base64url");
export const nonce = () => randomBytes(32).toString("base64url");
export const equal = (a: string, b: string) => timingSafeEqual(digest(a), digest(b));

export function seal(keys: Keyring, value: string, context: string) {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", keys.keys.get(keys.keyVersion)!, iv);
  cipher.setAAD(Buffer.from(`compound:gmail:${keys.keyVersion}:${context}`));
  const ciphertext = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  return [keys.keyVersion, iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), ciphertext.toString("base64url")].join(".");
}

export function open(keys: Keyring, value: string, context: string) {
  const [version, iv, tag, ciphertext, extra] = value.split(".");
  const key = keys.keys.get(version);
  if (!key || !iv || !tag || !ciphertext || extra !== undefined) throw new Error("credential_unreadable");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64url"), { authTagLength: 16 });
  decipher.setAAD(Buffer.from(`compound:gmail:${version}:${context}`));
  decipher.setAuthTag(Buffer.from(tag, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(ciphertext, "base64url")), decipher.final()]).toString("utf8");
}

export const tokenContext = (owner: string, connection: string) => `token:${owner}:${connection}`;
