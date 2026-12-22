import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { verifyAppSessionToken } from '../utils/appSessionToken.ts';

export const TEACHER_ADMIN_EMAIL = 'reisbedr@gmail.com';

export const APP_SESSION_SECRET =
  process.env.AUTH_SESSION_SECRET ||
  process.env.TEACHER_UNLOCK_SECRET ||
  process.env.SQL_PASSWORD ||
  process.env.SQL_ADMIN_PASSWORD ||
  crypto.randomBytes(32).toString('hex');

export interface AuthenticatedUserIdentity {
  uid: string;
  email?: string;
  name?: string;
  picture?: string;
}

export interface AuthRequest extends Request {
  user?: AuthenticatedUserIdentity;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Yetkisiz erişim: Oturum belirteci eksik.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Yetkisiz erişim: Geçersiz belirteç.' });
    return;
  }

  if (token.startsWith('rbs1.')) {
    const claims = verifyAppSessionToken(token, APP_SESSION_SECRET);
    if (!claims) {
      res.status(401).json({ error: 'Oturum süresi dolmuş veya geçersiz. Lütfen yeniden giriş yapın.' });
      return;
    }
    req.user = {
      uid: claims.uid,
      email: claims.email,
      name: claims.name,
    };
    next();
    return;
  }

  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
    return;
  } catch (error) {
    console.error('Firebase ID token doğrulama hatası:', error);
    res.status(401).json({ error: 'Oturum doğrulanamadı. Lütfen yeniden giriş yapın.' });
    return;
  }
};
