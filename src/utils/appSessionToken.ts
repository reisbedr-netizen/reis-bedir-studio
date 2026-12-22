import crypto from 'node:crypto';
import type { UserRole } from '../types/portal';

const TOKEN_PREFIX = 'rbs1';
const DEFAULT_TTL_MS = 12 * 60 * 60 * 1000;

export interface AppSessionClaims {
  uid: string;
  email: string;
  name: string;
  role: UserRole;
  exp: number;
}

export function normalizeAuthEmail(email: unknown): string {
  if (typeof email !== 'string') return '';
  return email.trim().toLowerCase();
}

export function isValidEmailAddress(email: unknown): boolean {
  const norm = normalizeAuthEmail(email);
  if (!norm || norm.length > 180) return false;
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(norm);
}

export function buildMailAuthUid(email: string): string {
  const norm = normalizeAuthEmail(email);
  const digest = crypto.createHash('sha256').update(norm).digest('hex').slice(0, 24);
  return `mail:${digest}`;
}

export function issueAppSessionToken(
  claims: {
    uid: string;
    email: string;
    name: string;
    role: UserRole;
  },
  signingSecret: string,
  nowMs: number = Date.now(),
  ttlMs: number = DEFAULT_TTL_MS,
): string {
  if (!signingSecret) {
    throw new Error('Session signing secret is required.');
  }
  const payloadObj = {
    uid: claims.uid,
    email: normalizeAuthEmail(claims.email),
    name: (claims.name || '').trim() || normalizeAuthEmail(claims.email).split('@')[0],
    role: claims.role === 'teacher' ? 'teacher' : 'student',
    exp: nowMs + ttlMs,
    nonce: crypto.randomBytes(8).toString('hex'),
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', signingSecret)
    .update(`${TOKEN_PREFIX}.${payloadB64}`)
    .digest('base64url');
  return `${TOKEN_PREFIX}.${payloadB64}.${sig}`;
}

export function verifyAppSessionToken(
  token: unknown,
  signingSecret: string,
  nowMs: number = Date.now(),
): AppSessionClaims | null {
  if (typeof token !== 'string' || !signingSecret) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [prefix, payloadB64, providedSig] = parts;
  if (prefix !== TOKEN_PREFIX || !payloadB64 || !providedSig) return null;

  const expectedSig = crypto
    .createHmac('sha256', signingSecret)
    .update(`${TOKEN_PREFIX}.${payloadB64}`)
    .digest('base64url');

  const a = Buffer.from(providedSig, 'utf8');
  const b = Buffer.from(expectedSig, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return null;
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
  } catch {
    return null;
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const rec = parsed as Record<string, unknown>;
  const uid = typeof rec.uid === 'string' ? rec.uid : '';
  const email = typeof rec.email === 'string' ? normalizeAuthEmail(rec.email) : '';
  const name = typeof rec.name === 'string' ? rec.name : '';
  const role: UserRole = rec.role === 'teacher' ? 'teacher' : 'student';
  const exp = typeof rec.exp === 'number' ? rec.exp : Number(rec.exp);

  if (!uid || !isValidEmailAddress(email) || !Number.isFinite(exp) || exp <= nowMs) {
    return null;
  }

  return {
    uid,
    email,
    name: name || email.split('@')[0],
    role,
    exp,
  };
}
