const test = require("node:test");
const assert = require("node:assert/strict");
const { createPasswordHash, verifyPassword, hashToken } = require("../utils/crypto");

test("password hashing creates a verifiable hash", async () => {
  const { passwordHash, passwordSalt } = await createPasswordHash("CorrectHorseBatteryStaple");
  assert.notEqual(passwordHash, "CorrectHorseBatteryStaple");
  assert.equal(await verifyPassword("CorrectHorseBatteryStaple", passwordSalt, passwordHash), true);
  assert.equal(await verifyPassword("wrong-password", passwordSalt, passwordHash), false);
});

test("session tokens are one-way hashed", () => {
  const token = "example-session-token";
  const hash = hashToken(token);
  assert.notEqual(hash, token);
  assert.equal(hash.length, 64);
  assert.equal(hashToken(token), hash);
});
