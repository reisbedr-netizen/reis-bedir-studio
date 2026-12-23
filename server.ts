import 'dotenv/config';
import crypto from 'node:crypto';
import express, { type NextFunction, type Response } from 'express';
import fs from 'fs';
import multer from 'multer';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import {
  analyzeExamPerformance,
  generateStudyQuiz,
  generateTeknofestProject,
} from './server/ai.ts';
import {
  awardBadgeToStudent,
  createAnnouncement,
  createAppointment,
  createClassRoom,
  createExam,
  createGame,
  createProject,
  createStudentByTeacher,
  createStudyPdf,
  createTask,
  deleteAnnouncement,
  deleteAppointment,
  deleteClassRoom,
  deleteExam,
  deleteGame,
  deleteProject,
  deleteStudentByTeacher,
  deleteStudyPdf,
  deleteTask,
  getExamById,
  getGameById,
  getProjectById,
  getPublicAggregateCounts,
  getSiteCmsSettings,
  getStudentByUserId,
  getStudyPdfById,
  getTeacherPasscodeHash,
  getUserRoleByEmail,
  listAllBadges,
  listAllMessagesForTeacher,
  listAllStudentsWithStats,
  listAnnouncements,
  listAppointments,
  listAuditLogs,
  listBadgesForStudent,
  listBookedSlotsForDate,
  listClasses,
  listExams,
  listGames,
  listMessagesForStudent,
  listProjects,
  listPublicAnnouncements,
  listPublicProjectShowcase,
  listStudyPdfs,
  listTasksForStudent,
  markMessageRead,
  markMessageReadByTeacher,
  recordAuditLog,
  sendMessageFromStudent,
  sendMessageToStudent,
  syncAuthenticatedUser,
  toggleTaskCompletion,
  updateAppointmentStatus,
  updateExamAiAnalysis,
  updateGameReview,
  updateProjectFeedback,
  updateStudentByTeacher,
  upsertExternalAnnouncements,
  upsertSiteCmsSettings,
  upsertStudentOnboarding,
  upsertTeacherPasscodeHash,
} from './src/db/portalRepo.ts';
import {
  APP_SESSION_SECRET,
  requireAuth,
  TEACHER_ADMIN_EMAIL,
  type AuthRequest,
} from './src/middleware/auth.ts';
import type {
  AppointmentStatus,
  AuthUserProfile,
  ExamField,
  ExamType,
  SiteCmsSettings,
  StudentRecord,
  TeacherReviewStatus,
  TeknofestAiOutput,
  TeknofestProjectDraft,
} from './src/types/portal.ts';
import {
  computeStudentLeaderboard,
  formatStudentCsvReport,
  isHtmlPreviewableFile,
  isSafePreviewUrl,
  isTeacherEmail,
} from './src/utils/adminHelpers.ts';
import { normalizeSectionForGrade } from './src/utils/classCategorization.ts';
import {
  buildMailAuthUid,
  isValidEmailAddress,
  issueAppSessionToken,
  normalizeAuthEmail,
} from './src/utils/appSessionToken.ts';
import {
  APPOINTMENT_TIME_SLOTS,
  isValidIsoDate,
  validateAppointmentInput,
  validateSafeWordPressUrl,
} from './src/utils/appointmentAndSeo.ts';
import { computeExamSummary } from './src/utils/examCalculations.ts';
import {
  normalizeSection,
  normalizeSubmissionUrl,
  validateGameSubmission,
} from './src/utils/gameGrouping.ts';
import {
  type ParsedExternalAnnouncement,
  TEKNOLOJIK_OGRETMENLER_BASE_URL,
  parseRssFeedXml,
  parseWordPressPostsPayload,
} from './src/utils/sourceFeeds.ts';
import {
  hashPasscode,
  issueTeacherUnlockToken,
  validatePasscodeFormat,
  verifyPasscode,
  verifyTeacherUnlockToken,
} from './src/utils/teacherPasscode.ts';

const PORT = 3000;
const UPLOADS_DIR = path.resolve(process.cwd(), 'uploads');
const MEDIA_IMAGES_DIR = path.resolve(UPLOADS_DIR, 'media');
const STUDY_PDFS_DIR = path.resolve(UPLOADS_DIR, 'pdfs');
for (const dir of [UPLOADS_DIR, MEDIA_IMAGES_DIR, STUDY_PDFS_DIR]) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

const TEACHER_UNLOCK_SECRET = APP_SESSION_SECRET;

const authAttemptTracker = new Map<string, number[]>();
const AUTH_WINDOW_MS = 10 * 60 * 1000;
const AUTH_MAX_FAILURES = 10;

function checkAuthRateLimit(key: string): boolean {
  const now = Date.now();
  const recent = (authAttemptTracker.get(key) ?? []).filter((ts) => now - ts < AUTH_WINDOW_MS);
  authAttemptTracker.set(key, recent);
  return recent.length < AUTH_MAX_FAILURES;
}

function recordAuthFailure(key: string): void {
  const now = Date.now();
  const recent = (authAttemptTracker.get(key) ?? []).filter((ts) => now - ts < AUTH_WINDOW_MS);
  recent.push(now);
  authAttemptTracker.set(key, recent);
}

function clearAuthFailures(key: string): void {
  authAttemptTracker.delete(key);
}

const IMAGE_MIME_MAP: Record<string, string> = {
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.png': 'image/png',
  '.webp': 'image/webp',
};

const gameStorage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, UPLOADS_DIR);
  },
  filename: (_req, file, cb) => {
    const safeExt = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '');
    const safeBase = path
      .basename(file.originalname, path.extname(file.originalname))
      .replace(/[^a-zA-Z0-9_-]/g, '_')
      .slice(0, 40);
    cb(null, `${Date.now()}-${safeBase || 'oyun'}${safeExt}`);
  },
});

const uploadGameFile = multer({
  storage: gameStorage,
  limits: { fileSize: 25 * 1024 * 1024 },
});

const uploadPdfMemory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 15 * 1024 * 1024 },
});

