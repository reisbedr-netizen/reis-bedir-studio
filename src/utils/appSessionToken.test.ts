import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildMailAuthUid,
  isValidEmailAddress,
  issueAppSessionToken,
  normalizeAuthEmail,
  verifyAppSessionToken,
} from './appSessionToken';

const SECRET = 'test-signing-secret-for-unit-tests';

test('normalizeAuthEmail and isValidEmailAddress validate Turkish/standard emails cleanly', () => {
  assert.equal(normalizeAuthEmail('  Ogrenci@Gmail.COM '), 'ogrenci@gmail.com');
  assert.equal(isValidEmailAddress('ali.yilmaz@ogr.meb.k12.tr'), true);
  assert.equal(isValidEmailAddress('invalid-email'), false);
  assert.equal(isValidEmailAddress('a@b'), false);
  assert.equal(isValidEmailAddress(''), false);
});

test('buildMailAuthUid generates deterministic mail-prefixed uid', () => {
  const uid1 = buildMailAuthUid('Test@Gmail.com');
  const uid2 = buildMailAuthUid('test@gmail.com');
  assert.equal(uid1, uid2);
  assert.ok(uid1.startsWith('mail:'));
});

test('issueAppSessionToken and verifyAppSessionToken verify valid tokens and reject tampered or expired tokens', () => {
  const now = 1_700_000_000_000;
  const token = issueAppSessionToken(
    {
      uid: 'mail:abc123',
      email: 'ogrenci@gmail.com',
      name: 'Ayşe Kaya',
      role: 'student',
    },
    SECRET,
    now,
    60_000,
  );

  const verified = verifyAppSessionToken(token, SECRET, now + 10_000);
  assert.ok(verified);
  assert.equal(verified?.email, 'ogrenci@gmail.com');
  assert.equal(verified?.name, 'Ayşe Kaya');
  assert.equal(verified?.role, 'student');

  // Expired token rejected
  assert.equal(verifyAppSessionToken(token, SECRET, now + 65_000), null);

  // Wrong secret rejected
  assert.equal(verifyAppSessionToken(token, 'wrong-secret', now + 10_000), null);

  // Tampered payload rejected
  const [prefix, payload, sig] = token.split('.');
  const tamperedPayload = Buffer.from(
    JSON.stringify({
      uid: 'mail:abc123',
      email: 'reisbedr@gmail.com',
      name: 'Hacker',
      role: 'teacher',
      exp: now + 60_000,
    }),
  ).toString('base64url');
  assert.equal(verifyAppSessionToken(`${prefix}.${tamperedPayload}.${sig}`, SECRET, now + 10_000), null);
});
