
import assert from "node:assert/strict";
import { encrypt, decrypt } from "../src/crypto/aes.js";

const plaintext = "Dia chi giao hang: 123 Nguyen Trai, Quan 1";

console.log("Test 1: Encrypt and decrypt");

const encrypted = encrypt(plaintext);
const decrypted = decrypt(encrypted);

assert.equal(decrypted, plaintext);
console.log("PASS: Round-trip");

console.log("Test 2: Random IV");

const encrypted2 = encrypt(plaintext);

assert.notEqual(encrypted.iv, encrypted2.iv);
assert.notEqual(encrypted.ciphertext, encrypted2.ciphertext);

console.log("PASS: Different ciphertext");

console.log("Test 3: Tampered ciphertext");

const tamperedCiphertext = {
  ...encrypted,
  ciphertext: Buffer.from(
    encrypted.ciphertext,
    "base64",
  )
    .map((byte, index) => index === 0 ? byte ^ 1 : byte)
    .toString("base64"),
};

assert.throws(() => decrypt(tamperedCiphertext));
console.log("PASS: Tampered ciphertext rejected");

console.log("Test 4: Tampered authentication tag");

const tamperedTag = {
  ...encrypted,
  authTag: Buffer.from(encrypted.authTag, "base64")
    .map((byte, index) => index === 0 ? byte ^ 1 : byte)
    .toString("base64"),
};

assert.throws(() => decrypt(tamperedTag));
console.log("PASS: Tampered authentication tag rejected");

console.log("Test 5: Wrong key");

const originalKey = process.env.DATA_ENCRYPTION_KEY;

try {
  process.env.DATA_ENCRYPTION_KEY =
    Buffer.alloc(32, 1).toString("base64");

  assert.throws(() => decrypt(encrypted));
  console.log("PASS: Wrong key rejected");
} finally {
  process.env.DATA_ENCRYPTION_KEY = originalKey;
}

console.log("\nAll AES-GCM tests passed!");
