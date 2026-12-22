import assert from 'node:assert/strict';
import test from 'node:test';
import {
  hashPasscode,
  issueTeacherUnlockToken,
  validatePasscodeFormat,
  verifyPasscode,
  verifyTeacherUnlockToken,
} from './teacherPasscode.ts';

test('validatePasscodeFormat enforces length boundaries', () => {
  assert.ok(validatePasscodeFormat('123'));
  assert.equal(validatePasscodeFormat('1234'), null);
  assert.equal(validatePasscodeFormat('Reis2026!'), null);
  assert.ok(validatePasscodeFormat('x'.repeat(65)));
});

test('hashPasscode and verifyPasscode verify correct passcode with scrypt', async () => {
  const hash = await hashPasscode('ReisBedir56!');
  assert.ok(hash.includes(':'));
  assert.equal(await verifyPasscode('ReisBedir56!', hash), true);
  assert.equal(await verifyPasscode('wrong-pass', hash), false);
});

test('issueTeacherUnlockToken and verifyTeacherUnlockToken validate signature, email, and expiry', () => {
  const secret = 'test-signing-secret';
  const now = 1_700_000_000_000;
  const token = issueTeacherUnlockToken('ReisBedr@Gmail.com', secret, now);

  assert.equal(verifyTeacherUnlockToken(token, 'reisbedr@gmail.com', secret, now + 1000), true);
  assert.equal(verifyTeacherUnlockToken(token, 'student@gmail.com', secret, now + 1000), false);
  assert.equal(
    verifyTeacherUnlockToken(token, 'reisbedr@gmail.com', 'wrong-secret', now + 1000),
    false,
  );
  assert.equal(
    verifyTeacherUnlockToken(token, 'reisbedr@gmail.com', secret, now + 13 * 60 * 60 * 1000),
    false,
  );
});
