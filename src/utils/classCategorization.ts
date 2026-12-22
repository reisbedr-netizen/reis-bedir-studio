import type {
  ClassRoom,
  GameSubmission,
  StudentRecord,
  TeknofestProjectDraft,
} from '../types/portal.ts';

export const STANDARD_GRADE_OPTIONS = [
  '5. Sınıf',
  '6. Sınıf',
  '7. Sınıf',
  '8. Sınıf',
  '9. Sınıf',
  '10. Sınıf',
  '11. Sınıf',
  '12. Sınıf',
] as const;

export const HIGH_SCHOOL_GRADE_OPTIONS = [
  '9. Sınıf',
  '10. Sınıf',
  '11. Sınıf',
  '12. Sınıf',
] as const;

export const SECTION_LETTER_OPTIONS = ['A', 'B', 'C', 'D', 'E', 'F'] as const;

/**
 * 14 standart lise sınıf-şube kategorisi (9-A..9-D, 10-A..10-D, 11-A..11-C, 12-A..12-C).
 * Ek olarak ortaokul veya D/E şubelerinden gelen gönderiler dinamik olarak eklenir.
 */
export const STANDARD_CLASS_CATEGORIES: ReadonlyArray<{
  code: string;
  grade: string;
  gradeNumber: number;
  section: string;
  label: string;
}> = [
  { code: '9-A', grade: '9. Sınıf', gradeNumber: 9, section: 'A', label: '9-A Sınıfı' },
  { code: '9-B', grade: '9. Sınıf', gradeNumber: 9, section: 'B', label: '9-B Sınıfı' },
  { code: '9-C', grade: '9. Sınıf', gradeNumber: 9, section: 'C', label: '9-C Sınıfı' },
  { code: '9-D', grade: '9. Sınıf', gradeNumber: 9, section: 'D', label: '9-D Sınıfı' },
  { code: '10-A', grade: '10. Sınıf', gradeNumber: 10, section: 'A', label: '10-A Sınıfı' },
  { code: '10-B', grade: '10. Sınıf', gradeNumber: 10, section: 'B', label: '10-B Sınıfı' },
  { code: '10-C', grade: '10. Sınıf', gradeNumber: 10, section: 'C', label: '10-C Sınıfı' },
  { code: '10-D', grade: '10. Sınıf', gradeNumber: 10, section: 'D', label: '10-D Sınıfı' },
  { code: '11-A', grade: '11. Sınıf', gradeNumber: 11, section: 'A', label: '11-A Sınıfı' },
  { code: '11-B', grade: '11. Sınıf', gradeNumber: 11, section: 'B', label: '11-B Sınıfı' },
  { code: '11-C', grade: '11. Sınıf', gradeNumber: 11, section: 'C', label: '11-C Sınıfı' },
  { code: '12-A', grade: '12. Sınıf', gradeNumber: 12, section: 'A', label: '12-A Sınıfı' },
  { code: '12-B', grade: '12. Sınıf', gradeNumber: 12, section: 'B', label: '12-B Sınıfı' },
  { code: '12-C', grade: '12. Sınıf', gradeNumber: 12, section: 'C', label: '12-C Sınıfı' },
];

export interface ParsedClassInfo {
  grade: string;
  gradeNumber: number;
  section: string;
  classCode: string;
  displayLabel: string;
}

export function cleanTurkishUpper(value: string): string {
  return value.trim().toLocaleUpperCase('tr-TR');
}

/**
 * Strips a redundant grade prefix when a student enters "10A" or "10-B" in the şube input
 * alongside grade = "10. Sınıf".
 */
export function normalizeSectionForGrade(grade: string, rawSection: string): string {
  const gradeMatch = grade.match(/(\d{1,2})/);
  const gradeDigits = gradeMatch ? gradeMatch[1] : '';
  let cleaned = cleanTurkishUpper(rawSection).replace(/ŞUBESİ|SINIFI|SINIF/gi, '').trim();

  if (gradeDigits) {
    const prefixedRegex = new RegExp(`^${gradeDigits}\\s*[-./]?\\s*([A-ZÇĞİÖŞÜ]+)$`);
    const match = cleaned.match(prefixedRegex);
    if (match && match[1]) {
      cleaned = match[1];
    }
  } else {
    const anyPrefixed = cleaned.match(/^\d{1,2}\s*[-./]?\s*([A-ZÇĞİÖŞÜ]+)$/);
    if (anyPrefixed && anyPrefixed[1]) {
      cleaned = anyPrefixed[1];
    }
  }

  return cleaned.replace(/[^A-ZÇĞİÖŞÜ0-9]/g, '').slice(0, 5) || cleanTurkishUpper(rawSection).slice(0, 5);
}

