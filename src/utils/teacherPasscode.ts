import crypto from 'node:crypto';

const SCRYPT_KEYLEN = 64;
const PASSCODE_MIN_LEN = 4;
const PASSCODE_MAX_LEN = 64;
const UNLOCK_TTL_MS = 12 * 60 * 60 * 1000;

export function validatePasscodeFormat(passcode: unknown): string | null {
  if (typeof passcode !== 'string') {
    return 'Şifre geçerli bir metin olmalıdır.';
  }
  const trimmed = passcode.trim();
  if (trimmed.length < PASSCODE_MIN_LEN) {
    return `Öğretmen paneli şifresi en az ${PASSCODE_MIN_LEN} karakter olmalıdır.`;
  }
  if (trimmed.length > PASSCODE_MAX_LEN) {
    return `Öğretmen paneli şifresi en fazla ${PASSCODE_MAX_LEN} karakter olabilir.`;
  }
  return null;
}

export async function hashPasscode(passcode: string): Promise<string> {
  const err = validatePasscodeFormat(passcode);
  if (err) {
    throw new Error(err);
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(passcode.trim(), salt, SCRYPT_KEYLEN, (scryptErr, key) => {
      if (scryptErr) reject(scryptErr);
      else resolve(key);
    });
  });
  return `${salt}:${derived.toString('hex')}`;
}

export async function verifyPasscode(passcode: string, storedHash: string): Promise<boolean> {
  if (typeof passcode !== 'string' || typeof storedHash !== 'string') return false;
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, hexKey] = parts;
  if (!salt || !hexKey) return false;

  const expectedBuf = Buffer.from(hexKey, 'hex');
  if (expectedBuf.length !== SCRYPT_KEYLEN) return false;

  const derived = await new Promise<Buffer>((resolve, reject) => {
    crypto.scrypt(passcode.trim(), salt, SCRYPT_KEYLEN, (scryptErr, key) => {
      if (scryptErr) reject(scryptErr);
      else resolve(key);
    });
  });

  if (derived.length !== expectedBuf.length) return false;
  return crypto.timingSafeEqual(derived, expectedBuf);
}

export function issueTeacherUnlockToken(
  teacherEmail: string,
  signingSecret: string,
  nowMs: number = Date.now(),
): string {
  const normEmail = teacherEmail.trim().toLowerCase();
  const expiresAt = nowMs + UNLOCK_TTL_MS;
  const nonce = crypto.randomBytes(12).toString('hex');
  const payload = `${normEmail}|${expiresAt}|${nonce}`;
  const payloadB64 = Buffer.from(payload, 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', signingSecret).update(payloadB64).digest('base64url');
  return `${payloadB64}.${sig}`;
}

export function verifyTeacherUnlockToken(
  token: unknown,
  expectedEmail: string,
  signingSecret: string,
  nowMs: number = Date.now(),
): boolean {
  if (typeof token !== 'string' || !token.includes('.')) return false;
  const [payloadB64, providedSig] = token.split('.');
  if (!payloadB64 || !providedSig) return false;

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  let decoded: string;
  try {
    decoded = Buffer.from(payloadB64, 'base64url').toString('utf8');
  } catch {
    return false;
  }

  const parts = decoded.split('|');
  if (parts.length !== 3) return false;
  const [tokenEmail, expStr] = parts;
  const exp = Number(expStr);
  if (!Number.isFinite(exp) || exp <= nowMs) return false;

  return tokenEmail === expectedEmail.trim().toLowerCase();
}
