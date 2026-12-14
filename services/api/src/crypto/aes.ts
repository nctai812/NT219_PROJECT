
import {
  createCipheriv,
  createDecipheriv,
  randomBytes,
} from "node:crypto";

const ALGORITHM = "aes-256-gcm";
const KEY_LENGTH = 32;
const IV_LENGTH = 12;
const AUTH_TAG_LENGTH = 16;

function getKey(): Buffer {
  const keyBase64 = process.env.DATA_ENCRYPTION_KEY;

  if (!keyBase64) {
    throw new Error("DATA_ENCRYPTION_KEY is not configured");
  }

  const key = Buffer.from(keyBase64, "base64");

  if (
    key.length !== KEY_LENGTH ||
    key.toString("base64") !== keyBase64
  ) {
    throw new Error("DATA_ENCRYPTION_KEY must be a valid 32-byte Base64 key");
  }

  return key;
}

export type EncryptedData = {
  iv: string;
  authTag: string;
  ciphertext: string;
};

export function encrypt(plaintext: string): EncryptedData {
  if (typeof plaintext !== "string") {
    throw new Error("Plaintext must be a string");
  }

  const key = getKey();
  const iv = randomBytes(IV_LENGTH);

  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]);

  const authTag = cipher.getAuthTag();

  return {
    iv: iv.toString("base64"),
    authTag: authTag.toString("base64"),
    ciphertext: encrypted.toString("base64"),
  };
}

export function decrypt(data: EncryptedData): string {
  const key = getKey();

  const iv = Buffer.from(data.iv, "base64");
  const authTag = Buffer.from(data.authTag, "base64");
  const ciphertext = Buffer.from(data.ciphertext, "base64");

  if (
    iv.length !== IV_LENGTH ||
    authTag.length !== AUTH_TAG_LENGTH
  ) {
    throw new Error("Invalid encrypted data");
  }

  const decipher = createDecipheriv(ALGORITHM, key, iv);

  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