/**
 * Parses grade + section (from structured fields or combined strings such as
 * "10. Sınıf - A · Bilişim", "10A", "10-B", "9/C") into a canonical class category.
 */
export function parseClassCategory(
  rawGrade?: string | null,
  rawSectionOrCombined?: string | null,
): ParsedClassInfo {
  const gText = (rawGrade ?? '').trim();
  const sText = (rawSectionOrCombined ?? '').trim();

  // Check if combined text explicitly contains a class pattern like "10. Sınıf - A", "10-A", "10A", "9 / B"
  const beforeDot = sText.split('·')[0]?.trim() ?? sText;
  const combinedMatch = beforeDot.match(
    /^(\d{1,2})(?:\s*\.\s*s[ıi]n[ıi]f)?\s*[-./]?\s*([a-zA-ZçğıöşüÇĞİÖŞÜ]{1,3})\b/i,
  );

  const gradeNumFromGrade = gText.match(/(\d{1,2})/);
  let gradeNumber = gradeNumFromGrade ? Number(gradeNumFromGrade[1]) : 99;
  let section = '';

  if (gradeNumFromGrade) {
    section = normalizeSectionForGrade(gText, sText);
  } else if (combinedMatch) {
    gradeNumber = Number(combinedMatch[1]);
    section = cleanTurkishUpper(combinedMatch[2]);
  } else if (/^[a-zA-ZçğıöşüÇĞİÖŞÜ]{1,2}$/.test(beforeDot)) {
    section = cleanTurkishUpper(beforeDot);
  }

  if (gradeNumber >= 1 && gradeNumber <= 12) {
    const grade = `${gradeNumber}. Sınıf`;
    const cleanSection = section || 'A';
    const classCode = `${gradeNumber}-${cleanSection}`;
    return {
      grade,
      gradeNumber,
      section: cleanSection,
      classCode,
      displayLabel: `${classCode} Sınıfı`,
    };
  }

  return {
    grade: 'Genel / Diğer',
    gradeNumber: 99,
    section: section || 'Genel',
    classCode: 'Genel',
    displayLabel: 'Genel / Diğer',
  };
}

export function formatProjectGradeSectionLabel(
  grade: string,
  section: string,
  branch?: string | null,
): string {
  const parsed = parseClassCategory(grade, section);
  const cleanBranch = (branch ?? '').trim();
  return cleanBranch ? `${parsed.classCode} · ${cleanBranch}` : parsed.classCode;
}

export interface ClassCategoryOption {
  code: string;
  grade: string;
  gradeNumber: number;
  section: string;
  label: string;
  count: number;
}

export interface ClassGroupedGames {
  key: string;
  classCode: string;
  grade: string;
  gradeNumber: number;
  section: string;
  label: string;
  branches: string[];
  submissions: GameSubmission[];
}

export function groupGamesByClassCategory(games: GameSubmission[]): ClassGroupedGames[] {
  const map = new Map<string, ClassGroupedGames>();

  for (const game of games) {
    const parsed = parseClassCategory(game.grade, game.section);
    const key = parsed.classCode;
    const branch = game.branch.trim();

    if (!map.has(key)) {
      map.set(key, {
        key,
        classCode: parsed.classCode,
        grade: parsed.grade,
        gradeNumber: parsed.gradeNumber,
        section: parsed.section,
        label: `${parsed.classCode} Sınıfı (${parsed.grade} - ${parsed.section} Şubesi)`,
        branches: branch ? [branch] : [],
        submissions: [],
      });
    }

    const group = map.get(key)!;
    if (branch && !group.branches.includes(branch)) {
      group.branches.push(branch);
    }
    group.submissions.push({
      ...game,
      grade: parsed.grade,
      section: parsed.section,
    });
  }

  const groups = Array.from(map.values());
  for (const g of groups) {
    g.submissions.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    );
  }

  groups.sort((a, b) => {
    if (a.gradeNumber !== b.gradeNumber) return a.gradeNumber - b.gradeNumber;
    return a.section.localeCompare(b.section, 'tr-TR');
  });

  return groups;
}

