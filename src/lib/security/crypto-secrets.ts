import "server-only";
import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { getServerEnv } from "@/config/env";
import { getSigningSecret } from "@/lib/auth/session";

function deriveAesKey(): Buffer {
  const env = getServerEnv();
  const rawSecret =
    env.ENCRYPTION_SECRET && env.ENCRYPTION_SECRET.trim().length >= 32
      ? env.ENCRYPTION_SECRET.trim()
      : getSigningSecret();
  return createHash("sha256").update(rawSecret).digest();
}

/**
 * Encrypts sensitive runtime values using AES-256-GCM authenticated encryption.
 * Returns a versioned string `v1:<ivHex>:<tagHex>:<cipherHex>`.
 */
export function encryptSecret(plaintext: string): string {
  const key = deriveAesKey();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const encrypted = Buffer.concat([cipher.update(plaintext, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `v1:${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecret(payload: string): string {
  const parts = payload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Invalid encrypted secret format.");
  }
  const [, ivHex, tagHex, cipherHex] = parts;
  if (!ivHex || !tagHex || !cipherHex) {
    throw new Error("Malformed encrypted secret.");
  }

  const key = deriveAesKey();
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(ivHex, "hex"));
  decipher.setAuthTag(Buffer.from(tagHex, "hex"));
  const decrypted = Buffer.concat([
    decipher.update(Buffer.from(cipherHex, "hex")),
    decipher.final(),
  ]);
  return decrypted.toString("utf8");
}
