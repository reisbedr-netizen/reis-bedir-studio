import type { GameSubmission, LeaderboardEntry, StudentRecord } from '../types/portal.ts';
import { parseClassCategory } from './classCategorization.ts';

export const TEACHER_ADMIN_EMAIL = 'reisbedr@gmail.com';

export function isTeacherEmail(email?: string | null): boolean {
  if (!email) return false;
  return email.trim().toLowerCase() === TEACHER_ADMIN_EMAIL;
}

export interface StudentGameNode {
  studentKey: string;
  studentName: string;
  games: GameSubmission[];
}

export interface SectionGameNode {
  classCode: string;
  section: string;
  branch: string;
  branches: string[];
  totalGames: number;
  students: StudentGameNode[];
}

export interface GradeGameHierarchyNode {
  grade: string;
  gradeNumber: number;
  totalGames: number;
  sections: SectionGameNode[];
}

/**
 * Builds strict 4-level teacher review tree: Sınıf (9. Sınıf, 10. Sınıf...) -> Şube Kategorisi (10-A, 10-B...) -> Öğrenci -> Projeler
 */
export function buildTeacherGameHierarchy(games: GameSubmission[]): GradeGameHierarchyNode[] {
  const gradeMap = new Map<string, Map<string, Map<string, GameSubmission[]>>>();

  for (const game of games) {
    const parsed = parseClassCategory(game.grade, game.section);
    const grade = parsed.grade;
    const section = parsed.section;
    const studentName = `${game.firstName.trim()} ${game.lastName.trim()}`.trim();
    const studentKey = studentName.toLocaleLowerCase('tr-TR');

    if (!gradeMap.has(grade)) {
      gradeMap.set(grade, new Map());
    }
    const secMap = gradeMap.get(grade)!;
    if (!secMap.has(section)) {
      secMap.set(section, new Map());
    }
    const stuMap = secMap.get(section)!;
    const list = stuMap.get(`${studentKey}|||${studentName}`) ?? [];
    list.push({
      ...game,
      grade: parsed.grade,
      section: parsed.section,
    });
    stuMap.set(`${studentKey}|||${studentName}`, list);
  }

  const gradeList: GradeGameHierarchyNode[] = [];
  for (const [grade, secMap] of gradeMap.entries()) {
    const sections: SectionGameNode[] = [];
    let gradeTotal = 0;

    for (const [section, stuMap] of secMap.entries()) {
      const students: StudentGameNode[] = [];
      const branchSet = new Set<string>();
      let secTotal = 0;

      for (const [stuKeyComposite, stuGames] of stuMap.entries()) {
        const [studentKey, studentName] = stuKeyComposite.split('|||');
        const sortedGames = [...stuGames].sort(
          (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
        );
        for (const gm of sortedGames) {
          if (gm.branch?.trim()) branchSet.add(gm.branch.trim());
        }
        secTotal += sortedGames.length;
        students.push({
          studentKey,
          studentName,
          games: sortedGames,
        });
      }

      students.sort((a, b) => a.studentName.localeCompare(b.studentName, 'tr-TR'));
      gradeTotal += secTotal;
      const branches = Array.from(branchSet);
      const parsedGrade = parseClassCategory(grade, section);
      sections.push({
        classCode: parsedGrade.classCode,
        section,
        branch: branches.join(', ') || 'Genel',
        branches,
        totalGames: secTotal,
        students,
      });
    }

    sections.sort((a, b) => a.section.localeCompare(b.section, 'tr-TR'));
    const gradeNumber = parseInt(grade, 10) || 99;
    gradeList.push({
      grade,
      gradeNumber,
      totalGames: gradeTotal,
      sections,
    });
  }

  gradeList.sort((a, b) => {
    if (a.gradeNumber !== b.gradeNumber) return a.gradeNumber - b.gradeNumber;
    return a.grade.localeCompare(b.grade, 'tr-TR');
  });

  return gradeList;
}

export function computeStudentLeaderboard(students: StudentRecord[]): LeaderboardEntry[] {
  return students
    .map((s) => {
      const totalScore =
        s.academicPoints +
        s.socialPoints +
        (s.gameCount ?? 0) * 30 +
        (s.badgeCount ?? 0) * 25;
      return {
        studentId: s.id,
        fullName: `${s.firstName} ${s.lastName}`.trim(),
        gradeSection: `${s.grade} - ${s.section}`,
        branch: s.branch,
        academicPoints: s.academicPoints,
        socialPoints: s.socialPoints,
        totalScore,
        badgeCount: s.badgeCount ?? 0,
        gameCount: s.gameCount ?? 0,
      };
    })
    .sort((a, b) => {
      if (b.totalScore !== a.totalScore) return b.totalScore - a.totalScore;
      return a.fullName.localeCompare(b.fullName, 'tr-TR');
    });
}

function escapeCsvCell(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  // Protect against spreadsheet formula injection
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  const escaped = str.replace(/"/g, '""');
  return `"${escaped}"`;
}

export function formatStudentCsvReport(students: StudentRecord[]): string {
  const headers = [
    'Öğrenci No',
    'Ad',
    'Soyad',
    'E-posta',
    'Sınıf',
    'Şube',
    'Branş',
    'İngilizce Seviyesi',
    'Akademik Puan',
    'Sosyal Sorumluluk Puanı',
    'Oyun Sayısı',
    'Deneme Sayısı',
    'Proje Sayısı',
    'Rozet Sayısı',
  ];

  const rows = students.map((s) => [
    s.studentNumber ?? '-',
    s.firstName,
    s.lastName,
    s.email,
    s.grade,
    s.section,
    s.branch,
    s.englishLevel,
    s.academicPoints,
    s.socialPoints,
    s.gameCount ?? 0,
    s.examCount ?? 0,
    s.projectCount ?? 0,
    s.badgeCount ?? 0,
  ]);

  const lines = [headers, ...rows].map((row) => row.map(escapeCsvCell).join(';'));
  return '\uFEFF' + lines.join('\r\n');
}

export function isSafePreviewUrl(url?: string | null): boolean {
  if (!url) return false;
  try {
    const parsed = new URL(url.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function isHtmlPreviewableFile(fileName?: string | null): boolean {
  if (!fileName) return false;
  const lower = fileName.trim().toLowerCase();
  return lower.endsWith('.html') || lower.endsWith('.htm');
}
