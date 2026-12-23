import { and, desc, eq, inArray, isNull, ne, or, sql } from 'drizzle-orm';
import { db } from './index.ts';
import {
  announcements,
  appointments,
  auditLogs,
  badges,
  classes,
  exams,
  examSubjectResults,
  messages,
  projectSubmissions,
  siteSettings,
  socialProjects,
  studentBadges,
  studentGames,
  students,
  studentTaskCompletions,
  studyPdfs,
  tasks,
  teacherSettings,
  users,
} from './schema.ts';
import type {
  AnnouncementItem,
  AppointmentItem,
  AppointmentStatus,
  AuditLogItem,
  AuthUserProfile,
  BadgeItem,
  ClassRoom,
  ExamField,
  ExamResult,
  ExamSubjectScore,
  ExamType,
  GameSubmission,
  MessageItem,
  SiteCmsSettings,
  SocialProject,
  StudentRecord,
  StudyPdfItem,
  TaskItem,
  TeacherReviewStatus,
  TeknofestAiOutput,
  TeknofestProjectDraft,
  UserRole,
} from '../types/portal.ts';
import { isTeacherEmail } from '../utils/adminHelpers.ts';
import { DEFAULT_SITE_CMS_SETTINGS } from '../utils/appointmentAndSeo.ts';
import { normalizeSection } from '../utils/gameGrouping.ts';
import {
  doesOrphanExamMatchStudent,
  doesOrphanGameMatchStudent,
  doesOrphanProjectMatchStudent,
} from '../utils/studentCleanup.ts';

let seedPromise: Promise<void> | null = null;

function wrapDbError(context: string, error: unknown): never {
  console.error(`[DB ERROR] ${context}:`, error);
  throw new Error('Veritabanı işlemi sırasında bir hata oluştu. Lütfen tekrar deneyin.', {
    cause: error,
  });
}

export async function recordAuditLog(entry: {
  actorUserId?: number | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | number | null;
  details?: string | null;
}): Promise<void> {
  try {
    await db.insert(auditLogs).values({
      actorUserId: entry.actorUserId ?? null,
      actorEmail: entry.actorEmail,
      actorRole: entry.actorRole,
      action: entry.action,
      entityType: entry.entityType,
      entityId: entry.entityId !== undefined && entry.entityId !== null ? String(entry.entityId) : null,
      details: entry.details ?? null,
    });
  } catch (err) {
    console.error('[AUDIT LOG ERROR]:', err);
  }
}

export async function ensureInitialSeedData(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      try {
        const existingClasses = await db.select({ id: classes.id }).from(classes).limit(1);
        if (existingClasses.length > 0) {
          return;
        }

        // 1. Ensure Teacher account placeholder exists for Reis Bedir
        const [teacherUser] = await db
          .insert(users)
          .values({
            uid: 'pending:reisbedr@gmail.com',
            email: 'reisbedr@gmail.com',
            fullName: 'Reis Bedir',
            role: 'teacher',
          })
          .onConflictDoUpdate({
            target: users.email,
            set: { role: 'teacher' },
          })
          .returning();

        // 2. Seed Classes
        await db
          .insert(classes)
          .values([
            { grade: '9. Sınıf', section: 'A', branch: 'Bilişim Teknolojileri', advisorNote: 'Temel kodlama ve algoritma sınıfı' },
            { grade: '10. Sınıf', section: 'A', branch: 'Bilişim Teknolojileri', advisorNote: 'Oyun tasarımı ve Python proje sınıfı' },
            { grade: '10. Sınıf', section: 'B', branch: 'Yapay Zeka ve Veri', advisorNote: 'Veri bilimi ve TEKNOFEST hazırlık grubu' },
            { grade: '11. Sınıf', section: 'C', branch: 'Yabancı Dil (İngilizce)', advisorNote: 'İngilizce destekli teknik içerik grubu' },
            { grade: '12. Sınıf', section: 'A', branch: 'Sayısal', advisorNote: 'TYT / AYT sınav koçluğu grubu' },
          ]);

        // 3. Seed Badges
        await db
          .insert(badges)
          .values([
            { code: 'kod-kasifi', name: 'Kod Kaşifi', description: 'İlk Bilişim ve Yazılım çalışmasını tamamladı.', category: 'Akademik', pointsReward: 40 },
            { code: 'oyun-gelistirici', name: 'Oyun Geliştiricisi', description: 'Sınıf oyun havuzuna özgün oyun teslim etti.', category: 'Üretim', pointsReward: 60 },
            { code: 'sifir-atik', name: 'Sıfır Atık Elçisi', description: 'Geri dönüşüm ve sosyal sorumluluk adımı attı.', category: 'Sosyal Sorumluluk', pointsReward: 50 },
            { code: 'teknofest-adayi', name: 'TEKNOFEST Adayı', description: 'Ulusal yarışma için proje ön raporu hazırladı.', category: 'Yarışma', pointsReward: 80 },
            { code: 'ingilizce-sozcu', name: 'İngilizce Sözcü', description: 'İngilizce diyalog ve kelime pratiğini sürdürdü.', category: 'Yabancı Dil', pointsReward: 45 },
            { code: 'deneme-yildizi', name: 'Deneme Yıldızı', description: 'TYT/AYT deneme analizini düzenli kaydetti.', category: 'Sınav', pointsReward: 50 },
          ]);

        // 4. Announcements are synced live from Teknolojik Öğretmenler or created by the teacher in Admin Panel
        // 5. Seed Tasks
        await db.insert(tasks).values([
          {
            creatorUserId: teacherUser.id,
            title: 'Algoritma ve Akış Şemaları Tekrar Testini Çöz',
            description: 'Bilişim ve Yapay Zeka Sınav Hazırlık modülünde Ünite 1 testini tamamla.',
            module: 'Bilişim',
            points: 25,
            dueDate: '2026-12-20',
            targetGrade: 'Tümü',
          },
          {
            creatorUserId: teacherUser.id,
            title: 'Geri Dönüşüm ve E-Atık Farkındalık Görevi',
            description: 'Evdeki veya okuldaki atık pil ve kabloları ayrıştırarak sosyal sorumluluk planı ekle.',
            module: 'Sosyal Sorumluluk',
            points: 30,
            dueDate: '2026-12-22',
            targetGrade: 'Tümü',
          },
        ]);

        // 6. Seed initial audit log
        await recordAuditLog({
          actorUserId: teacherUser.id,
          actorEmail: teacherUser.email,
          actorRole: 'teacher',
          action: 'SYSTEM_SEED',
          entityType: 'system',
          details: 'İlk sınıf, rozet, duyuru ve görev tanımları PostgreSQL veritabanına yüklendi.',
        });
      } catch (error) {
        seedPromise = null;
        console.error('[SEED ERROR]:', error);
        throw error;
      }
    })();
  }
  await seedPromise;
}

export async function getUserRoleByEmail(email: string): Promise<UserRole | null> {
  try {
    const normEmail = email.trim().toLowerCase();
    if (!normEmail) return null;
    if (isTeacherEmail(normEmail)) return 'teacher';
    const rows = await db
      .select({ role: users.role })
      .from(users)
      .where(eq(users.email, normEmail))
      .limit(1);
    if (rows.length === 0) return null;
    return rows[0].role === 'teacher' ? 'teacher' : 'student';
  } catch (error) {
    wrapDbError('getUserRoleByEmail', error);
  }
}