export interface ProjectClassBucket {
  classCode: string;
  grade: string;
  gradeNumber: number;
  section: string;
  label: string;
  projects: TeknofestProjectDraft[];
}

export interface ProjectGradeFolder {
  grade: string;
  gradeNumber: number;
  totalProjects: number;
  classes: ProjectClassBucket[];
}

/**
 * Categorizes TEKNOFEST & TÜBİTAK projects into Grade -> Class-Section (9-A, 10-A, 10-B...) folders.
 */
export function groupProjectsByGradeAndClass(
  projects: TeknofestProjectDraft[],
): ProjectGradeFolder[] {
  const gradeMap = new Map<string, ProjectGradeFolder>();

  for (const proj of projects) {
    const parsed = parseClassCategory(undefined, proj.gradeSection);
    if (!gradeMap.has(parsed.grade)) {
      gradeMap.set(parsed.grade, {
        grade: parsed.grade,
        gradeNumber: parsed.gradeNumber,
        totalProjects: 0,
        classes: [],
      });
    }
    const gradeFolder = gradeMap.get(parsed.grade)!;
    gradeFolder.totalProjects += 1;

    let bucket = gradeFolder.classes.find((c) => c.classCode === parsed.classCode);
    if (!bucket) {
      bucket = {
        classCode: parsed.classCode,
        grade: parsed.grade,
        gradeNumber: parsed.gradeNumber,
        section: parsed.section,
        label: parsed.displayLabel,
        projects: [],
      };
      gradeFolder.classes.push(bucket);
    }
    bucket.projects.push(proj);
  }

  const folders = Array.from(gradeMap.values());
  for (const folder of folders) {
    folder.classes.sort((a, b) => a.section.localeCompare(b.section, 'tr-TR'));
    for (const bucket of folder.classes) {
      bucket.projects.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
  }

  folders.sort((a, b) => a.gradeNumber - b.gradeNumber);
  return folders;
}

/**
 * Builds ordered list of class-section category pills (combining the 14 standard high-school
 * categories with any active dynamic class codes from submissions/classes/students) and counts.
 */
export function buildClassCategoryFilterOptions(params: {
  classCodesFromItems: string[];
  classes?: ClassRoom[];
  includeStandardCatalog?: boolean;
}): ClassCategoryOption[] {
  const countMap = new Map<string, number>();
  for (const code of params.classCodesFromItems) {
    countMap.set(code, (countMap.get(code) ?? 0) + 1);
  }

  const allCodes = new Set<string>();
  if (params.includeStandardCatalog !== false) {
    for (const item of STANDARD_CLASS_CATEGORIES) {
      allCodes.add(item.code);
    }
  }
  for (const cls of params.classes ?? []) {
    allCodes.add(parseClassCategory(cls.grade, cls.section).classCode);
  }
  for (const code of countMap.keys()) {
    allCodes.add(code);
  }

  const options: ClassCategoryOption[] = Array.from(allCodes).map((code) => {
    const parsed = parseClassCategory(undefined, code);
    return {
      code: parsed.classCode === 'Genel' && code !== 'Genel' ? code : parsed.classCode,
      grade: parsed.grade,
      gradeNumber: parsed.gradeNumber,
      section: parsed.section,
      label: parsed.displayLabel,
      count: countMap.get(code) ?? 0,
    };
  });

  options.sort((a, b) => {
    if (a.gradeNumber !== b.gradeNumber) return a.gradeNumber - b.gradeNumber;
    return a.section.localeCompare(b.section, 'tr-TR');
  });

  return options;
}

export function getStudentClassCode(student: Pick<StudentRecord, 'grade' | 'section'>): string {
  return parseClassCategory(student.grade, student.section).classCode;
}
