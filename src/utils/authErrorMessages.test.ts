import assert from 'node:assert/strict';
import test from 'node:test';
import {
  extractFirebaseErrorCode,
  formatFirebaseLoginError,
  isPopupFallbackError,
} from './authErrorMessages.ts';

test('extractFirebaseErrorCode reads code property or parses auth/* from message', () => {
  assert.equal(extractFirebaseErrorCode({ code: 'auth/popup-blocked' }), 'auth/popup-blocked');
  assert.equal(
    extractFirebaseErrorCode(new Error('Firebase: Error (auth/unauthorized-domain).')),
    'auth/unauthorized-domain',
  );
  assert.equal(extractFirebaseErrorCode(null), '');
});

test('isPopupFallbackError identifies popup-blocking and environment errors', () => {
  assert.equal(isPopupFallbackError({ code: 'auth/popup-blocked' }), true);
  assert.equal(isPopupFallbackError({ code: 'auth/popup-timeout' }), true);
  assert.equal(
    isPopupFallbackError({ code: 'auth/operation-not-supported-in-this-environment' }),
    true,
  );
  assert.equal(isPopupFallbackError({ code: 'auth/internal-error' }), true);
  assert.equal(isPopupFallbackError({ code: 'auth/popup-closed-by-user' }), false);
  assert.equal(isPopupFallbackError({ code: 'auth/invalid-credential' }), false);
});

test('formatFirebaseLoginError returns actionable Turkish messages for common Firebase Auth errors', () => {
  assert.match(formatFirebaseLoginError({ code: 'auth/popup-blocked' }), /engelledi/);
  assert.match(formatFirebaseLoginError({ code: 'auth/popup-closed-by-user' }), /kapatıldı/);
  assert.match(formatFirebaseLoginError({ code: 'auth/network-request-failed' }), /Ağ bağlantısı/);
  assert.match(
    formatFirebaseLoginError(new Error('Firebase: Error (auth/cancelled-popup-request).')),
    /iptal edildi/,
  );
  assert.match(formatFirebaseLoginError({ code: 'auth/invalid-credential' }), /hatalı/);
  assert.match(formatFirebaseLoginError({ code: 'auth/email-already-in-use' }), /zaten/);
  assert.match(formatFirebaseLoginError({ code: 'auth/weak-password' }), /en az 6 karakter/);
  assert.match(formatFirebaseLoginError({ code: 'auth/popup-timeout' }), /yanıt vermedi/);
});