const uploadAnnouncementPhoto = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, MEDIA_IMAGES_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).toLowerCase();
      const safeExt = IMAGE_MIME_MAP[ext] ? ext : '.jpg';
      const safeBase = path
        .basename(file.originalname, path.extname(file.originalname))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 32);
      cb(null, `${Date.now()}-${safeBase || 'duyuru'}${safeExt}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!IMAGE_MIME_MAP[ext]) {
      cb(new Error('Yalnızca JPG, PNG veya WEBP görselleri yüklenebilir.'));
      return;
    }
    cb(null, true);
  },
});

const uploadStudyPdfDisk = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, STUDY_PDFS_DIR),
    filename: (_req, file, cb) => {
      const safeBase = path
        .basename(file.originalname, path.extname(file.originalname))
        .replace(/[^a-zA-Z0-9_-]/g, '_')
        .slice(0, 40);
      cb(null, `${Date.now()}-${safeBase || 'ders-notu'}.pdf`);
    },
  }),
  limits: { fileSize: 25 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (ext !== '.pdf' && file.mimetype !== 'application/pdf') {
      cb(new Error('Yalnızca .pdf uzantılı dosyalar yüklenebilir.'));
      return;
    }
    cb(null, true);
  },
});

interface HydratedAuthRequest extends AuthRequest {
  dbUser?: AuthUserProfile;
  studentProfile?: StudentRecord | null;
}

const attachDbUser = async (
  req: HydratedAuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  try {
    const uid = req.user?.uid;
    const email = req.user?.email;
    if (!uid || !email) {
      res.status(401).json({ error: 'Kullanıcı kimliği veya e-posta bilgisi doğrulanamadı.' });
      return;
    }
    const dbUser = await syncAuthenticatedUser(
      uid,
      email,
      typeof req.user?.name === 'string' ? req.user.name : email.split('@')[0],
      typeof req.user?.picture === 'string' ? req.user.picture : null,
    );
    req.dbUser = dbUser;
    req.studentProfile = await getStudentByUserId(dbUser.id);
    next();
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Kullanıcı oturumu senkronize edilemedi.';
    res.status(500).json({ error: message });
  }
};

const requireTeacher = (
  req: HydratedAuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.dbUser || req.dbUser.role !== 'teacher') {
    res.status(403).json({
      error: 'Bu alana yalnızca Öğretmen / Yönetici (Reis Bedir) erişebilir.',
    });
    return;
  }
  next();
};

const requireTeacherUnlocked = (
  req: HydratedAuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  const token = req.header('X-Teacher-Unlock');
  if (!req.dbUser || !verifyTeacherUnlockToken(token, req.dbUser.email, TEACHER_UNLOCK_SECRET)) {
    res.status(403).json({
      error: 'Öğretmen paneli kilidini açmak için giriş şifrenizi girin.',
      code: 'TEACHER_LOCK_REQUIRED',
    });
    return;
  }
  next();
};

function comparePlaintextTimingSafe(a: string, b: string): boolean {
  const da = crypto.createHash('sha256').update(a).digest();
  const dbHash = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(da, dbHash);
}

function parseNumericId(raw: string): number | null {
  const num = Number(raw);
  return Number.isInteger(num) && num > 0 ? num : null;
}

function runMulterSingle(
  mw: ReturnType<typeof uploadGameFile.single>,
  maxMb: number,
) {
  return (req: HydratedAuthRequest, res: Response, next: NextFunction): void => {
    mw(req, res, (err: unknown) => {
      if (!err) {
        next();
        return;
      }
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          res.status(400).json({
            error: `Yüklenen dosya çok büyük. En fazla ${maxMb} MB boyutunda dosya yüklenebilir.`,
          });
          return;
        }
        res.status(400).json({ error: `Dosya yükleme hatası: ${err.message}` });
        return;
      }
      const message = err instanceof Error ? err.message : 'Dosya yüklenemedi.';
      res.status(400).json({ error: message });
    });
  };
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '5mb' }));

  // Force download for uploaded game files so HTML uploads never execute on the app origin
  app.use('/uploads', (req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'attachment');
    next();
  }, express.static(UPLOADS_DIR));

  // Safe inline media routes restricted strictly to allowlisted image and PDF extensions
  app.get('/api/media/image/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    const ext = path.extname(safeName).toLowerCase();
    const contentType = IMAGE_MIME_MAP[ext];
    if (!contentType) {
      res.status(400).json({ error: 'Geçersiz görsel formatı.' });
      return;
    }
    const resolved = path.resolve(MEDIA_IMAGES_DIR, safeName);
    if (!resolved.startsWith(MEDIA_IMAGES_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'Görsel bulunamadı.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Type', contentType);
    res.sendFile(resolved);
  });

  app.get('/api/media/pdf/:filename', (req, res) => {
    const safeName = path.basename(req.params.filename);
    if (path.extname(safeName).toLowerCase() !== '.pdf') {
      res.status(400).json({ error: 'Geçersiz PDF dosyası.' });
      return;
    }
    const resolved = path.resolve(STUDY_PDFS_DIR, safeName);
    if (!resolved.startsWith(STUDY_PDFS_DIR + path.sep) || !fs.existsSync(resolved)) {
      res.status(404).json({ error: 'PDF dosyası bulunamadı.' });
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', 'inline');
    res.setHeader('Content-Type', 'application/pdf');
    res.sendFile(resolved);
  });

  // Public Health, SEO Routes, Non-PII Summary, Calendar & Appointments
  app.get('/robots.txt', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`).replace(/\/+$/, '');
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.send(`User-agent: *\nAllow: /\nDisallow: /api/\nSitemap: ${baseUrl}/sitemap.xml\n`);
  });

  app.get('/sitemap.xml', (req, res) => {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host') || 'localhost:3000'}`).replace(/\/+$/, '');
    const pages = ['ana-sayfa', 'duyurular', 'projeler', 'dergilerimiz', 'kaynaklarimiz', 'uygulamalar', 'iletisim'];
    const lastMod = new Date().toISOString().slice(0, 10);
    const urlsXml = pages
      .map(
        (slug) =>
          `  <url>\n    <loc>${baseUrl}/#${slug}</loc>\n    <lastmod>${lastMod}</lastmod>\n    <changefreq>weekly</changefreq>\n    <priority>${slug === 'ana-sayfa' ? '1.0' : '0.8'}</priority>\n  </url>`,
      )
      .join('\n');
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    res.send(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>`);
  });

  let lastFeedSyncAt = 0;
  let inFlightFeedSync: Promise<number> | null = null;
  const FEED_SYNC_TTL_MS = 30 * 60 * 1000;

  async function fetchAndSyncWordPressFeed(
    rawUrl: string,
    actorUserId?: number | null,
    sourceLabel = 'Teknolojik Öğretmenler',
  ): Promise<number> {
    const targetUrl = rawUrl.trim().replace(/\/+$/, '');
    const apiUrl = `${targetUrl}/wp-json/wp/v2/posts?_embed&per_page=6`;
    let items: ParsedExternalAnnouncement[] = [];

    try {
      const response = await fetch(apiUrl, {
        headers: {
          Accept: 'application/json',
          'User-Agent': 'ReisBStudio/1.0 (+https://www.teknolojikogretmenler.com/)',
        },
        signal: AbortSignal.timeout(5500),
      });
      if (response.ok) {
        const json = (await response.json()) as unknown;
        items = parseWordPressPostsPayload(json, sourceLabel);
      }
    } catch {
      // Fall back to RSS feed below
    }

    if (items.length === 0) {
      const rssUrl = `${targetUrl}/feed/`;
      const rssRes = await fetch(rssUrl, {
        headers: {
          Accept: 'application/rss+xml, application/xml, text/xml',
          'User-Agent': 'ReisBStudio/1.0 (+https://www.teknolojikogretmenler.com/)',
        },
        signal: AbortSignal.timeout(5500),
      });
      if (!rssRes.ok) {
        throw new Error(
          `Kaynak site (${rssRes.status}) yanıt vermedi. WordPress REST API veya RSS akışının açık olduğundan emin olun.`,
        );
      }
      const xml = await rssRes.text();
      items = parseRssFeedXml(xml, sourceLabel);
    }

    if (items.length === 0) {
      return 0;
    }

    return upsertExternalAnnouncements(items.slice(0, 6), actorUserId ?? null);
  }

  async function syncTeknolojikOgretmenlerIfStale(force = false): Promise<number> {
    const now = Date.now();
    if (!force && now - lastFeedSyncAt < FEED_SYNC_TTL_MS) {
      return 0;
    }
    if (inFlightFeedSync) {
      return inFlightFeedSync;
    }
    inFlightFeedSync = (async () => {
      try {
        const cms = await getSiteCmsSettings();
        const sourceUrl = cms.wordpressUrl?.trim() || TEKNOLOJIK_OGRETMENLER_BASE_URL;
        const sourceLabel = sourceUrl.includes('teknolojikogretmenler.com')
          ? 'Teknolojik Öğretmenler'
          : new URL(sourceUrl).hostname.replace(/^www\./, '');
        const count = await fetchAndSyncWordPressFeed(sourceUrl, null, sourceLabel);
        lastFeedSyncAt = Date.now();
        return count;
      } catch (err) {
        console.warn('[FEED SYNC WARN]:', err instanceof Error ? err.message : err);
        lastFeedSyncAt = Date.now() - FEED_SYNC_TTL_MS + 60_000;
        return 0;
      } finally {
        inFlightFeedSync = null;
      }
    })();
    return inFlightFeedSync;
  }

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.get('/api/public/overview', async (_req, res) => {
    try {
      await syncTeknolojikOgretmenlerIfStale();
      const [counts, publicAnnouncements, siteCms, showcase] = await Promise.all([
        getPublicAggregateCounts(),
        listPublicAnnouncements(12),
        getSiteCmsSettings(),
        listPublicProjectShowcase(),
      ]);
      res.json({ counts, announcements: publicAnnouncements, siteCms, showcase });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Özet istatistikler alınamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/public/appointments/slots', async (req, res) => {
    try {
      const dateParam = typeof req.query.date === 'string' ? req.query.date.trim() : '';
      if (!isValidIsoDate(dateParam)) {
        res.status(400).json({ error: 'Geçerli bir tarih parametresi (YYYY-AA-GG) gereklidir.' });
        return;
      }
      const bookedSlots = await listBookedSlotsForDate(dateParam);
      res.json({
        date: dateParam,
        allSlots: APPOINTMENT_TIME_SLOTS,
        bookedSlots,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Uygun saat dilimleri alınamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/public/appointments', async (req, res) => {
    try {
      const body = req.body as {
        fullName?: string;
        email?: string;
        classOrOrg?: string;
        topic?: string;
        appointmentDate?: string;
        appointmentSlot?: string;
        message?: string;
      };
      const validationError = validateAppointmentInput(body);
      if (validationError) {
        res.status(400).json({ error: validationError });
        return;
      }
      const created = await createAppointment({
        fullName: body.fullName!,
        email: body.email!,
        classOrOrg: body.classOrOrg,
        topic: body.topic!,
        appointmentDate: body.appointmentDate!,
        appointmentSlot: body.appointmentSlot!,
        message: body.message!,
      });
      await recordAuditLog({
        actorEmail: created.email,
        actorRole: 'visitor',
        action: 'PUBLIC_APPOINTMENT_BOOKED',
        entityType: 'appointment',
        entityId: created.id,
        details: `${created.fullName} — ${created.appointmentDate} ${created.appointmentSlot} (${created.topic})`,
      });
      res.status(201).json({ appointment: created });
    } catch (error) {
      if (error instanceof Error && error.message === 'SLOT_TAKEN') {
        res.status(409).json({
          error: 'Seçtiğiniz tarih ve saat dilimi az önce doldu. Lütfen başka bir saat seçin.',
        });
        return;
      }
      const message = error instanceof Error ? error.message : 'Randevu talebi kaydedilemedi.';
      res.status(500).json({ error: message });
    }
  });

  // --- Direct App Authentication (Mail-Only Student Login & Teacher Passcode Login) ---
  app.get('/api/auth/teacher-status', async (_req, res) => {
    try {
      const dbHash = await getTeacherPasscodeHash(TEACHER_ADMIN_EMAIL);
      const envDefault = Boolean(process.env.TEACHER_PANEL_PASSCODE?.trim());
      res.json({
        hasPasscode: Boolean(dbHash || envDefault),
        usesEnvDefault: !dbHash && envDefault,
        teacherEmailHint: TEACHER_ADMIN_EMAIL,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğretmen giriş durumu sorgulanamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/teacher-setup', async (req, res) => {
    try {
      const dbHash = await getTeacherPasscodeHash(TEACHER_ADMIN_EMAIL);
      const envPass = process.env.TEACHER_PANEL_PASSCODE?.trim();
      if (dbHash || envPass) {
        res.status(409).json({
          error: 'Öğretmen şifresi zaten tanımlanmış. Şifrenizle giriş yapın.',
        });
        return;
      }
      const { passcode } = req.body as { passcode?: string };
      const validationErr = validatePasscodeFormat(passcode);
      if (validationErr) {
        res.status(400).json({ error: validationErr });
        return;
      }
      const hash = await hashPasscode(passcode!);
      await upsertTeacherPasscodeHash(TEACHER_ADMIN_EMAIL, hash);

      const dbUser = await syncAuthenticatedUser(
        `teacher:${TEACHER_ADMIN_EMAIL}`,
        TEACHER_ADMIN_EMAIL,
        'Reis Bedir',
        null,
      );
      const [studentProfile, classesList] = await Promise.all([
        getStudentByUserId(dbUser.id),
        listClasses(),
      ]);
      const sessionToken = issueAppSessionToken(
        {
          uid: dbUser.uid,
          email: dbUser.email,
          name: dbUser.fullName,
          role: 'teacher',
        },
        APP_SESSION_SECRET,
      );
      const unlockToken = issueTeacherUnlockToken(dbUser.email, TEACHER_UNLOCK_SECRET);

      await recordAuditLog({
        actorUserId: dbUser.id,
        actorEmail: dbUser.email,
        actorRole: 'teacher',
        action: 'TEACHER_PASSCODE_SETUP',
        entityType: 'teacher_settings',
        details: 'Öğretmen şifresi ilk kurulumda belirlendi ve oturum açıldı.',
      });

      res.status(201).json({
        sessionToken,
        unlockToken,
        user: dbUser,
        studentProfile,
        classes: classesList,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğretmen şifresi oluşturulamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/teacher-login', async (req, res) => {
    try {
      const rateKey = `teacher-login:${req.ip || 'unknown'}`;
      if (!checkAuthRateLimit(rateKey)) {
        res.status(429).json({
          error: 'Çok fazla hatalı şifre denemesi yapıldı. Lütfen birkaç dakika sonra tekrar deneyin.',
        });
        return;
      }

      const { passcode } = req.body as { passcode?: string };
      if (!passcode || typeof passcode !== 'string' || !passcode.trim()) {
        res.status(400).json({ error: 'Lütfen öğretmen giriş şifresini girin.' });
        return;
      }

      const dbHash = await getTeacherPasscodeHash(TEACHER_ADMIN_EMAIL);
      const envPass = process.env.TEACHER_PANEL_PASSCODE?.trim();

      let valid = false;
      if (dbHash) {
        valid = await verifyPasscode(passcode, dbHash);
      } else if (envPass) {
        valid = comparePlaintextTimingSafe(passcode.trim(), envPass);
      } else {
        res.status(400).json({
          error: 'Henüz öğretmen giriş şifresi belirlenmemiş. İlk şifreyi oluşturarak devam edebilirsiniz.',
        });
        return;
      }

      if (!valid) {
        recordAuthFailure(rateKey);
        res.status(401).json({ error: 'Öğretmen giriş şifresi hatalı.' });
        return;
      }

      clearAuthFailures(rateKey);
      const dbUser = await syncAuthenticatedUser(
        `teacher:${TEACHER_ADMIN_EMAIL}`,
        TEACHER_ADMIN_EMAIL,
        'Reis Bedir',
        null,
      );
      const [studentProfile, classesList] = await Promise.all([
        getStudentByUserId(dbUser.id),
        listClasses(),
      ]);
      const sessionToken = issueAppSessionToken(
        {
          uid: dbUser.uid,
          email: dbUser.email,
          name: dbUser.fullName,
          role: 'teacher',
        },
        APP_SESSION_SECRET,
      );
      const unlockToken = issueTeacherUnlockToken(dbUser.email, TEACHER_UNLOCK_SECRET);

      await recordAuditLog({
        actorUserId: dbUser.id,
        actorEmail: dbUser.email,
        actorRole: 'teacher',
        action: 'TEACHER_DIRECT_LOGIN',
        entityType: 'teacher_settings',
        details: 'Öğretmen şifresiyle yönetici oturumu açıldı.',
      });

      res.json({
        sessionToken,
        unlockToken,
        user: dbUser,
        studentProfile,
        classes: classesList,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğretmen girişi yapılamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/auth/student-mail-login', async (req, res) => {
    try {
      const body = req.body as { email?: string; fullName?: string };
      const normEmail = normalizeAuthEmail(body.email);

      if (!isValidEmailAddress(normEmail)) {
        res.status(400).json({ error: 'Lütfen geçerli bir e-posta adresi girin (ör. ad.soyad@gmail.com).' });
        return;
      }

      // Strictly prevent student mail-only endpoint from accessing teacher accounts
      const existingRole = await getUserRoleByEmail(normEmail);
      if (isTeacherEmail(normEmail) || existingRole === 'teacher') {
        res.status(403).json({
          error: 'Bu e-posta öğretmen yönetici hesabına aittir. Lütfen "Öğretmen Girişi" bölümünden şifrenizle giriş yapın.',
        });
        return;
      }

      const providedName = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      const cleanName = providedName || normEmail.split('@')[0];
      const mailUid = buildMailAuthUid(normEmail);

      const dbUser = await syncAuthenticatedUser(mailUid, normEmail, cleanName, null);
      const [studentProfile, classesList] = await Promise.all([
        getStudentByUserId(dbUser.id),
        listClasses(),
      ]);

      const sessionToken = issueAppSessionToken(
        {
          uid: dbUser.uid,
          email: dbUser.email,
          name: dbUser.fullName,
          role: 'student',
        },
        APP_SESSION_SECRET,
      );

      await recordAuditLog({
        actorUserId: dbUser.id,
        actorEmail: dbUser.email,
        actorRole: 'student',
        action: 'STUDENT_MAIL_LOGIN',
        entityType: 'user',
        entityId: dbUser.id,
        details: `${dbUser.email} mail hesabıyla öğrenci oturumu açıldı.`,
      });

      res.json({
        sessionToken,
        user: dbUser,
        studentProfile,
        classes: classesList,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mail hesabıyla giriş yapılamadı.';
      res.status(500).json({ error: message });
    }
  });

  // --- Authenticated Identity & Student Onboarding ---
  app.get('/api/me', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const classesList = await listClasses();
      res.json({
        user: req.dbUser,
        studentProfile: req.studentProfile,
        classes: classesList,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Profil bilgileri alınamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/student/onboarding', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as {
        firstName?: string;
        lastName?: string;
        grade?: string;
        section?: string;
        branch?: string;
        studentNumber?: string;
        englishLevel?: string;
        bio?: string;
      };

      if (!body.firstName?.trim() || !body.lastName?.trim() || !body.grade?.trim() || !body.section?.trim() || !body.branch?.trim()) {
        res.status(400).json({ error: 'Ad, soyad, sınıf, şube ve branş alanları zorunludur.' });
        return;
      }

      const cleanSection = normalizeSectionForGrade(body.grade, body.section);
      const profile = await upsertStudentOnboarding(req.dbUser!.id, {
        firstName: body.firstName,
        lastName: body.lastName,
        grade: body.grade,
        section: cleanSection,
        branch: body.branch,
        studentNumber: body.studentNumber,
        englishLevel: body.englishLevel,
        bio: body.bio,
      });

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'STUDENT_PROFILE_UPDATE',
        entityType: 'student',
        entityId: profile.id,
        details: `${profile.firstName} ${profile.lastName} (${profile.grade} - ${profile.section}) profilini güncelledi.`,
      });

      res.json({ studentProfile: profile });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğrenci kaydı tamamlanamadı.';
      res.status(500).json({ error: message });
    }
  });

  // --- Student / Teacher Unified Dashboard ---
  app.get('/api/dashboard', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const isTeacher = req.dbUser!.role === 'teacher';
      const studentId = req.studentProfile?.id ?? null;
      const [
        announcementsList,
        tasksList,
        badgesList,
        messagesList,
        gamesList,
        projectsList,
        examsList,
        studyPdfList,
        studentsList,
        recentLogs,
      ] = await Promise.all([
        listAnnouncements(),
        listTasksForStudent(studentId),
        isTeacher
          ? listAllBadges()
          : studentId
            ? listBadgesForStudent(studentId)
            : Promise.resolve([]),
        isTeacher
          ? listAllMessagesForTeacher()
          : studentId
            ? listMessagesForStudent(studentId)
            : Promise.resolve([]),
        listGames(),
        listProjects(),
        listExams(),
        listStudyPdfs(),
        isTeacher ? listAllStudentsWithStats() : Promise.resolve([]),
        isTeacher ? listAuditLogs() : listAuditLogs(req.dbUser!.email),
      ]);

      const scopedGames = isTeacher
        ? gamesList
        : studentId
          ? gamesList.filter((g) => g.studentId === studentId)
          : [];
      const scopedProjects = isTeacher
        ? projectsList
        : studentId
          ? projectsList.filter((p) => p.studentId === studentId)
          : [];
      const scopedExams = isTeacher
        ? examsList
        : studentId
          ? examsList.filter((e) => e.studentId === studentId)
          : [];
      const leaderboard = isTeacher ? computeStudentLeaderboard(studentsList) : [];

      res.json({
        announcements: announcementsList,
        tasks: tasksList,
        badges: badgesList,
        messages: messagesList,
        games: scopedGames,
        projects: scopedProjects,
        exams: scopedExams,
        studyPdfs: studyPdfList,
        leaderboard,
        recentLogs,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Dashboard verileri yüklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/tasks/:id/toggle', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const taskId = parseNumericId(req.params.id);
      if (!taskId) {
        res.status(400).json({ error: 'Geçersiz görev numarası.' });
        return;
      }
      if (!req.studentProfile) {
        res.status(400).json({ error: 'Görev tamamlamak için önce öğrenci profilinizi tamamlayın.' });
        return;
      }
      const result = await toggleTaskCompletion(taskId, req.studentProfile.id);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: result.completed ? 'TASK_COMPLETED' : 'TASK_UNCHECKED',
        entityType: 'task',
        entityId: taskId,
        details: `"${result.taskTitle}" görevi (${result.pointsDelta >= 0 ? '+' : ''}${result.pointsDelta} puan).`,
      });
      const updatedProfile = await getStudentByUserId(req.dbUser!.id);
      res.json({ ...result, studentProfile: updatedProfile });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Görev durumu güncellenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/messages/:id/read', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const msgId = parseNumericId(req.params.id);
      if (!msgId || !req.studentProfile) {
        res.status(400).json({ error: 'Geçersiz mesaj veya profil.' });
        return;
      }
      const ok = await markMessageRead(msgId, req.studentProfile.id);
      res.json({ ok });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mesaj okundu olarak işaretlenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/student/messages', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      if (!req.studentProfile) {
        res.status(400).json({ error: 'Öğretmene mesaj göndermek için öğrenci profilinizi tamamlayın.' });
        return;
      }
      const { subject, body } = req.body as { subject?: string; body?: string };
      if (!subject?.trim() || !body?.trim()) {
        res.status(400).json({ error: 'Konu ve mesaj metni alanları zorunludur.' });
        return;
      }
      const senderName = `${req.studentProfile.firstName} ${req.studentProfile.lastName}`;
      const msg = await sendMessageFromStudent({
        senderUserId: req.dbUser!.id,
        studentId: req.studentProfile.id,
        senderName,
        subject,
        body,
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'STUDENT_SEND_MESSAGE',
        entityType: 'message',
        entityId: msg.id,
        details: `${senderName} öğretmene mesaj gönderdi: "${msg.subject}"`,
      });
      res.status(201).json({ message: msg });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mesaj gönderilemedi.';
      res.status(500).json({ error: message });
    }
  });

  // --- Teacher Passcode Lock Endpoints ---
  app.get('/api/admin/lock/status', requireAuth, attachDbUser, requireTeacher, async (req: HydratedAuthRequest, res) => {
    try {
      const dbHash = await getTeacherPasscodeHash(req.dbUser!.email);
      const envDefault = Boolean(process.env.TEACHER_PANEL_PASSCODE?.trim());
      res.json({
        hasPasscode: Boolean(dbHash || envDefault),
        usesEnvDefault: !dbHash && envDefault,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Kilit durumu sorgulanamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/lock/setup', requireAuth, attachDbUser, requireTeacher, async (req: HydratedAuthRequest, res) => {
    try {
      const dbHash = await getTeacherPasscodeHash(req.dbUser!.email);
      if (dbHash) {
        res.status(409).json({ error: 'Öğretmen paneli şifresi zaten tanımlı. Giriş yapmak için kilidi açın.' });
        return;
      }
      const { passcode } = req.body as { passcode?: string };
      const validationErr = validatePasscodeFormat(passcode);
      if (validationErr) {
        res.status(400).json({ error: validationErr });
        return;
      }
      const hash = await hashPasscode(passcode!);
      await upsertTeacherPasscodeHash(req.dbUser!.email, hash);
      const unlockToken = issueTeacherUnlockToken(req.dbUser!.email, TEACHER_UNLOCK_SECRET);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'TEACHER_PASSCODE_SETUP',
        entityType: 'teacher_settings',
        details: 'Öğretmen paneli giriş şifresi belirlendi.',
      });
      res.status(201).json({ unlockToken });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Şifre oluşturulamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/lock/unlock', requireAuth, attachDbUser, requireTeacher, async (req: HydratedAuthRequest, res) => {
    try {
      const { passcode } = req.body as { passcode?: string };
      if (!passcode || typeof passcode !== 'string') {
        res.status(400).json({ error: 'Lütfen öğretmen paneli şifresini girin.' });
        return;
      }
      const dbHash = await getTeacherPasscodeHash(req.dbUser!.email);
      const envPass = process.env.TEACHER_PANEL_PASSCODE?.trim();

      let valid = false;
      if (dbHash) {
        valid = await verifyPasscode(passcode, dbHash);
      } else if (envPass) {
        valid = comparePlaintextTimingSafe(passcode.trim(), envPass);
      } else {
        res.status(400).json({ error: 'Henüz öğretmen paneli şifresi belirlenmemiş.' });
        return;
      }

      if (!valid) {
        res.status(401).json({ error: 'Öğretmen paneli şifresi hatalı.' });
        return;
      }

      const unlockToken = issueTeacherUnlockToken(req.dbUser!.email, TEACHER_UNLOCK_SECRET);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'TEACHER_PANEL_UNLOCKED',
        entityType: 'teacher_settings',
        details: 'Öğretmen paneli kilidi başarıyla açıldı.',
      });
      res.json({ unlockToken });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Şifre doğrulanamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/lock/change', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const { currentPasscode, newPasscode } = req.body as {
        currentPasscode?: string;
        newPasscode?: string;
      };
      const dbHash = await getTeacherPasscodeHash(req.dbUser!.email);
      const envPass = process.env.TEACHER_PANEL_PASSCODE?.trim();
      if (dbHash) {
        if (!currentPasscode || !(await verifyPasscode(currentPasscode, dbHash))) {
          res.status(401).json({ error: 'Mevcut şifre doğrulanamadı.' });
          return;
        }
      } else if (envPass) {
        if (!currentPasscode || !comparePlaintextTimingSafe(currentPasscode.trim(), envPass)) {
          res.status(401).json({ error: 'Mevcut şifre doğrulanamadı.' });
          return;
        }
      }

      const validationErr = validatePasscodeFormat(newPasscode);
      if (validationErr) {
        res.status(400).json({ error: validationErr });
        return;
      }
      const nextHash = await hashPasscode(newPasscode!);
      await upsertTeacherPasscodeHash(req.dbUser!.email, nextHash);
      const unlockToken = issueTeacherUnlockToken(req.dbUser!.email, TEACHER_UNLOCK_SECRET);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'TEACHER_PASSCODE_CHANGED',
        entityType: 'teacher_settings',
        details: 'Öğretmen paneli giriş şifresi güncellendi.',
      });
      res.json({ unlockToken });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Şifre güncellenemedi.';
      res.status(500).json({ error: message });
    }
  });

  // --- Teacher Admin Panel Routes (Strict RBAC + Passcode Lock) ---
  app.get('/api/admin/overview', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (_req: HydratedAuthRequest, res) => {
    try {
      const [
        studentsList,
        classesList,
        announcementsList,
        tasksList,
        badgesList,
        messagesList,
        logs,
        gamesList,
        projectsList,
        examsList,
        studyPdfList,
        appointmentsList,
        siteCms,
      ] = await Promise.all([
        listAllStudentsWithStats(),
        listClasses(),
        listAnnouncements(),
        listTasksForStudent(null),
        listAllBadges(),
        listAllMessagesForTeacher(),
        listAuditLogs(),
        listGames(),
        listProjects(),
        listExams(),
        listStudyPdfs(),
        listAppointments(),
        getSiteCmsSettings(),
      ]);

      res.json({
        students: studentsList,
        classes: classesList,
        announcements: announcementsList,
        tasks: tasksList,
        badges: badgesList,
        messages: messagesList,
        auditLogs: logs,
        games: gamesList,
        projects: projectsList,
        exams: examsList,
        studyPdfs: studyPdfList,
        appointments: appointmentsList,
        siteCms,
        leaderboard: computeStudentLeaderboard(studentsList),
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Yönetici paneli verileri yüklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/appointments/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz randevu ID.' });
        return;
      }
      const { status, teacherNote } = req.body as {
        status?: AppointmentStatus;
        teacherNote?: string;
      };
      const allowedStatuses: AppointmentStatus[] = ['Bekliyor', 'Onaylandı', 'Tamamlandı', 'İptal'];
      if (!status || !allowedStatuses.includes(status)) {
        res.status(400).json({ error: 'Geçerli bir randevu durumu seçin.' });
        return;
      }
      const updated = await updateAppointmentStatus(id, status, teacherNote);
      if (!updated) {
        res.status(404).json({ error: 'Randevu kaydı bulunamadı.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_APPOINTMENT_UPDATED',
        entityType: 'appointment',
        entityId: id,
        details: `${updated.fullName} randevusu "${updated.status}" olarak güncellendi.`,
      });
      res.json({ appointment: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Randevu durumu güncellenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/appointments/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz randevu ID.' });
        return;
      }
      const deleted = await deleteAppointment(id);
      res.json({ deleted });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Randevu silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.put('/api/admin/site-settings', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as Partial<SiteCmsSettings>;
      if (body.wordpressUrl?.trim()) {
        const urlErr = validateSafeWordPressUrl(body.wordpressUrl);
        if (urlErr) {
          res.status(400).json({ error: urlErr });
          return;
        }
      }
      const current = await getSiteCmsSettings();
      const saved = await upsertSiteCmsSettings({
        seoTitle: body.seoTitle ?? current.seoTitle,
        seoDescription: body.seoDescription ?? current.seoDescription,
        seoKeywords: body.seoKeywords ?? current.seoKeywords,
        heroTitle: body.heroTitle ?? current.heroTitle,
        heroSubtitle: body.heroSubtitle ?? current.heroSubtitle,
        brandSlogan: body.brandSlogan ?? current.brandSlogan,
        welcomeTitle: body.welcomeTitle ?? current.welcomeTitle,
        welcomeBody: body.welcomeBody ?? current.welcomeBody,
        wordpressUrl: body.wordpressUrl !== undefined ? body.wordpressUrl?.trim() || null : current.wordpressUrl,
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_SITE_CMS_UPDATED',
        entityType: 'site_settings',
        details: 'Kurumsal sayfa metinleri, SEO ayarları ve içerik yönetimi güncellendi.',
      });
      res.json({ siteCms: saved });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Site & SEO ayarları kaydedilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/wordpress/sync', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as { wordpressUrl?: string };
      const current = await getSiteCmsSettings();
      const targetUrl = (
        body.wordpressUrl ??
        current.wordpressUrl ??
        TEKNOLOJIK_OGRETMENLER_BASE_URL
      )
        .trim()
        .replace(/\/+$/, '');
      if (!targetUrl) {
        res.status(400).json({ error: 'Lütfen önce geçerli bir WordPress site adresi (https://...) girin.' });
        return;
      }
      const urlErr = validateSafeWordPressUrl(targetUrl);
      if (urlErr) {
        res.status(400).json({ error: urlErr });
        return;
      }

      const sourceLabel = targetUrl.includes('teknolojikogretmenler.com')
        ? 'Teknolojik Öğretmenler'
        : new URL(targetUrl).hostname.replace(/^www\./, '');
      const importedCount = await fetchAndSyncWordPressFeed(
        targetUrl,
        req.dbUser!.id,
        sourceLabel,
      );
      lastFeedSyncAt = Date.now();

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_WORDPRESS_SYNC',
        entityType: 'announcement',
        details: `${targetUrl} (${sourceLabel}) adresinden ${importedCount} içerik duyuru havuzuna aktarıldı.`,
      });

      res.json({
        importedCount,
        message:
          importedCount > 0
            ? `${sourceLabel} kaynağından ${importedCount} yeni duyuru eklendi.`
            : `${sourceLabel} duyuruları zaten güncel durumda.`,
      });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'Kaynak duyurular senkronize edilirken bağlantı hatası oluştu.';
      res.status(502).json({ error: message });
    }
  });

  app.patch('/api/admin/projects/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz proje ID.' });
        return;
      }
      const { teacherFeedback, teacherScore } = req.body as {
        teacherFeedback?: string;
        teacherScore?: number | null;
      };
      if (typeof teacherFeedback !== 'string' && teacherScore === undefined) {
        res.status(400).json({ error: 'Değerlendirme notu veya puanı gereklidir.' });
        return;
      }
      const updated = await updateProjectFeedback(id, teacherFeedback ?? '', teacherScore);
      if (!updated) {
        res.status(404).json({ error: 'Proje taslağı bulunamadı.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'PROJECT_REVIEWED',
        entityType: 'project',
        entityId: id,
        details: `"${updated.aiResult.projectTitle}" taslağına öğretmen değerlendirmesi${updated.teacherScore !== null && updated.teacherScore !== undefined ? ` (${updated.teacherScore}/100 puan)` : ''} eklendi.`,
      });
      res.json({ project: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Proje değerlendirmesi kaydedilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/students', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as {
        email?: string;
        firstName?: string;
        lastName?: string;
        grade?: string;
        section?: string;
        branch?: string;
        studentNumber?: string;
        englishLevel?: string;
      };
      if (!body.email?.trim() || !body.firstName?.trim() || !body.lastName?.trim() || !body.grade?.trim() || !body.section?.trim()) {
        res.status(400).json({ error: 'E-posta, ad, soyad, sınıf ve şube zorunludur.' });
        return;
      }

      const cleanSection = normalizeSectionForGrade(body.grade, body.section);
      const created = await createStudentByTeacher({
        email: body.email,
        firstName: body.firstName,
        lastName: body.lastName,
        grade: body.grade,
        section: cleanSection,
        branch: body.branch || 'Bilişim Teknolojileri',
        studentNumber: body.studentNumber,
        englishLevel: body.englishLevel,
      });

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_CREATE_STUDENT',
        entityType: 'student',
        entityId: created.id,
        details: `${created.firstName} ${created.lastName} (${created.grade}-${created.section}) eklendi.`,
      });

      res.status(201).json({ student: created });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğrenci eklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/students/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const studentId = parseNumericId(req.params.id);
      if (!studentId) {
        res.status(400).json({ error: 'Geçersiz öğrenci ID.' });
        return;
      }
      const patchBody = { ...req.body } as Record<string, unknown>;
      if (typeof patchBody.section === 'string') {
        patchBody.section = normalizeSectionForGrade(
          typeof patchBody.grade === 'string' ? patchBody.grade : '',
          patchBody.section,
        );
      }
      const updated = await updateStudentByTeacher(studentId, patchBody);
      if (!updated) {
        res.status(404).json({ error: 'Öğrenci bulunamadı.' });
        return;
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_UPDATE_STUDENT',
        entityType: 'student',
        entityId: studentId,
        details: `${updated.firstName} ${updated.lastName} bilgileri güncellendi.`,
      });
      res.json({ student: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğrenci güncellenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/students/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const studentId = parseNumericId(req.params.id);
      if (!studentId) {
        res.status(400).json({ error: 'Geçersiz öğrenci ID.' });
        return;
      }
      const result = await deleteStudentByTeacher(studentId);
      if (!result.deleted) {
        res.status(404).json({ error: 'Öğrenci bulunamadı.' });
        return;
      }
      for (const fileUrl of result.uploadedFileUrls) {
        if (fileUrl.startsWith('/uploads/')) {
          const resolved = path.resolve(UPLOADS_DIR, path.basename(fileUrl));
          if (resolved.startsWith(UPLOADS_DIR) && fs.existsSync(resolved)) {
            fs.unlinkSync(resolved);
          }
        }
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_DELETE_STUDENT',
        entityType: 'student',
        entityId: studentId,
        details: `${result.studentName || `#${studentId}`} öğrenci hesabı ve tüm gönderileri silindi.`,
      });
      res.json({ deleted: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Öğrenci silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/classes', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as { grade?: string; section?: string; branch?: string; advisorNote?: string };
      if (!body.grade?.trim() || !body.section?.trim() || !body.branch?.trim()) {
        res.status(400).json({ error: 'Sınıf, şube ve branş zorunludur.' });
        return;
      }
      const cleanSection = normalizeSectionForGrade(body.grade, body.section);
      const cls = await createClassRoom({
        grade: body.grade,
        section: cleanSection,
        branch: body.branch,
        advisorNote: body.advisorNote,
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_CREATE_CLASS',
        entityType: 'class',
        entityId: cls.id,
        details: `${cls.grade} - ${cls.section} (${cls.branch}) tanımlandı.`,
      });
      res.status(201).json({ classroom: cls });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sınıf oluşturulamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/classes/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz sınıf ID.' });
        return;
      }
      const deleted = await deleteClassRoom(id);
      res.json({ deleted });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sınıf silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post(
    '/api/admin/announcements',
    requireAuth,
    attachDbUser,
    requireTeacher,
    requireTeacherUnlocked,
    runMulterSingle(uploadAnnouncementPhoto.single('photo'), 5),
    async (req: HydratedAuthRequest, res) => {
      try {
        const body = req.body as {
          title?: string;
          content?: string;
          targetGrade?: string;
          priority?: 'Normal' | 'Önemli';
          category?: string;
          weekLabel?: string;
        };
        if (!body.title?.trim() || !body.content?.trim()) {
          if (req.file && fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
          }
          res.status(400).json({ error: 'Duyuru başlığı ve içeriği zorunludur.' });
          return;
        }
        const imageUrl = req.file ? `/api/media/image/${req.file.filename}` : null;
        const item = await createAnnouncement({
          authorUserId: req.dbUser!.id,
          title: body.title,
          content: body.content,
          targetGrade: body.targetGrade || 'Tümü',
          priority: body.priority === 'Önemli' ? 'Önemli' : 'Normal',
          category: body.category || 'Teknolojik Duyuru',
          weekLabel: body.weekLabel || null,
          imageUrl,
        });
        await recordAuditLog({
          actorUserId: req.dbUser!.id,
          actorEmail: req.dbUser!.email,
          actorRole: 'teacher',
          action: 'ADMIN_CREATE_ANNOUNCEMENT',
          entityType: 'announcement',
          entityId: item.id,
          details: `Duyuru yayınlandı: "${item.title}"`,
        });
        res.status(201).json({ announcement: item });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Duyuru yayınlanamadı.';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete('/api/admin/announcements/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz duyuru ID.' });
        return;
      }
      const deleted = await deleteAnnouncement(id);
      res.json({ deleted });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Duyuru silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/tasks', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as {
        title?: string;
        description?: string;
        module?: string;
        points?: number;
        dueDate?: string;
        targetGrade?: string;
      };
      if (!body.title?.trim() || !body.description?.trim()) {
        res.status(400).json({ error: 'Görev başlığı ve açıklaması zorunludur.' });
        return;
      }
      const item = await createTask({
        creatorUserId: req.dbUser!.id,
        title: body.title,
        description: body.description,
        module: body.module || 'Genel',
        points: Number(body.points) || 25,
        dueDate: body.dueDate || new Date().toISOString().slice(0, 10),
        targetGrade: body.targetGrade || 'Tümü',
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_CREATE_TASK',
        entityType: 'task',
        entityId: item.id,
        details: `Ödev/Görev eklendi: "${item.title}" (+${item.points} puan)`,
      });
      res.status(201).json({ task: item });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Görev eklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/admin/tasks/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz görev ID.' });
        return;
      }
      const deleted = await deleteTask(id);
      res.json({ deleted });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Görev silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/messages', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as { studentId?: number; subject?: string; body?: string };
      if (!body.studentId || !body.subject?.trim() || !body.body?.trim()) {
        res.status(400).json({ error: 'Öğrenci, konu ve mesaj metni zorunludur.' });
        return;
      }
      const msg = await sendMessageToStudent({
        senderUserId: req.dbUser!.id,
        studentId: Number(body.studentId),
        subject: body.subject,
        body: body.body,
      });
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_SEND_MESSAGE',
        entityType: 'message',
        entityId: msg.id,
        details: `Öğrenci #${msg.studentId} için geri bildirim gönderildi: "${msg.subject}"`,
      });
      res.status(201).json({ message: msg });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mesaj gönderilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/admin/messages/:id/read', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz mesaj ID.' });
        return;
      }
      const ok = await markMessageReadByTeacher(id);
      res.json({ ok });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Mesaj durumu güncellenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/admin/badges/award', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const { studentId, badgeId } = req.body as { studentId?: number; badgeId?: number };
      if (!studentId || !badgeId) {
        res.status(400).json({ error: 'Öğrenci ve rozet seçimi zorunludur.' });
        return;
      }
      const badge = await awardBadgeToStudent(Number(studentId), Number(badgeId));
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_AWARD_BADGE',
        entityType: 'badge',
        entityId: badge.id,
        details: `Öğrenci #${studentId} için "${badge.name}" rozeti verildi.`,
      });
      res.json({ badge });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Rozet atanamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/admin/export/students.csv', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const studentsList = await listAllStudentsWithStats();
      const csv = formatStudentCsvReport(studentsList);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_EXPORT_CSV',
        entityType: 'report',
        details: `${studentsList.length} öğrencilik gelişim raporu CSV olarak dışa aktarıldı.`,
      });
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="reis-bedir-ogrenci-gelisim-raporu.csv"');
      res.send(csv);
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Rapor dışa aktarılamadı.';
      res.status(500).json({ error: message });
    }
  });

  // --- Teacher Study PDF Pool for "Sadece Bilişim Hazırlık" ---
  app.get('/api/study-pdfs', requireAuth, attachDbUser, async (_req, res) => {
    try {
      const list = await listStudyPdfs();
      res.json({ studyPdfs: list });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Sınav hazırlık PDF listesi alınamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post(
    '/api/admin/study-pdfs',
    requireAuth,
    attachDbUser,
    requireTeacher,
    requireTeacherUnlocked,
    runMulterSingle(uploadStudyPdfDisk.single('pdf'), 25),
    async (req: HydratedAuthRequest, res) => {
      try {
        if (!req.file) {
          res.status(400).json({ error: 'Lütfen bir PDF dosyası seçin.' });
          return;
        }
        const body = req.body as {
          title?: string;
          description?: string;
          course?: string;
          unitTag?: string;
        };
        if (!body.title?.trim()) {
          if (fs.existsSync(req.file.path)) {
            fs.unlinkSync(req.file.path);
          }
          res.status(400).json({ error: 'PDF kaynağı için başlık zorunludur.' });
          return;
        }
        const studyPdf = await createStudyPdf({
          title: body.title,
          description: body.description || null,
          course: body.course || 'Bilişim Teknolojileri ve Yazılım',
          unitTag: body.unitTag || null,
          fileName: req.file.originalname,
          fileUrl: `/api/media/pdf/${req.file.filename}`,
          fileSize: req.file.size,
          uploadedByUserId: req.dbUser!.id,
        });
        await recordAuditLog({
          actorUserId: req.dbUser!.id,
          actorEmail: req.dbUser!.email,
          actorRole: 'teacher',
          action: 'ADMIN_UPLOAD_STUDY_PDF',
          entityType: 'study_pdf',
          entityId: studyPdf.id,
          details: `Bilişim hazırlık PDF kaynağı eklendi: "${studyPdf.title}"`,
        });
        res.status(201).json({ studyPdf });
      } catch (error) {
        const message = error instanceof Error ? error.message : 'PDF kaynağı eklenemedi.';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete('/api/admin/study-pdfs/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz PDF ID.' });
        return;
      }
      const deleted = await deleteStudyPdf(id);
      if (!deleted) {
        res.status(404).json({ error: 'PDF kaydı bulunamadı.' });
        return;
      }
      const fileOnDisk = path.resolve(STUDY_PDFS_DIR, path.basename(deleted.fileUrl));
      if (fileOnDisk.startsWith(STUDY_PDFS_DIR) && fs.existsSync(fileOnDisk)) {
        fs.unlinkSync(fileOnDisk);
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'ADMIN_DELETE_STUDY_PDF',
        entityType: 'study_pdf',
        entityId: id,
        details: `PDF kaynağı silindi: "${deleted.title}"`,
      });
      res.json({ deleted: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PDF silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/study-pdfs/:id/study', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz PDF ID.' });
        return;
      }
      const pdfRecord = await getStudyPdfById(id);
      if (!pdfRecord) {
        res.status(404).json({ error: 'PDF kaynağı bulunamadı.' });
        return;
      }
      const filePath = path.resolve(STUDY_PDFS_DIR, path.basename(pdfRecord.fileUrl));
      if (!filePath.startsWith(STUDY_PDFS_DIR) || !fs.existsSync(filePath)) {
        res.status(404).json({ error: 'PDF dosyası sunucuda bulunamadı.' });
        return;
      }
      const { focusPrompt } = (req.body || {}) as { focusPrompt?: string };
      const pdfBase64 = fs.readFileSync(filePath).toString('base64');
      const study = await generateStudyQuiz({
        course: pdfRecord.course,
        topic: pdfRecord.title,
        focusPrompt: focusPrompt?.trim() || undefined,
        pdfBase64,
        pdfMimeType: 'application/pdf',
      });
      res.json({ study });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PDF içeriğinden sınav çalışması üretilemedi.';
      res.status(500).json({ error: message });
    }
  });

  // --- Games & Teacher Class/Section Lists (PostgreSQL-backed + Sandboxed HTML Preview) ---
  app.get('/api/games', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const list = await listGames();
      if (req.dbUser!.role === 'teacher') {
        res.json({ games: list });
        return;
      }
      const studentId = req.studentProfile?.id ?? null;
      res.json({
        games: studentId ? list.filter((g) => g.studentId === studentId) : [],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Oyunlar listelenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/games', requireAuth, attachDbUser, runMulterSingle(uploadGameFile.single('gameFile'), 25), async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as Record<string, string>;
      const submissionType = body.submissionType === 'file' ? 'file' : 'url';
      const hasFile = Boolean(req.file);
      const normalizedGameUrl =
        submissionType === 'url' ? normalizeSubmissionUrl(body.gameUrl) : undefined;

      const normalizedSection = normalizeSectionForGrade(body.grade ?? '', body.section ?? '');

      const errors = validateGameSubmission({
        firstName: body.firstName ?? '',
        lastName: body.lastName ?? '',
        grade: body.grade ?? '',
        section: normalizedSection,
        branch: body.branch ?? '',
        gameTitle: body.gameTitle ?? '',
        engine: body.engine ?? 'Scratch (.sb3)',
        description: body.description ?? '',
        submissionType,
        gameUrl: normalizedGameUrl,
        hasFile,
      });

      if (submissionType === 'url' && normalizedGameUrl && !isSafePreviewUrl(normalizedGameUrl)) {
        errors.gameUrl = 'Yalnızca https:// veya http:// ile başlayan güvenli bağlantılar kabul edilir.';
      }

      if (Object.keys(errors).length > 0) {
        if (req.file && fs.existsSync(req.file.path)) {
          fs.unlinkSync(req.file.path);
        }
        res.status(400).json({ error: 'Lütfen tüm zorunlu alanları eksiksiz doldurun.', fieldErrors: errors });
        return;
      }

      const newGame = await createGame({
        studentId: req.studentProfile?.id ?? null,
        firstName: body.firstName.trim(),
        lastName: body.lastName.trim(),
        grade: body.grade.trim(),
        section: normalizedSection,
        branch: body.branch.trim(),
        gameTitle: body.gameTitle.trim(),
        engine: body.engine?.trim() || 'Diğer',
        description: body.description.trim(),
        submissionType,
        gameUrl: submissionType === 'url' ? normalizedGameUrl : undefined,
        fileName: req.file ? req.file.originalname : undefined,
        fileUrl: req.file ? `/uploads/${req.file.filename}` : undefined,
        fileSize: req.file ? req.file.size : undefined,
      });

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'GAME_SUBMITTED',
        entityType: 'game',
        entityId: newGame.id,
        details: `"${newGame.gameTitle}" oyunu (${newGame.grade} - ${newGame.section}) yüklendi.`,
      });

      res.status(201).json({ game: newGame });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Oyun yüklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.get('/api/games/:id/preview-html', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).send('Geçersiz oyun ID.');
        return;
      }
      const game = await getGameById(id);
      if (!game || !game.fileUrl || !isHtmlPreviewableFile(game.fileName)) {
        res.status(404).send('Bu oyun için önizlenebilir HTML dosyası bulunamadı.');
        return;
      }

      const isOwner = Boolean(req.studentProfile && game.studentId === req.studentProfile.id);
      if (req.dbUser!.role !== 'teacher' && !isOwner) {
        res.status(403).json({ error: 'Bu oyun dosyasını önizleme yetkiniz yok.' });
        return;
      }

      const fileNameOnDisk = path.basename(game.fileUrl);
      const resolved = path.resolve(UPLOADS_DIR, fileNameOnDisk);
      if (!resolved.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(resolved)) {
        res.status(404).send('Oyun dosyası bulunamadı.');
        return;
      }

      const htmlContent = fs.readFileSync(resolved, 'utf-8');
      res.json({ html: htmlContent, gameTitle: game.gameTitle });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Önizleme yüklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/games/:id', requireAuth, attachDbUser, requireTeacher, requireTeacherUnlocked, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz oyun ID.' });
        return;
      }
      const { teacherStatus, teacherNote, teacherScore } = req.body as {
        teacherStatus?: TeacherReviewStatus;
        teacherNote?: string;
        teacherScore?: number | null;
      };

      const allowedStatuses: TeacherReviewStatus[] = [
        'Beklemede',
        'İncelendi',
        'Seçildi',
        'Geliştirilmeli',
      ];

      const updated = await updateGameReview(id, {
        teacherStatus: teacherStatus && allowedStatuses.includes(teacherStatus) ? teacherStatus : undefined,
        teacherNote,
        teacherScore,
      });

      if (!updated) {
        res.status(404).json({ error: 'Oyun kaydı bulunamadı.' });
        return;
      }

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: 'teacher',
        action: 'GAME_REVIEWED',
        entityType: 'game',
        entityId: id,
        details: `"${updated.gameTitle}" -> Durum: ${updated.teacherStatus}${updated.teacherScore !== null && updated.teacherScore !== undefined ? `, Puan: ${updated.teacherScore}` : ''}`,
      });

      res.json({ game: updated });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Oyun değerlendirmesi kaydedilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/games/:id', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz oyun ID.' });
        return;
      }
      const game = await getGameById(id);
      if (!game) {
        res.status(404).json({ error: 'Kayıt bulunamadı.' });
        return;
      }
      const isOwner = req.studentProfile && game.studentId === req.studentProfile.id;
      if (req.dbUser!.role !== 'teacher' && !isOwner) {
        res.status(403).json({ error: 'Bu oyun kaydını silme yetkiniz yok.' });
        return;
      }
      await deleteGame(id);
      if (game.fileUrl && game.fileUrl.startsWith('/uploads/')) {
        const resolved = path.resolve(UPLOADS_DIR, path.basename(game.fileUrl));
        if (resolved.startsWith(UPLOADS_DIR + path.sep) && fs.existsSync(resolved)) {
          fs.unlinkSync(resolved);
        }
      }
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'GAME_DELETED',
        entityType: 'game',
        entityId: id,
        details: `"${game.gameTitle}" kaydı silindi.`,
      });
      res.json({ deleted: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Oyun silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  // --- TEKNOFEST & TÜBİTAK Project Assistant ---
  app.get('/api/projects', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const list = await listProjects();
      if (req.dbUser!.role === 'teacher') {
        res.json({ projects: list });
        return;
      }
      const studentId = req.studentProfile?.id ?? null;
      res.json({
        projects: studentId ? list.filter((p) => p.studentId === studentId) : [],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Projeler yüklenemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/project-assistant', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const {
        idea,
        purpose,
        targetAudience,
        problem,
        technology,
        gradeLevel,
        targetInstitution,
      } = req.body as Record<string, string>;

      if (!idea?.trim() || !purpose?.trim() || !targetAudience?.trim()) {
        res.status(400).json({
          error: 'Proje fikri, amacı ve hedef kitlesi alanları zorunludur.',
        });
        return;
      }

      const aiResult = await generateTeknofestProject({
        idea: idea.trim(),
        purpose: purpose.trim(),
        targetAudience: targetAudience.trim(),
        problem: (problem ?? '').trim() || purpose.trim(),
        technology: (technology ?? '').trim() || 'Yazılım, Sensörler ve Yapay Zeka',
        gradeLevel: (gradeLevel ?? 'Lise').trim(),
        targetInstitution: (targetInstitution ?? 'TEKNOFEST ve TÜBİTAK').trim(),
      });

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'AI_PROJECT_ASSISTANT',
        entityType: 'project',
        details: `"${aiResult.projectTitle}" için yarışma kategorisi ve taslak üretildi.`,
      });

      res.json({ aiResult });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Proje taslağı oluşturulurken hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/projects', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as Partial<Omit<TeknofestProjectDraft, 'id' | 'createdAt'>>;
      const cleanIdea = body.idea?.trim() || body.aiResult?.projectTitle?.trim() || '';
      if (!cleanIdea) {
        res.status(400).json({ error: 'Lütfen proje fikri veya proje başlığı girin.' });
        return;
      }

      const cleanPurpose = body.purpose?.trim() || body.aiResult?.problemStatement?.trim() || cleanIdea;
      const cleanAudience = body.targetAudience?.trim() || 'Öğrenciler ve okul topluluğu';
      const cleanProblem = body.problem?.trim() || cleanPurpose;
      const cleanTech = body.technology?.trim() || 'Yazılım / Web / Sensör Teknolojileri';
      const cleanGradeLevel = body.gradeLevel?.trim() || 'Lise';
      const cleanInstitution = body.targetInstitution?.trim() || 'TEKNOFEST ve TÜBİTAK';

      const fallbackAiResult: TeknofestAiOutput = {
        projectTitle: body.aiResult?.projectTitle?.trim() || cleanIdea.slice(0, 80),
        recommendedCategories:
          Array.isArray(body.aiResult?.recommendedCategories) &&
          body.aiResult.recommendedCategories.length > 0
            ? body.aiResult.recommendedCategories
            : [
                {
                  competition: cleanInstitution,
                  category: 'Eğitim Teknolojileri ve Yazılım',
                  level: cleanGradeLevel,
                  matchReason: 'Öğrenci tarafından doğrudan gönderilen proje taslağı.',
                },
              ],
        originality: body.aiResult?.originality?.trim() || cleanIdea,
        problemStatement: body.aiResult?.problemStatement?.trim() || cleanProblem,
        methodology:
          body.aiResult?.methodology?.trim() ||
          `${cleanTech} araçları kullanılarak prototip geliştirme ve pilot test süreci.`,
        techStack:
          Array.isArray(body.aiResult?.techStack) && body.aiResult.techStack.length > 0
            ? body.aiResult.techStack
            : cleanTech
                .split(/[,;/]+/)
                .map((s) => s.trim())
                .filter(Boolean),
        timeline: Array.isArray(body.aiResult?.timeline) ? body.aiResult.timeline : [],
        expectedImpact: body.aiResult?.expectedImpact?.trim() || cleanPurpose,
        reportTemplate: Array.isArray(body.aiResult?.reportTemplate)
          ? body.aiResult.reportTemplate
          : [
              {
                sectionTitle: 'Proje Özeti ve Amacı',
                guidance: 'Öğrencinin gönderdiği taslak metin',
                draftContent: `${cleanIdea}\n\nAmaç: ${cleanPurpose}`,
              },
            ],
        sources: Array.isArray(body.aiResult?.sources) ? body.aiResult.sources : [],
      };

      const draft = await createProject({
        studentId: req.studentProfile?.id ?? null,
        studentName:
          body.studentName?.trim() ||
          (req.studentProfile
            ? `${req.studentProfile.firstName} ${req.studentProfile.lastName}`
            : req.dbUser!.fullName || 'Öğrenci Ekibi'),
        gradeSection:
          body.gradeSection?.trim() ||
          (req.studentProfile
            ? `${req.studentProfile.grade} - ${req.studentProfile.section} · ${req.studentProfile.branch}`
            : cleanGradeLevel),
        gradeLevel: cleanGradeLevel,
        targetInstitution: cleanInstitution,
        idea: cleanIdea,
        purpose: cleanPurpose,
        targetAudience: cleanAudience,
        problem: cleanProblem,
        technology: cleanTech,
        aiResult: fallbackAiResult,
      });

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'PROJECT_SAVED',
        entityType: 'project',
        entityId: draft.id,
        details: `"${draft.aiResult.projectTitle}" taslağı kaydedildi.`,
      });

      res.status(201).json({ project: draft });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Proje kaydedilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/projects/:id', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz proje ID.' });
        return;
      }
      const existing = await getProjectById(id);
      if (!existing) {
        res.status(404).json({ error: 'Proje taslağı bulunamadı.' });
        return;
      }
      const isOwner = req.studentProfile && existing.studentId === req.studentProfile.id;
      if (req.dbUser!.role !== 'teacher' && !isOwner) {
        res.status(403).json({ error: 'Bu proje taslağını silme yetkiniz yok.' });
        return;
      }
      await deleteProject(id);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'PROJECT_DELETED',
        entityType: 'project',
        entityId: id,
        details: `"${existing.aiResult.projectTitle}" taslağı silindi.`,
      });
      res.json({ deleted: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Proje silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  // --- Bilişim & Yapay Zeka Exam Prep (+ PDF Textbook Analysis) ---
  app.post('/api/ai/study-topic', requireAuth, attachDbUser, async (req, res) => {
    try {
      const { course, topic, focusPrompt } = req.body as {
        course?: string;
        topic?: string;
        focusPrompt?: string;
      };
      if (!course || !topic) {
        res.status(400).json({ error: 'Ders ve konu seçimi zorunludur.' });
        return;
      }
      const study = await generateStudyQuiz({ course, topic, focusPrompt });
      res.json({ study });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Çalışma soruları üretilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/pdf-study', requireAuth, attachDbUser, runMulterSingle(uploadPdfMemory.single('pdf'), 15), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'Lütfen bir PDF ders kitabı dosyası seçin.' });
        return;
      }
      const body = req.body as { course?: string; topic?: string; focusPrompt?: string };
      const pdfBase64 = req.file.buffer.toString('base64');
      const study = await generateStudyQuiz({
        course: body.course || 'Bilişim Teknolojileri ve Yapay Zeka',
        topic: body.topic || req.file.originalname,
        focusPrompt: body.focusPrompt,
        pdfBase64,
        pdfMimeType: req.file.mimetype || 'application/pdf',
      });
      res.json({ study });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'PDF analizi sırasında bir hata oluştu.';
      res.status(500).json({ error: message });
    }
  });

  // --- TYT & AYT Exams ---
  app.get('/api/exams', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const list = await listExams();
      if (req.dbUser!.role === 'teacher') {
        res.json({ exams: list });
        return;
      }
      const studentId = req.studentProfile?.id ?? null;
      res.json({
        exams: studentId ? list.filter((e) => e.studentId === studentId) : [],
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Deneme sonuçları alınamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/exams', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const body = req.body as {
        studentName: string;
        examName: string;
        examDate: string;
        examType: ExamType;
        field: ExamField;
        subjects: Array<{ name: string; maxQuestions: number; correct: number; wrong: number }>;
      };

      if (!body.studentName?.trim() || !body.examName?.trim() || !Array.isArray(body.subjects)) {
        res.status(400).json({ error: 'Öğrenci adı, deneme adı ve ders netleri zorunludur.' });
        return;
      }

      const summary = computeExamSummary(body.examType, body.subjects);
      const exam = await createExam({
        studentId: req.studentProfile?.id ?? null,
        studentName: body.studentName,
        examName: body.examName,
        examDate: body.examDate || new Date().toISOString().slice(0, 10),
        examType: body.examType,
        field: body.field,
        subjects: summary.subjects,
        totalNet: summary.totalNet,
        maxTotalQuestions: summary.maxTotalQuestions,
        accuracyPercent: summary.accuracyPercent,
        estimatedScore: summary.estimatedScore,
      });

      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'EXAM_SAVED',
        entityType: 'exam',
        entityId: exam.id,
        details: `${exam.examType} - "${exam.examName}" (${exam.totalNet} net) kaydedildi.`,
      });

      res.status(201).json({ exam });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Deneme sonucu kaydedilemedi.';
      res.status(500).json({ error: message });
    }
  });

  app.post('/api/ai/exam-analysis', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const { examId } = req.body as { examId?: string };
      const allExamsRaw = await listExams();
      const isTeacher = req.dbUser!.role === 'teacher';
      const studentId = req.studentProfile?.id ?? null;
      const scopedExams = isTeacher
        ? allExamsRaw
        : studentId
          ? allExamsRaw.filter((e) => e.studentId === studentId)
          : [];
      const target = examId
        ? scopedExams.find((e) => e.id === examId)
        : scopedExams[scopedExams.length - 1];
      if (!target) {
        res.status(404).json({ error: 'Analiz edilecek deneme sonucu bulunamadı.' });
        return;
      }

      const analysis = await analyzeExamPerformance(target, scopedExams);
      const updated = await updateExamAiAnalysis(Number(target.id), analysis);
      res.json({ analysis, exam: updated ?? { ...target, aiAnalysis: analysis } });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Deneme analizi oluşturulamadı.';
      res.status(500).json({ error: message });
    }
  });

  app.delete('/api/exams/:id', requireAuth, attachDbUser, async (req: HydratedAuthRequest, res) => {
    try {
      const id = parseNumericId(req.params.id);
      if (!id) {
        res.status(400).json({ error: 'Geçersiz deneme ID.' });
        return;
      }
      const existing = await getExamById(id);
      if (!existing) {
        res.status(404).json({ error: 'Deneme sonucu bulunamadı.' });
        return;
      }
      const isOwner = req.studentProfile && existing.studentId === req.studentProfile.id;
      if (req.dbUser!.role !== 'teacher' && !isOwner) {
        res.status(403).json({ error: 'Bu deneme kaydını silme yetkiniz yok.' });
        return;
      }
      await deleteExam(id);
      await recordAuditLog({
        actorUserId: req.dbUser!.id,
        actorEmail: req.dbUser!.email,
        actorRole: req.dbUser!.role,
        action: 'EXAM_DELETED',
        entityType: 'exam',
        entityId: id,
        details: `"${existing.examName}" denemesi silindi.`,
      });
      res.json({ deleted: true });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Deneme silinemedi.';
      res.status(500).json({ error: message });
    }
  });

  // Vite / Static Serving
  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reis Bedir Bilişim Portalı http://localhost:${PORT} üzerinde çalışıyor.`);
  });
}

startServer();