export async function syncAuthenticatedUser(
  uid: string,
  email: string,
  fullName: string,
  avatarUrl?: string | null,
): Promise<AuthUserProfile> {
  try {
    await ensureInitialSeedData();
    const normEmail = email.trim().toLowerCase();
    const cleanName = fullName.trim() || normEmail.split('@')[0];
    const isTeacher = isTeacherEmail(normEmail);

    const existing = await db
      .select()
      .from(users)
      .where(eq(users.email, normEmail))
      .limit(1);

    const resolvedRole: UserRole = isTeacher
      ? 'teacher'
      : existing[0]?.role === 'teacher'
        ? 'teacher'
        : 'student';

    const resolvedUid =
      existing[0]?.uid &&
      !existing[0].uid.startsWith('pending:') &&
      (uid.startsWith('mail:') || uid.startsWith('teacher:'))
        ? existing[0].uid
        : uid;

    const resolvedFullName =
      existing[0]?.fullName &&
      existing[0].fullName.length > 1 &&
      fullName.trim().length <= 1
        ? existing[0].fullName
        : existing[0]?.fullName && existing[0].fullName.length > 1 && cleanName === normEmail.split('@')[0]
          ? existing[0].fullName
          : cleanName;

    const [row] = await db
      .insert(users)
      .values({
        uid: resolvedUid,
        email: normEmail,
        fullName: cleanName,
        role: resolvedRole,
        avatarUrl: avatarUrl ?? null,
        lastLoginAt: new Date(),
      })
      .onConflictDoUpdate({
        target: users.email,
        set: {
          uid: resolvedUid,
          fullName: resolvedFullName,
          role: resolvedRole,
          avatarUrl: avatarUrl ?? existing[0]?.avatarUrl ?? null,
          lastLoginAt: new Date(),
        },
      })
      .returning();

    return {
      id: row.id,
      uid: row.uid,
      email: row.email,
      fullName: row.fullName,
      role: row.role === 'teacher' ? 'teacher' : 'student',
      avatarUrl: row.avatarUrl,
      lastLoginAt: row.lastLoginAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('syncAuthenticatedUser', error);
  }
}

export async function getStudentByUserId(userId: number): Promise<StudentRecord | null> {
  try {
    const rows = await db
      .select({
        student: students,
        email: users.email,
      })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .where(eq(students.userId, userId))
      .limit(1);

    if (rows.length === 0) return null;
    const { student: s, email } = rows[0];
    return {
      id: s.id,
      userId: s.userId,
      email,
      classId: s.classId,
      studentNumber: s.studentNumber,
      firstName: s.firstName,
      lastName: s.lastName,
      grade: s.grade,
      section: s.section,
      branch: s.branch,
      englishLevel: s.englishLevel,
      bio: s.bio,
      academicPoints: s.academicPoints,
      socialPoints: s.socialPoints,
      createdAt: s.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('getStudentByUserId', error);
  }
}

export async function upsertStudentOnboarding(
  userId: number,
  input: {
    firstName: string;
    lastName: string;
    grade: string;
    section: string;
    branch: string;
    studentNumber?: string;
    englishLevel?: string;
    bio?: string;
  },
): Promise<StudentRecord> {
  try {
    const normSec = normalizeSection(input.section);
    const matchedClass = await db
      .select()
      .from(classes)
      .where(and(eq(classes.grade, input.grade), eq(classes.section, normSec)))
      .limit(1);

    const [upserted] = await db
      .insert(students)
      .values({
        userId,
        classId: matchedClass[0]?.id ?? null,
        studentNumber: input.studentNumber?.trim() || null,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        grade: input.grade.trim(),
        section: normSec,
        branch: input.branch.trim(),
        englishLevel: (input.englishLevel ?? 'B1').trim(),
        bio: input.bio?.trim() || null,
      })
      .onConflictDoUpdate({
        target: students.userId,
        set: {
          classId: matchedClass[0]?.id ?? null,
          studentNumber: input.studentNumber?.trim() || null,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          grade: input.grade.trim(),
          section: normSec,
          branch: input.branch.trim(),
          englishLevel: (input.englishLevel ?? 'B1').trim(),
          bio: input.bio?.trim() || null,
        },
      })
      .returning();

    await db
      .update(users)
      .set({ fullName: `${upserted.firstName} ${upserted.lastName}` })
      .where(eq(users.id, userId));

    const fetched = await getStudentByUserId(userId);
    return fetched!;
  } catch (error) {
    wrapDbError('upsertStudentOnboarding', error);
  }
}

export async function listClasses(): Promise<ClassRoom[]> {
  try {
    await ensureInitialSeedData();
    const clsRows = await db.select().from(classes).orderBy(classes.grade, classes.section);
    const stuCounts = await db
      .select({
        classId: students.classId,
        count: sql<number>`count(*)::int`,
      })
      .from(students)
      .groupBy(students.classId);

    const countMap = new Map<number, number>();
    for (const r of stuCounts) {
      if (r.classId !== null) countMap.set(r.classId, r.count);
    }

    return clsRows.map((c) => ({
      id: c.id,
      grade: c.grade,
      section: c.section,
      branch: c.branch,
      advisorNote: c.advisorNote,
      studentCount: countMap.get(c.id) ?? 0,
      createdAt: c.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listClasses', error);
  }
}

export async function createClassRoom(input: {
  grade: string;
  section: string;
  branch: string;
  advisorNote?: string;
}): Promise<ClassRoom> {
  try {
    const [row] = await db
      .insert(classes)
      .values({
        grade: input.grade.trim(),
        section: normalizeSection(input.section),
        branch: input.branch.trim(),
        advisorNote: input.advisorNote?.trim() || null,
      })
      .returning();

    return {
      id: row.id,
      grade: row.grade,
      section: row.section,
      branch: row.branch,
      advisorNote: row.advisorNote,
      studentCount: 0,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createClassRoom', error);
  }
}

export async function deleteClassRoom(classId: number): Promise<boolean> {
  try {
    const deleted = await db.delete(classes).where(eq(classes.id, classId)).returning();
    return deleted.length > 0;
  } catch (error) {
    wrapDbError('deleteClassRoom', error);
  }
}

export async function listAllStudentsWithStats(): Promise<StudentRecord[]> {
  try {
    await ensureInitialSeedData();
    const rows = await db
      .select({
        student: students,
        email: users.email,
      })
      .from(students)
      .innerJoin(users, eq(students.userId, users.id))
      .orderBy(students.grade, students.section, students.firstName);

    const [gameCounts, examCounts, projCounts, badgeCounts] = await Promise.all([
      db.select({ studentId: studentGames.studentId, c: sql<number>`count(*)::int` }).from(studentGames).groupBy(studentGames.studentId),
      db.select({ studentId: exams.studentId, c: sql<number>`count(*)::int` }).from(exams).groupBy(exams.studentId),
      db.select({ studentId: projectSubmissions.studentId, c: sql<number>`count(*)::int` }).from(projectSubmissions).groupBy(projectSubmissions.studentId),
      db.select({ studentId: studentBadges.studentId, c: sql<number>`count(*)::int` }).from(studentBadges).groupBy(studentBadges.studentId),
    ]);

    const toMap = (arr: Array<{ studentId: number | null; c: number }>) => {
      const m = new Map<number, number>();
      for (const item of arr) {
        if (item.studentId !== null) m.set(item.studentId, item.c);
      }
      return m;
    };

    const gMap = toMap(gameCounts);
    const eMap = toMap(examCounts);
    const pMap = toMap(projCounts);
    const bMap = toMap(badgeCounts);

    return rows.map(({ student: s, email }) => {
      const gameCount = gMap.get(s.id) ?? 0;
      const badgeCount = bMap.get(s.id) ?? 0;
      return {
        id: s.id,
        userId: s.userId,
        email,
        classId: s.classId,
        studentNumber: s.studentNumber,
        firstName: s.firstName,
        lastName: s.lastName,
        grade: s.grade,
        section: s.section,
        branch: s.branch,
        englishLevel: s.englishLevel,
        bio: s.bio,
        academicPoints: s.academicPoints,
        socialPoints: s.socialPoints,
        gameCount,
        examCount: eMap.get(s.id) ?? 0,
        projectCount: pMap.get(s.id) ?? 0,
        badgeCount,
        totalScore: s.academicPoints + s.socialPoints + gameCount * 30 + badgeCount * 25,
        createdAt: s.createdAt.toISOString(),
      };
    });
  } catch (error) {
    wrapDbError('listAllStudentsWithStats', error);
  }
}

export async function createStudentByTeacher(input: {
  email: string;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  branch: string;
  studentNumber?: string;
  englishLevel?: string;
}): Promise<StudentRecord> {
  try {
    const normEmail = input.email.trim().toLowerCase();
    const normSec = normalizeSection(input.section);
    const fullName = `${input.firstName.trim()} ${input.lastName.trim()}`;

    const [userRow] = await db
      .insert(users)
      .values({
        uid: `pending:${normEmail}`,
        email: normEmail,
        fullName,
        role: isTeacherEmail(normEmail) ? 'teacher' : 'student',
      })
      .onConflictDoUpdate({
        target: users.email,
        set: { fullName },
      })
      .returning();

    const matchedClass = await db
      .select()
      .from(classes)
      .where(and(eq(classes.grade, input.grade), eq(classes.section, normSec)))
      .limit(1);

    const [stu] = await db
      .insert(students)
      .values({
        userId: userRow.id,
        classId: matchedClass[0]?.id ?? null,
        studentNumber: input.studentNumber?.trim() || null,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        grade: input.grade.trim(),
        section: normSec,
        branch: input.branch.trim(),
        englishLevel: (input.englishLevel ?? 'B1').trim(),
      })
      .onConflictDoUpdate({
        target: students.userId,
        set: {
          classId: matchedClass[0]?.id ?? null,
          studentNumber: input.studentNumber?.trim() || null,
          firstName: input.firstName.trim(),
          lastName: input.lastName.trim(),
          grade: input.grade.trim(),
          section: normSec,
          branch: input.branch.trim(),
          englishLevel: (input.englishLevel ?? 'B1').trim(),
        },
      })
      .returning();

    return {
      id: stu.id,
      userId: stu.userId,
      email: normEmail,
      classId: stu.classId,
      studentNumber: stu.studentNumber,
      firstName: stu.firstName,
      lastName: stu.lastName,
      grade: stu.grade,
      section: stu.section,
      branch: stu.branch,
      englishLevel: stu.englishLevel,
      bio: stu.bio,
      academicPoints: stu.academicPoints,
      socialPoints: stu.socialPoints,
      gameCount: 0,
      examCount: 0,
      projectCount: 0,
      badgeCount: 0,
      totalScore: stu.academicPoints + stu.socialPoints,
      createdAt: stu.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createStudentByTeacher', error);
  }
}

export async function updateStudentByTeacher(
  studentId: number,
  updates: {
    firstName?: string;
    lastName?: string;
    grade?: string;
    section?: string;
    branch?: string;
    studentNumber?: string;
    englishLevel?: string;
    academicPoints?: number;
    socialPoints?: number;
  },
): Promise<StudentRecord | null> {
  try {
    const existing = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (existing.length === 0) return null;
    const cur = existing[0];

    const nextGrade = updates.grade?.trim() ?? cur.grade;
    const nextSection = updates.section ? normalizeSection(updates.section) : cur.section;
    const matchedClass = await db
      .select()
      .from(classes)
      .where(and(eq(classes.grade, nextGrade), eq(classes.section, nextSection)))
      .limit(1);

    const [updated] = await db
      .update(students)
      .set({
        firstName: updates.firstName?.trim() ?? cur.firstName,
        lastName: updates.lastName?.trim() ?? cur.lastName,
        grade: nextGrade,
        section: nextSection,
        branch: updates.branch?.trim() ?? cur.branch,
        studentNumber: updates.studentNumber !== undefined ? updates.studentNumber.trim() || null : cur.studentNumber,
        englishLevel: updates.englishLevel?.trim() ?? cur.englishLevel,
        academicPoints:
          typeof updates.academicPoints === 'number' && Number.isFinite(updates.academicPoints)
            ? Math.max(0, Math.round(updates.academicPoints))
            : cur.academicPoints,
        socialPoints:
          typeof updates.socialPoints === 'number' && Number.isFinite(updates.socialPoints)
            ? Math.max(0, Math.round(updates.socialPoints))
            : cur.socialPoints,
        classId: matchedClass[0]?.id ?? cur.classId,
      })
      .where(eq(students.id, studentId))
      .returning();

    await db
      .update(users)
      .set({ fullName: `${updated.firstName} ${updated.lastName}` })
      .where(eq(users.id, updated.userId));

    const all = await listAllStudentsWithStats();
    return all.find((s) => s.id === studentId) ?? null;
  } catch (error) {
    wrapDbError('updateStudentByTeacher', error);
  }
}

export async function deleteStudentByTeacher(studentId: number): Promise<{
  deleted: boolean;
  studentName?: string;
  uploadedFileUrls: string[];
}> {
  try {
    const targetRows = await db.select().from(students).where(eq(students.id, studentId)).limit(1);
    if (targetRows.length === 0) {
      return { deleted: false, uploadedFileUrls: [] };
    }
    const target = targetRows[0];
    const studentIdentity = {
      id: target.id,
      firstName: target.firstName,
      lastName: target.lastName,
      grade: target.grade,
      section: target.section,
    };

    const uploadedFileUrls: string[] = [];

    await db.transaction(async (tx) => {
      // 1. Delete student's games (owned + any legacy orphan games with matching exact identity)
      const candidateGames = await tx
        .select()
        .from(studentGames)
        .where(or(eq(studentGames.studentId, target.id), isNull(studentGames.studentId)));
      const matchingGameIds: number[] = [];
      for (const gm of candidateGames) {
        if (doesOrphanGameMatchStudent(gm, studentIdentity)) {
          matchingGameIds.push(gm.id);
          if (gm.fileUrl) {
            uploadedFileUrls.push(gm.fileUrl);
          }
        }
      }
      if (matchingGameIds.length > 0) {
        await tx.delete(studentGames).where(inArray(studentGames.id, matchingGameIds));
      }

      // 2. Delete student's TYT/AYT exams
      const candidateExams = await tx
        .select()
        .from(exams)
        .where(or(eq(exams.studentId, target.id), isNull(exams.studentId)));
      const matchingExamIds = candidateExams
        .filter((ex) => doesOrphanExamMatchStudent(ex, studentIdentity))
        .map((ex) => ex.id);
      if (matchingExamIds.length > 0) {
        await tx.delete(exams).where(inArray(exams.id, matchingExamIds));
      }

      // 3. Delete student's TEKNOFEST/TÜBİTAK project drafts
      const candidateProjects = await tx
        .select()
        .from(projectSubmissions)
        .where(or(eq(projectSubmissions.studentId, target.id), isNull(projectSubmissions.studentId)));
      const matchingProjectIds = candidateProjects
        .filter((pr) => doesOrphanProjectMatchStudent(pr, studentIdentity))
        .map((pr) => pr.id);
      if (matchingProjectIds.length > 0) {
        await tx.delete(projectSubmissions).where(inArray(projectSubmissions.id, matchingProjectIds));
      }

      // 4. Delete student's social projects, messages, task completions, badges
      await tx.delete(socialProjects).where(eq(socialProjects.studentId, target.id));
      await tx.delete(messages).where(eq(messages.studentId, target.id));
      await tx
        .delete(studentTaskCompletions)
        .where(eq(studentTaskCompletions.studentId, target.id));
      await tx.delete(studentBadges).where(eq(studentBadges.studentId, target.id));

      // 5. Delete student profile and non-teacher user account
      await tx.delete(students).where(eq(students.id, target.id));
      await tx
        .delete(users)
        .where(and(eq(users.id, target.userId), ne(users.role, 'teacher')));
    });

    return {
      deleted: true,
      studentName: `${target.firstName} ${target.lastName}`,
      uploadedFileUrls,
    };
  } catch (error) {
    wrapDbError('deleteStudentByTeacher', error);
  }
}

export async function listAnnouncements(): Promise<AnnouncementItem[]> {
  try {
    await ensureInitialSeedData();
    const rows = await db
      .select({
        ann: announcements,
        authorName: users.fullName,
      })
      .from(announcements)
      .leftJoin(users, eq(announcements.authorUserId, users.id))
      .orderBy(desc(announcements.createdAt));

    return rows.map(({ ann, authorName }) => ({
      id: ann.id,
      title: ann.title,
      content: ann.content,
      targetGrade: ann.targetGrade,
      priority: ann.priority === 'Önemli' ? 'Önemli' : 'Normal',
      category: ann.category || 'Teknolojik Duyuru',
      weekLabel: ann.weekLabel ?? null,
      imageUrl: ann.imageUrl ?? null,
      sourceName: ann.sourceName ?? null,
      sourceUrl: ann.sourceUrl ?? null,
      authorName: authorName ?? (ann.sourceName || 'Reis Bedir'),
      createdAt: ann.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listAnnouncements', error);
  }
}

export async function listPublicAnnouncements(limitCount = 6): Promise<AnnouncementItem[]> {
  try {
    const all = await listAnnouncements();
    return all.slice(0, limitCount);
  } catch (error) {
    wrapDbError('listPublicAnnouncements', error);
  }
}

export async function createAnnouncement(input: {
  authorUserId?: number | null;
  title: string;
  content: string;
  targetGrade: string;
  priority: 'Normal' | 'Önemli';
  category?: string;
  weekLabel?: string | null;
  imageUrl?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  createdAt?: Date;
}): Promise<AnnouncementItem> {
  try {
    const [row] = await db
      .insert(announcements)
      .values({
        authorUserId: input.authorUserId ?? null,
        title: input.title.trim(),
        content: input.content.trim(),
        targetGrade: input.targetGrade.trim() || 'Tümü',
        priority: input.priority,
        category: input.category?.trim() || 'Teknolojik Duyuru',
        weekLabel: input.weekLabel?.trim() || null,
        imageUrl: input.imageUrl?.trim() || null,
        sourceName: input.sourceName?.trim() || null,
        sourceUrl: input.sourceUrl?.trim() || null,
        createdAt: input.createdAt ?? new Date(),
      })
      .returning();

    return {
      id: row.id,
      title: row.title,
      content: row.content,
      targetGrade: row.targetGrade,
      priority: row.priority === 'Önemli' ? 'Önemli' : 'Normal',
      category: row.category || 'Teknolojik Duyuru',
      weekLabel: row.weekLabel ?? null,
      imageUrl: row.imageUrl ?? null,
      sourceName: row.sourceName ?? null,
      sourceUrl: row.sourceUrl ?? null,
      authorName: row.sourceName ?? 'Reis Bedir',
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createAnnouncement', error);
  }
}

export async function upsertExternalAnnouncements(
  items: Array<{
    title: string;
    content: string;
    sourceName: string;
    sourceUrl: string;
    imageUrl: string | null;
    weekLabel: string;
    category: string;
    publishedAt: string | null;
  }>,
  authorUserId?: number | null,
): Promise<number> {
  try {
    await ensureInitialSeedData();
    const existing = await db.select().from(announcements);
    const byUrl = new Map<string, typeof existing[number]>();
    const byTitle = new Map<string, typeof existing[number]>();

    for (const row of existing) {
      if (row.sourceUrl) byUrl.set(row.sourceUrl.trim(), row);
      byTitle.set(row.title.trim().toLowerCase(), row);
    }

    let insertedCount = 0;
    for (const item of items) {
      const normUrl = item.sourceUrl.trim();
      const normTitle = item.title.trim().toLowerCase();
      const match = byUrl.get(normUrl) ?? byTitle.get(normTitle);
      const parsedDate = item.publishedAt ? new Date(item.publishedAt) : null;
      const validCreatedAt =
        parsedDate && !Number.isNaN(parsedDate.getTime()) ? parsedDate : new Date();

      if (match) {
        if (
          !match.sourceUrl ||
          !match.sourceName ||
          (!match.imageUrl && item.imageUrl) ||
          match.title !== item.title
        ) {
          await db
            .update(announcements)
            .set({
              title: item.title,
              content: item.content,
              sourceName: item.sourceName,
              sourceUrl: normUrl,
              imageUrl: match.imageUrl || item.imageUrl,
              weekLabel: item.weekLabel,
            })
            .where(eq(announcements.id, match.id));
        }
        continue;
      }

      const created = await createAnnouncement({
        authorUserId: authorUserId ?? null,
        title: item.title,
        content: item.content,
        targetGrade: 'Tümü',
        priority: 'Normal',
        category: item.category || 'Teknolojik Duyuru',
        weekLabel: item.weekLabel,
        imageUrl: item.imageUrl,
        sourceName: item.sourceName,
        sourceUrl: normUrl,
        createdAt: validCreatedAt,
      });
      insertedCount += 1;
      byUrl.set(normUrl, {
        id: created.id,
        authorUserId: authorUserId ?? null,
        title: created.title,
        content: created.content,
        targetGrade: created.targetGrade,
        priority: created.priority,
        category: created.category ?? 'Teknolojik Duyuru',
        weekLabel: created.weekLabel ?? null,
        imageUrl: created.imageUrl ?? null,
        sourceName: created.sourceName ?? null,
        sourceUrl: created.sourceUrl ?? null,
        createdAt: validCreatedAt,
      });
      byTitle.set(normTitle, byUrl.get(normUrl)!);
    }

    return insertedCount;
  } catch (error) {
    wrapDbError('upsertExternalAnnouncements', error);
  }
}

export async function deleteAnnouncement(id: number): Promise<boolean> {
  try {
    const res = await db.delete(announcements).where(eq(announcements.id, id)).returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('deleteAnnouncement', error);
  }
}

export async function listTasksForStudent(studentId?: number | null): Promise<TaskItem[]> {
  try {
    await ensureInitialSeedData();
    const taskRows = await db.select().from(tasks).orderBy(desc(tasks.createdAt));
    const completionMap = new Map<number, string>();

    if (studentId) {
      const comps = await db
        .select()
        .from(studentTaskCompletions)
        .where(eq(studentTaskCompletions.studentId, studentId));
      for (const c of comps) {
        completionMap.set(c.taskId, c.completedAt.toISOString());
      }
    }

    return taskRows.map((t) => ({
      id: t.id,
      title: t.title,
      description: t.description,
      module: t.module,
      points: t.points,
      dueDate: t.dueDate,
      targetGrade: t.targetGrade,
      completed: completionMap.has(t.id),
      completedAt: completionMap.get(t.id) ?? null,
      createdAt: t.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listTasksForStudent', error);
  }
}

export async function createTask(input: {
  creatorUserId: number;
  title: string;
  description: string;
  module: string;
  points: number;
  dueDate: string;
  targetGrade: string;
}): Promise<TaskItem> {
  try {
    const [row] = await db
      .insert(tasks)
      .values({
        creatorUserId: input.creatorUserId,
        title: input.title.trim(),
        description: input.description.trim(),
        module: input.module.trim() || 'Genel',
        points: Math.max(5, Math.min(500, Math.round(input.points || 20))),
        dueDate: input.dueDate.trim(),
        targetGrade: input.targetGrade.trim() || 'Tümü',
      })
      .returning();

    return {
      id: row.id,
      title: row.title,
      description: row.description,
      module: row.module,
      points: row.points,
      dueDate: row.dueDate,
      targetGrade: row.targetGrade,
      completed: false,
      completedAt: null,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createTask', error);
  }
}

export async function toggleTaskCompletion(
  taskId: number,
  studentId: number,
): Promise<{ completed: boolean; pointsDelta: number; taskTitle: string }> {
  try {
    const taskRows = await db.select().from(tasks).where(eq(tasks.id, taskId)).limit(1);
    if (taskRows.length === 0) {
      throw new Error('Görev bulunamadı.');
    }
    const task = taskRows[0];

    const existing = await db
      .select()
      .from(studentTaskCompletions)
      .where(
        and(
          eq(studentTaskCompletions.taskId, taskId),
          eq(studentTaskCompletions.studentId, studentId),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      await db.delete(studentTaskCompletions).where(eq(studentTaskCompletions.id, existing[0].id));
      await db
        .update(students)
        .set({ academicPoints: sql`GREATEST(0, ${students.academicPoints} - ${task.points})` })
        .where(eq(students.id, studentId));
      return { completed: false, pointsDelta: -task.points, taskTitle: task.title };
    } else {
      await db.insert(studentTaskCompletions).values({ taskId, studentId });
      await db
        .update(students)
        .set({ academicPoints: sql`${students.academicPoints} + ${task.points}` })
        .where(eq(students.id, studentId));
      return { completed: true, pointsDelta: task.points, taskTitle: task.title };
    }
  } catch (error) {
    wrapDbError('toggleTaskCompletion', error);
  }
}

export async function deleteTask(id: number): Promise<boolean> {
  try {
    const res = await db.delete(tasks).where(eq(tasks.id, id)).returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('deleteTask', error);
  }
}

export async function listAllBadges(): Promise<BadgeItem[]> {
  try {
    await ensureInitialSeedData();
    const rows = await db.select().from(badges).orderBy(badges.id);
    return rows.map((b) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      description: b.description,
      category: b.category,
      pointsReward: b.pointsReward,
    }));
  } catch (error) {
    wrapDbError('listAllBadges', error);
  }
}

export async function listBadgesForStudent(studentId: number): Promise<BadgeItem[]> {
  try {
    const rows = await db
      .select({
        badge: badges,
        awardedAt: studentBadges.awardedAt,
      })
      .from(studentBadges)
      .innerJoin(badges, eq(studentBadges.badgeId, badges.id))
      .where(eq(studentBadges.studentId, studentId))
      .orderBy(desc(studentBadges.awardedAt));

    return rows.map(({ badge: b, awardedAt }) => ({
      id: b.id,
      code: b.code,
      name: b.name,
      description: b.description,
      category: b.category,
      pointsReward: b.pointsReward,
      awardedAt: awardedAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listBadgesForStudent', error);
  }
}

export async function awardBadgeToStudent(studentId: number, badgeId: number): Promise<BadgeItem> {
  try {
    const badgeRows = await db.select().from(badges).where(eq(badges.id, badgeId)).limit(1);
    if (badgeRows.length === 0) throw new Error('Rozet bulunamadı.');
    const badge = badgeRows[0];

    const existing = await db
      .select()
      .from(studentBadges)
      .where(and(eq(studentBadges.studentId, studentId), eq(studentBadges.badgeId, badgeId)))
      .limit(1);

    let awardedAt = new Date();
    if (existing.length === 0) {
      const [inserted] = await db
        .insert(studentBadges)
        .values({ studentId, badgeId })
        .returning();
      awardedAt = inserted.awardedAt;
      await db
        .update(students)
        .set({ academicPoints: sql`${students.academicPoints} + ${badge.pointsReward}` })
        .where(eq(students.id, studentId));
    } else {
      awardedAt = existing[0].awardedAt;
    }

    return {
      id: badge.id,
      code: badge.code,
      name: badge.name,
      description: badge.description,
      category: badge.category,
      pointsReward: badge.pointsReward,
      awardedAt: awardedAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('awardBadgeToStudent', error);
  }
}

export async function listMessagesForStudent(studentId: number): Promise<MessageItem[]> {
  try {
    const rows = await db
      .select({
        msg: messages,
        senderName: users.fullName,
      })
      .from(messages)
      .leftJoin(users, eq(messages.senderUserId, users.id))
      .where(eq(messages.studentId, studentId))
      .orderBy(desc(messages.createdAt));

    return rows.map(({ msg, senderName }) => ({
      id: msg.id,
      studentId: msg.studentId,
      direction: msg.direction === 'student_to_teacher' ? 'student_to_teacher' : 'teacher_to_student',
      senderName:
        msg.direction === 'student_to_teacher'
          ? senderName ?? 'Öğrenci'
          : senderName ?? 'Reis Bedir',
      subject: msg.subject,
      body: msg.body,
      isRead: msg.isRead,
      createdAt: msg.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listMessagesForStudent', error);
  }
}

export async function listAllMessagesForTeacher(): Promise<MessageItem[]> {
  try {
    const rows = await db
      .select({
        msg: messages,
        firstName: students.firstName,
        lastName: students.lastName,
        grade: students.grade,
        section: students.section,
      })
      .from(messages)
      .innerJoin(students, eq(messages.studentId, students.id))
      .orderBy(desc(messages.createdAt))
      .limit(80);

    return rows.map(({ msg, firstName, lastName, grade, section }) => ({
      id: msg.id,
      studentId: msg.studentId,
      studentName: `${firstName} ${lastName} (${grade} - ${section})`,
      direction: msg.direction === 'student_to_teacher' ? 'student_to_teacher' : 'teacher_to_student',
      senderName:
        msg.direction === 'student_to_teacher'
          ? `${firstName} ${lastName}`
          : 'Reis Bedir',
      subject: msg.subject,
      body: msg.body,
      isRead: msg.isRead,
      createdAt: msg.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listAllMessagesForTeacher', error);
  }
}

export async function sendMessageToStudent(input: {
  senderUserId: number;
  studentId: number;
  subject: string;
  body: string;
}): Promise<MessageItem> {
  try {
    const [row] = await db
      .insert(messages)
      .values({
        senderUserId: input.senderUserId,
        studentId: input.studentId,
        direction: 'teacher_to_student',
        subject: input.subject.trim(),
        body: input.body.trim(),
      })
      .returning();

    return {
      id: row.id,
      studentId: row.studentId,
      direction: 'teacher_to_student',
      senderName: 'Reis Bedir',
      subject: row.subject,
      body: row.body,
      isRead: row.isRead,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('sendMessageToStudent', error);
  }
}

export async function sendMessageFromStudent(input: {
  senderUserId: number;
  studentId: number;
  senderName: string;
  subject: string;
  body: string;
}): Promise<MessageItem> {
  try {
    const [row] = await db
      .insert(messages)
      .values({
        senderUserId: input.senderUserId,
        studentId: input.studentId,
        direction: 'student_to_teacher',
        subject: input.subject.trim(),
        body: input.body.trim(),
        isRead: false,
      })
      .returning();

    return {
      id: row.id,
      studentId: row.studentId,
      direction: 'student_to_teacher',
      senderName: input.senderName,
      subject: row.subject,
      body: row.body,
      isRead: row.isRead,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('sendMessageFromStudent', error);
  }
}

export async function markMessageRead(messageId: number, studentId: number): Promise<boolean> {
  try {
    const res = await db
      .update(messages)
      .set({ isRead: true })
      .where(and(eq(messages.id, messageId), eq(messages.studentId, studentId)))
      .returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('markMessageRead', error);
  }
}

export async function markMessageReadByTeacher(messageId: number): Promise<boolean> {
  try {
    const res = await db
      .update(messages)
      .set({ isRead: true })
      .where(eq(messages.id, messageId))
      .returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('markMessageReadByTeacher', error);
  }
}

function mapGameRow(g: typeof studentGames.$inferSelect): GameSubmission {
  return {
    id: String(g.id),
    studentId: g.studentId,
    firstName: g.firstName,
    lastName: g.lastName,
    grade: g.grade,
    section: g.section,
    branch: g.branch,
    gameTitle: g.gameTitle,
    engine: g.engine,
    description: g.description,
    submissionType: g.submissionType === 'file' ? 'file' : 'url',
    gameUrl: g.gameUrl ?? undefined,
    fileName: g.fileName ?? undefined,
    fileUrl: g.fileUrl ?? undefined,
    fileSize: g.fileSize ?? undefined,
    teacherStatus: (g.teacherStatus as TeacherReviewStatus) || 'Beklemede',
    teacherScore: g.teacherScore,
    teacherNote: g.teacherNote ?? undefined,
    createdAt: g.createdAt.toISOString(),
  };
}

export async function listGames(): Promise<GameSubmission[]> {
  try {
    await ensureInitialSeedData();
    const rows = await db.select().from(studentGames).orderBy(desc(studentGames.createdAt));
    return rows.map(mapGameRow);
  } catch (error) {
    wrapDbError('listGames', error);
  }
}

export async function getGameById(gameId: number): Promise<GameSubmission | null> {
  try {
    const rows = await db.select().from(studentGames).where(eq(studentGames.id, gameId)).limit(1);
    return rows[0] ? mapGameRow(rows[0]) : null;
  } catch (error) {
    wrapDbError('getGameById', error);
  }
}

export async function createGame(input: {
  studentId?: number | null;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  branch: string;
  gameTitle: string;
  engine: string;
  description: string;
  submissionType: 'url' | 'file';
  gameUrl?: string;
  fileName?: string;
  fileUrl?: string;
  fileSize?: number;
}): Promise<GameSubmission> {
  try {
    const [row] = await db
      .insert(studentGames)
      .values({
        studentId: input.studentId ?? null,
        firstName: input.firstName.trim(),
        lastName: input.lastName.trim(),
        grade: input.grade.trim(),
        section: normalizeSection(input.section),
        branch: input.branch.trim(),
        gameTitle: input.gameTitle.trim(),
        engine: input.engine.trim(),
        description: input.description.trim(),
        submissionType: input.submissionType,
        gameUrl: input.gameUrl?.trim() || null,
        fileName: input.fileName || null,
        fileUrl: input.fileUrl || null,
        fileSize: input.fileSize ?? null,
        teacherStatus: 'Beklemede',
      })
      .returning();

    if (input.studentId) {
      await db
        .update(students)
        .set({ academicPoints: sql`${students.academicPoints} + 30` })
        .where(eq(students.id, input.studentId));
    }

    return mapGameRow(row);
  } catch (error) {
    wrapDbError('createGame', error);
  }
}

export async function updateGameReview(
  gameId: number,
  updates: {
    teacherStatus?: TeacherReviewStatus;
    teacherNote?: string;
    teacherScore?: number | null;
  },
): Promise<GameSubmission | null> {
  try {
    const existing = await db.select().from(studentGames).where(eq(studentGames.id, gameId)).limit(1);
    if (existing.length === 0) return null;
    const cur = existing[0];

    const [updated] = await db
      .update(studentGames)
      .set({
        teacherStatus: updates.teacherStatus ?? cur.teacherStatus,
        teacherNote: updates.teacherNote !== undefined ? updates.teacherNote.trim() : cur.teacherNote,
        teacherScore:
          updates.teacherScore !== undefined
            ? updates.teacherScore === null
              ? null
              : Math.max(0, Math.min(100, Math.round(updates.teacherScore)))
            : cur.teacherScore,
      })
      .where(eq(studentGames.id, gameId))
      .returning();

    return mapGameRow(updated);
  } catch (error) {
    wrapDbError('updateGameReview', error);
  }
}

export async function deleteGame(gameId: number): Promise<boolean> {
  try {
    const res = await db.delete(studentGames).where(eq(studentGames.id, gameId)).returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('deleteGame', error);
  }
}

export async function listExams(): Promise<ExamResult[]> {
  try {
    await ensureInitialSeedData();
    const examRows = await db.select().from(exams).orderBy(exams.examDate);
    const subjectRows = await db.select().from(examSubjectResults);

    const subMap = new Map<number, ExamSubjectScore[]>();
    for (const s of subjectRows) {
      const arr = subMap.get(s.examId) ?? [];
      arr.push({
        name: s.subjectName,
        maxQuestions: s.maxQuestions,
        correct: s.correct,
        wrong: s.wrong,
        net: s.net,
      });
      subMap.set(s.examId, arr);
    }

    return examRows.map((e) => ({
      id: String(e.id),
      studentId: e.studentId,
      studentName: e.studentName,
      examName: e.examName,
      examDate: e.examDate,
      examType: e.examType === 'AYT' ? 'AYT' : 'TYT',
      field: (e.field as ExamField) || 'Sayısal',
      subjects: subMap.get(e.id) ?? [],
      totalNet: e.totalNet,
      maxTotalQuestions: e.maxTotalQuestions,
      accuracyPercent: e.accuracyPercent,
      estimatedScore: e.estimatedScore,
      aiAnalysis: e.aiAnalysis ?? undefined,
      createdAt: e.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listExams', error);
  }
}

export async function createExam(input: {
  studentId?: number | null;
  studentName: string;
  examName: string;
  examDate: string;
  examType: ExamType;
  field: ExamField;
  subjects: ExamSubjectScore[];
  totalNet: number;
  maxTotalQuestions: number;
  accuracyPercent: number;
  estimatedScore: number;
}): Promise<ExamResult> {
  try {
    const [examRow] = await db
      .insert(exams)
      .values({
        studentId: input.studentId ?? null,
        studentName: input.studentName.trim(),
        examName: input.examName.trim(),
        examDate: input.examDate,
        examType: input.examType,
        field: input.field,
        totalNet: input.totalNet,
        maxTotalQuestions: input.maxTotalQuestions,
        accuracyPercent: input.accuracyPercent,
        estimatedScore: input.estimatedScore,
      })
      .returning();

    if (input.subjects.length > 0) {
      await db.insert(examSubjectResults).values(
        input.subjects.map((sub) => ({
          examId: examRow.id,
          subjectName: sub.name,
          maxQuestions: sub.maxQuestions,
          correct: sub.correct,
          wrong: sub.wrong,
          net: sub.net,
        })),
      );
    }

    return {
      id: String(examRow.id),
      studentId: examRow.studentId,
      studentName: examRow.studentName,
      examName: examRow.examName,
      examDate: examRow.examDate,
      examType: examRow.examType === 'AYT' ? 'AYT' : 'TYT',
      field: (examRow.field as ExamField) || 'Sayısal',
      subjects: input.subjects,
      totalNet: examRow.totalNet,
      maxTotalQuestions: examRow.maxTotalQuestions,
      accuracyPercent: examRow.accuracyPercent,
      estimatedScore: examRow.estimatedScore,
      createdAt: examRow.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createExam', error);
  }
}

export async function updateExamAiAnalysis(examId: number, aiAnalysis: string): Promise<ExamResult | null> {
  try {
    await db.update(exams).set({ aiAnalysis }).where(eq(exams.id, examId));
    const all = await listExams();
    return all.find((e) => e.id === String(examId)) ?? null;
  } catch (error) {
    wrapDbError('updateExamAiAnalysis', error);
  }
}

export async function getExamById(examId: number): Promise<ExamResult | null> {
  try {
    const all = await listExams();
    return all.find((e) => e.id === String(examId)) ?? null;
  } catch (error) {
    wrapDbError('getExamById', error);
  }
}

export async function deleteExam(examId: number): Promise<boolean> {
  try {
    const res = await db.delete(exams).where(eq(exams.id, examId)).returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('deleteExam', error);
  }
}

export async function listProjects(): Promise<TeknofestProjectDraft[]> {
  try {
    await ensureInitialSeedData();
    const rows = await db
      .select()
      .from(projectSubmissions)
      .orderBy(desc(projectSubmissions.createdAt));

    return rows.map((p) => ({
      id: String(p.id),
      studentId: p.studentId,
      studentName: p.studentName,
      gradeSection: p.gradeSection,
      gradeLevel: p.gradeLevel,
      targetInstitution: p.targetInstitution,
      idea: p.idea,
      purpose: p.purpose,
      targetAudience: p.targetAudience,
      problem: p.problem,
      technology: p.technology,
      aiResult: p.aiResultJson as TeknofestAiOutput,
      teacherScore: p.teacherScore,
      teacherFeedback: p.teacherFeedback,
      createdAt: p.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listProjects', error);
  }
}

export async function createProject(
  input: Omit<TeknofestProjectDraft, 'id' | 'createdAt'>,
): Promise<TeknofestProjectDraft> {
  try {
    const [row] = await db
      .insert(projectSubmissions)
      .values({
        studentId: input.studentId ?? null,
        studentName: input.studentName.trim(),
        gradeSection: input.gradeSection.trim(),
        gradeLevel: input.gradeLevel.trim(),
        targetInstitution: input.targetInstitution.trim(),
        idea: input.idea.trim(),
        purpose: input.purpose.trim(),
        targetAudience: input.targetAudience.trim(),
        problem: input.problem.trim(),
        technology: input.technology.trim(),
        aiResultJson: input.aiResult,
      })
      .returning();

    return {
      id: String(row.id),
      studentId: row.studentId,
      studentName: row.studentName,
      gradeSection: row.gradeSection,
      gradeLevel: row.gradeLevel,
      targetInstitution: row.targetInstitution,
      idea: row.idea,
      purpose: row.purpose,
      targetAudience: row.targetAudience,
      problem: row.problem,
      technology: row.technology,
      aiResult: row.aiResultJson as TeknofestAiOutput,
      teacherScore: row.teacherScore,
      teacherFeedback: row.teacherFeedback,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createProject', error);
  }
}

export async function getProjectById(projectId: number): Promise<TeknofestProjectDraft | null> {
  try {
    const rows = await db
      .select()
      .from(projectSubmissions)
      .where(eq(projectSubmissions.id, projectId))
      .limit(1);
    if (rows.length === 0) return null;
    const p = rows[0];
    return {
      id: String(p.id),
      studentId: p.studentId,
      studentName: p.studentName,
      gradeSection: p.gradeSection,
      gradeLevel: p.gradeLevel,
      targetInstitution: p.targetInstitution,
      idea: p.idea,
      purpose: p.purpose,
      targetAudience: p.targetAudience,
      problem: p.problem,
      technology: p.technology,
      aiResult: p.aiResultJson as TeknofestAiOutput,
      teacherScore: p.teacherScore,
      teacherFeedback: p.teacherFeedback,
      createdAt: p.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('getProjectById', error);
  }
}

export async function updateProjectFeedback(
  projectId: number,
  teacherFeedback: string,
  teacherScore?: number | null,
): Promise<TeknofestProjectDraft | null> {
  try {
    const existing = await db
      .select()
      .from(projectSubmissions)
      .where(eq(projectSubmissions.id, projectId))
      .limit(1);
    if (existing.length === 0) return null;

    const nextScore =
      teacherScore !== undefined
        ? teacherScore === null
          ? null
          : Math.max(0, Math.min(100, Math.round(teacherScore)))
        : existing[0].teacherScore;

    const [updated] = await db
      .update(projectSubmissions)
      .set({
        teacherFeedback: teacherFeedback.trim() || null,
        teacherScore: nextScore,
      })
      .where(eq(projectSubmissions.id, projectId))
      .returning();
    if (!updated) return null;
    return {
      id: String(updated.id),
      studentId: updated.studentId,
      studentName: updated.studentName,
      gradeSection: updated.gradeSection,
      gradeLevel: updated.gradeLevel,
      targetInstitution: updated.targetInstitution,
      idea: updated.idea,
      purpose: updated.purpose,
      targetAudience: updated.targetAudience,
      problem: updated.problem,
      technology: updated.technology,
      aiResult: updated.aiResultJson as TeknofestAiOutput,
      teacherScore: updated.teacherScore,
      teacherFeedback: updated.teacherFeedback,
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('updateProjectFeedback', error);
  }
}

export async function deleteProject(projectId: number): Promise<boolean> {
  try {
    const res = await db.delete(projectSubmissions).where(eq(projectSubmissions.id, projectId)).returning();
    return res.length > 0;
  } catch (error) {
    wrapDbError('deleteProject', error);
  }
}

export async function getSocialProjectById(id: number): Promise<SocialProject | null> {
  try {
    const rows = await db.select().from(socialProjects).where(eq(socialProjects.id, id)).limit(1);
    if (rows.length === 0) return null;
    const s = rows[0];
    return {
      id: String(s.id),
      studentId: s.studentId,
      studentName: s.studentName,
      gradeSection: s.gradeSection,
      title: s.title,
      category: s.category,
      targetGroup: s.targetGroup,
      summary: s.summary,
      steps: Array.isArray(s.stepsJson) ? (s.stepsJson as string[]) : [],
      expectedImpact: s.expectedImpact,
      status: (s.status as SocialProject['status']) || 'Taslak',
      createdAt: s.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('getSocialProjectById', error);
  }
}

export async function listSocialProjects(): Promise<SocialProject[]> {
  try {
    await ensureInitialSeedData();
    const rows = await db
      .select()
      .from(socialProjects)
      .orderBy(desc(socialProjects.createdAt));

    return rows.map((s) => ({
      id: String(s.id),
      studentId: s.studentId,
      studentName: s.studentName,
      gradeSection: s.gradeSection,
      title: s.title,
      category: s.category,
      targetGroup: s.targetGroup,
      summary: s.summary,
      steps: Array.isArray(s.stepsJson) ? (s.stepsJson as string[]) : [],
      expectedImpact: s.expectedImpact,
      status: (s.status as SocialProject['status']) || 'Taslak',
      createdAt: s.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listSocialProjects', error);
  }
}

export async function createSocialProject(
  input: Omit<SocialProject, 'id' | 'createdAt' | 'status'>,
): Promise<SocialProject> {
  try {
    const [row] = await db
      .insert(socialProjects)
      .values({
        studentId: input.studentId ?? null,
        studentName: input.studentName.trim(),
        gradeSection: (input.gradeSection ?? '10-A').trim(),
        title: input.title.trim(),
        category: (input.category ?? 'Geri Dönüşüm ve Sıfır Atık').trim(),
        targetGroup: (input.targetGroup ?? 'Okul Topluluğu').trim(),
        summary: input.summary.trim(),
        stepsJson: Array.isArray(input.steps) && input.steps.length > 0 ? input.steps : ['Planlama', 'Uygulama'],
        expectedImpact: (input.expectedImpact ?? '').trim(),
        status: 'Taslak',
      })
      .returning();

    if (input.studentId) {
      await db
        .update(students)
        .set({ socialPoints: sql`${students.socialPoints} + 25` })
        .where(eq(students.id, input.studentId));
    }

    return {
      id: String(row.id),
      studentId: row.studentId,
      studentName: row.studentName,
      gradeSection: row.gradeSection,
      title: row.title,
      category: row.category,
      targetGroup: row.targetGroup,
      summary: row.summary,
      steps: Array.isArray(row.stepsJson) ? (row.stepsJson as string[]) : [],
      expectedImpact: row.expectedImpact,
      status: 'Taslak',
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createSocialProject', error);
  }
}

export async function updateSocialProjectStatus(
  id: number,
  status: SocialProject['status'],
): Promise<SocialProject | null> {
  try {
    const [updated] = await db
      .update(socialProjects)
      .set({ status })
      .where(eq(socialProjects.id, id))
      .returning();
    if (!updated) return null;
    return {
      id: String(updated.id),
      studentId: updated.studentId,
      studentName: updated.studentName,
      gradeSection: updated.gradeSection,
      title: updated.title,
      category: updated.category,
      targetGroup: updated.targetGroup,
      summary: updated.summary,
      steps: Array.isArray(updated.stepsJson) ? (updated.stepsJson as string[]) : [],
      expectedImpact: updated.expectedImpact,
      status: (updated.status as SocialProject['status']) || 'Taslak',
      createdAt: updated.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('updateSocialProjectStatus', error);
  }
}

export async function listAuditLogs(actorEmail?: string): Promise<AuditLogItem[]> {
  try {
    const rows = actorEmail
      ? await db
          .select()
          .from(auditLogs)
          .where(eq(auditLogs.actorEmail, actorEmail))
          .orderBy(desc(auditLogs.createdAt))
          .limit(40)
      : await db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(100);

    return rows.map((r) => ({
      id: r.id,
      actorEmail: r.actorEmail,
      actorRole: r.actorRole,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      details: r.details,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listAuditLogs', error);
  }
}

export async function getPublicAggregateCounts(): Promise<{
  classCount: number;
  studentCount: number;
  gameCount: number;
  projectCount: number;
  examCount: number;
  socialCount: number;
}> {
  try {
    await ensureInitialSeedData();
    const [cls, stu, gm, prj, ex, soc] = await Promise.all([
      db.select({ c: sql<number>`count(*)::int` }).from(classes),
      db.select({ c: sql<number>`count(*)::int` }).from(students),
      db.select({ c: sql<number>`count(*)::int` }).from(studentGames),
      db.select({ c: sql<number>`count(*)::int` }).from(projectSubmissions),
      db.select({ c: sql<number>`count(*)::int` }).from(exams),
      db.select({ c: sql<number>`count(*)::int` }).from(socialProjects),
    ]);
    return {
      classCount: cls[0]?.c ?? 0,
      studentCount: stu[0]?.c ?? 0,
      gameCount: gm[0]?.c ?? 0,
      projectCount: prj[0]?.c ?? 0,
      examCount: ex[0]?.c ?? 0,
      socialCount: soc[0]?.c ?? 0,
    };
  } catch (error) {
    wrapDbError('getPublicAggregateCounts', error);
  }
}

export async function listStudyPdfs(): Promise<StudyPdfItem[]> {
  try {
    const rows = await db.select().from(studyPdfs).orderBy(desc(studyPdfs.createdAt));
    return rows.map((r) => ({
      id: r.id,
      title: r.title,
      description: r.description ?? null,
      course: r.course,
      unitTag: r.unitTag ?? null,
      fileName: r.fileName,
      fileUrl: r.fileUrl,
      fileSize: r.fileSize,
      createdAt: r.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listStudyPdfs', error);
  }
}

export async function getStudyPdfById(id: number): Promise<StudyPdfItem | null> {
  try {
    const rows = await db.select().from(studyPdfs).where(eq(studyPdfs.id, id)).limit(1);
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      description: r.description ?? null,
      course: r.course,
      unitTag: r.unitTag ?? null,
      fileName: r.fileName,
      fileUrl: r.fileUrl,
      fileSize: r.fileSize,
      createdAt: r.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('getStudyPdfById', error);
  }
}

export async function createStudyPdf(input: {
  title: string;
  description?: string | null;
  course: string;
  unitTag?: string | null;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  uploadedByUserId: number;
}): Promise<StudyPdfItem> {
  try {
    const [row] = await db
      .insert(studyPdfs)
      .values({
        title: input.title.trim(),
        description: input.description?.trim() || null,
        course: input.course.trim() || 'Bilişim Teknolojileri ve Yazılım',
        unitTag: input.unitTag?.trim() || null,
        fileName: input.fileName,
        fileUrl: input.fileUrl,
        fileSize: input.fileSize,
        uploadedByUserId: input.uploadedByUserId,
      })
      .returning();

    return {
      id: row.id,
      title: row.title,
      description: row.description ?? null,
      course: row.course,
      unitTag: row.unitTag ?? null,
      fileName: row.fileName,
      fileUrl: row.fileUrl,
      fileSize: row.fileSize,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('createStudyPdf', error);
  }
}

export async function deleteStudyPdf(id: number): Promise<StudyPdfItem | null> {
  try {
    const rows = await db.delete(studyPdfs).where(eq(studyPdfs.id, id)).returning();
    const r = rows[0];
    if (!r) return null;
    return {
      id: r.id,
      title: r.title,
      description: r.description ?? null,
      course: r.course,
      unitTag: r.unitTag ?? null,
      fileName: r.fileName,
      fileUrl: r.fileUrl,
      fileSize: r.fileSize,
      createdAt: r.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('deleteStudyPdf', error);
  }
}

export async function getTeacherPasscodeHash(teacherEmail: string): Promise<string | null> {
  try {
    const rows = await db
      .select()
      .from(teacherSettings)
      .where(eq(teacherSettings.teacherEmail, teacherEmail.trim().toLowerCase()))
      .limit(1);
    return rows[0]?.passcodeHash ?? null;
  } catch (error) {
    wrapDbError('getTeacherPasscodeHash', error);
  }
}

export async function upsertTeacherPasscodeHash(
  teacherEmail: string,
  passcodeHash: string,
): Promise<void> {
  try {
    const norm = teacherEmail.trim().toLowerCase();
    await db
      .insert(teacherSettings)
      .values({
        teacherEmail: norm,
        passcodeHash,
        updatedAt: new Date(),
      })
      .onConflictDoUpdate({
        target: teacherSettings.teacherEmail,
        set: {
          passcodeHash,
          updatedAt: new Date(),
        },
      });
  } catch (error) {
    wrapDbError('upsertTeacherPasscodeHash', error);
  }
}

export async function getSiteCmsSettings(): Promise<SiteCmsSettings> {
  try {
    await ensureInitialSeedData();
    const rows = await db
      .select()
      .from(siteSettings)
      .where(eq(siteSettings.settingKey, 'site_cms'))
      .limit(1);
    const row = rows[0];
    if (!row) {
      return { ...DEFAULT_SITE_CMS_SETTINGS };
    }
    return {
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoKeywords: row.seoKeywords,
      heroTitle: row.heroTitle,
      heroSubtitle: row.heroSubtitle,
      brandSlogan: row.brandSlogan,
      welcomeTitle: row.welcomeTitle,
      welcomeBody: row.welcomeBody,
      wordpressUrl: row.wordpressUrl || DEFAULT_SITE_CMS_SETTINGS.wordpressUrl,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('getSiteCmsSettings', error);
  }
}

export async function upsertSiteCmsSettings(
  input: SiteCmsSettings,
): Promise<SiteCmsSettings> {
  try {
    const values = {
      settingKey: 'site_cms',
      seoTitle: input.seoTitle.trim() || DEFAULT_SITE_CMS_SETTINGS.seoTitle,
      seoDescription: input.seoDescription.trim() || DEFAULT_SITE_CMS_SETTINGS.seoDescription,
      seoKeywords: input.seoKeywords.trim() || DEFAULT_SITE_CMS_SETTINGS.seoKeywords,
      heroTitle: input.heroTitle.trim() || DEFAULT_SITE_CMS_SETTINGS.heroTitle,
      heroSubtitle: input.heroSubtitle.trim() || DEFAULT_SITE_CMS_SETTINGS.heroSubtitle,
      brandSlogan: input.brandSlogan.trim() || DEFAULT_SITE_CMS_SETTINGS.brandSlogan,
      welcomeTitle: input.welcomeTitle.trim() || DEFAULT_SITE_CMS_SETTINGS.welcomeTitle,
      welcomeBody: input.welcomeBody.trim() || DEFAULT_SITE_CMS_SETTINGS.welcomeBody,
      wordpressUrl: input.wordpressUrl?.trim() || null,
      updatedAt: new Date(),
    };

    const [row] = await db
      .insert(siteSettings)
      .values(values)
      .onConflictDoUpdate({
        target: siteSettings.settingKey,
        set: values,
      })
      .returning();

    return {
      seoTitle: row.seoTitle,
      seoDescription: row.seoDescription,
      seoKeywords: row.seoKeywords,
      heroTitle: row.heroTitle,
      heroSubtitle: row.heroSubtitle,
      brandSlogan: row.brandSlogan,
      welcomeTitle: row.welcomeTitle,
      welcomeBody: row.welcomeBody,
      wordpressUrl: row.wordpressUrl ?? null,
      updatedAt: row.updatedAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('upsertSiteCmsSettings', error);
  }
}

export async function listPublicProjectShowcase(): Promise<{
  games: Array<{
    id: string;
    title: string;
    engine: string;
    gradeLabel: string;
    status: string;
    score: number | null;
    summary: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    institution: string;
    gradeLevel: string;
    score: number | null;
    summary: string;
  }>;
}> {
  try {
    await ensureInitialSeedData();
    const [gameRows, projRows] = await Promise.all([
      db.select().from(studentGames).orderBy(desc(studentGames.createdAt)).limit(12),
      db.select().from(projectSubmissions).orderBy(desc(projectSubmissions.createdAt)).limit(12),
    ]);

    return {
      games: gameRows.map((g) => ({
        id: String(g.id),
        title: g.gameTitle,
        engine: g.engine,
        gradeLabel: `${g.grade} · ${g.branch}`,
        status: g.teacherStatus,
        score: g.teacherScore ?? null,
        summary: g.description,
      })),
      projects: projRows.map((p) => {
        const ai = p.aiResultJson as TeknofestAiOutput;
        return {
          id: String(p.id),
          title: ai?.projectTitle || p.idea,
          institution: p.targetInstitution,
          gradeLevel: p.gradeLevel,
          score: p.teacherScore ?? null,
          summary: p.purpose,
        };
      }),
    };
  } catch (error) {
    wrapDbError('listPublicProjectShowcase', error);
  }
}

export async function listBookedSlotsForDate(appointmentDate: string): Promise<string[]> {
  try {
    const rows = await db
      .select({ slot: appointments.appointmentSlot })
      .from(appointments)
      .where(
        and(
          eq(appointments.appointmentDate, appointmentDate),
          ne(appointments.status, 'İptal'),
        ),
      );
    return rows.map((r) => r.slot);
  } catch (error) {
    wrapDbError('listBookedSlotsForDate', error);
  }
}

export async function createAppointment(input: {
  fullName: string;
  email: string;
  classOrOrg?: string | null;
  topic: string;
  appointmentDate: string;
  appointmentSlot: string;
  message: string;
}): Promise<AppointmentItem> {
  try {
    const existing = await db
      .select({ id: appointments.id })
      .from(appointments)
      .where(
        and(
          eq(appointments.appointmentDate, input.appointmentDate.trim()),
          eq(appointments.appointmentSlot, input.appointmentSlot.trim()),
          ne(appointments.status, 'İptal'),
        ),
      )
      .limit(1);

    if (existing.length > 0) {
      throw new Error('SLOT_TAKEN');
    }

    const [row] = await db
      .insert(appointments)
      .values({
        fullName: input.fullName.trim(),
        email: input.email.trim().toLowerCase(),
        classOrOrg: input.classOrOrg?.trim() || null,
        topic: input.topic.trim(),
        appointmentDate: input.appointmentDate.trim(),
        appointmentSlot: input.appointmentSlot.trim(),
        message: input.message.trim(),
        status: 'Bekliyor',
      })
      .returning();

    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      classOrOrg: row.classOrOrg ?? null,
      topic: row.topic,
      appointmentDate: row.appointmentDate,
      appointmentSlot: row.appointmentSlot,
      message: row.message,
      status: (row.status as AppointmentStatus) || 'Bekliyor',
      teacherNote: row.teacherNote ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    if (error instanceof Error && error.message === 'SLOT_TAKEN') {
      throw error;
    }
    wrapDbError('createAppointment', error);
  }
}

export async function listAppointments(): Promise<AppointmentItem[]> {
  try {
    const rows = await db
      .select()
      .from(appointments)
      .orderBy(desc(appointments.createdAt))
      .limit(100);
    return rows.map((row) => ({
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      classOrOrg: row.classOrOrg ?? null,
      topic: row.topic,
      appointmentDate: row.appointmentDate,
      appointmentSlot: row.appointmentSlot,
      message: row.message,
      status: (row.status as AppointmentStatus) || 'Bekliyor',
      teacherNote: row.teacherNote ?? null,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    wrapDbError('listAppointments', error);
  }
}

export async function updateAppointmentStatus(
  id: number,
  status: AppointmentStatus,
  teacherNote?: string | null,
): Promise<AppointmentItem | null> {
  try {
    const [row] = await db
      .update(appointments)
      .set({
        status,
        teacherNote: teacherNote !== undefined ? teacherNote?.trim() || null : undefined,
      })
      .where(eq(appointments.id, id))
      .returning();
    if (!row) return null;
    return {
      id: row.id,
      fullName: row.fullName,
      email: row.email,
      classOrOrg: row.classOrOrg ?? null,
      topic: row.topic,
      appointmentDate: row.appointmentDate,
      appointmentSlot: row.appointmentSlot,
      message: row.message,
      status: (row.status as AppointmentStatus) || 'Bekliyor',
      teacherNote: row.teacherNote ?? null,
      createdAt: row.createdAt.toISOString(),
    };
  } catch (error) {
    wrapDbError('updateAppointmentStatus', error);
  }
}

export async function deleteAppointment(id: number): Promise<boolean> {
  try {
    const rows = await db.delete(appointments).where(eq(appointments.id, id)).returning();
    return rows.length > 0;
  } catch (error) {
    wrapDbError('deleteAppointment', error);
  }
}


