import type { GameSubmission } from '../types/portal';

export interface GameGroup {
  key: string;
  grade: string;
  section: string;
  branch: string;
  label: string;
  submissions: GameSubmission[];
}

export interface GameSubmissionInput {
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  branch: string;
  gameTitle: string;
  engine: string;
  description: string;
  submissionType: 'file' | 'url';
  gameUrl?: string;
  hasFile?: boolean;
}

export function normalizeSection(section: string): string {
  return section.trim().toLocaleUpperCase('tr-TR');
}

export function normalizeSubmissionUrl(rawUrl: string | undefined): string {
  const trimmed = (rawUrl ?? '').trim();
  if (!trimmed) return '';
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
    return trimmed;
  }
  if (/^https?:\/\//i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed)) {
    return trimmed;
  }
  return `https://${trimmed}`;
}

export function validateGameSubmission(input: GameSubmissionInput): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!input.firstName.trim()) {
    errors.firstName = 'Öğrenci adı zorunludur.';
  }
  if (!input.lastName.trim()) {
    errors.lastName = 'Öğrenci soyadı zorunludur.';
  }
  if (!input.grade.trim()) {
    errors.grade = 'Sınıf seçimi zorunludur.';
  }
  const normalizedSection = normalizeSection(input.section);
  if (!normalizedSection) {
    errors.section = 'Şube bilgisi zorunludur (ör. A, B).';
  } else if (normalizedSection.length > 5) {
    errors.section = 'Şube kodu en fazla 5 karakter olabilir.';
  }
  if (!input.branch.trim()) {
    errors.branch = 'Branş / alan seçimi zorunludur.';
  }
  if (!input.gameTitle.trim()) {
    errors.gameTitle = 'Oyun adı zorunludur.';
  }
  if (!input.description.trim()) {
    errors.description = 'Kısa oyun açıklaması zorunludur.';
  }

  if (input.submissionType === 'url') {
    const raw = (input.gameUrl ?? '').trim();
    if (!raw) {
      errors.gameUrl = 'Oyun bağlantısı (URL) giriniz.';
    } else {
      const normalized = normalizeSubmissionUrl(raw);
      try {
        const parsed = new URL(normalized);
        if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
          errors.gameUrl = 'Bağlantı http:// veya https:// ile başlamalıdır.';
        } else if (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.')) {
          errors.gameUrl = 'Geçerli bir oyun bağlantısı (ör. scratch.mit.edu/...) giriniz.';
        }
      } catch {
        errors.gameUrl = 'Geçerli bir oyun bağlantısı (URL) giriniz.';
      }
    }
  } else if (!input.hasFile) {
    errors.file = 'Lütfen bir oyun dosyası (.sb3, .zip, .html, .py vb.) seçiniz.';
  }

  return errors;
}

function extractGradeSortNumber(grade: string): number {
  const match = grade.match(/\d+/);
  return match ? Number(match[0]) : 99;
}

export function groupGamesByClassAndBranch(games: GameSubmission[]): GameGroup[] {
  const map = new Map<string, GameGroup>();

  for (const game of games) {
    const grade = game.grade.trim();
    const section = normalizeSection(game.section);
    const branch = game.branch.trim();
    const key = `${grade}__${section}__${branch}`;

    if (!map.has(key)) {
      map.set(key, {
        key,
        grade,
        section,
        branch,
        label: `${grade} - ${section} Şubesi · ${branch}`,
        submissions: [],
      });
    }

    map.get(key)!.submissions.push({
      ...game,
      section,
    });
  }

  const groups = Array.from(map.values());

  for (const group of groups) {
    group.submissions.sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );
  }

  groups.sort((a, b) => {
    const gradeDiff = extractGradeSortNumber(a.grade) - extractGradeSortNumber(b.grade);
    if (gradeDiff !== 0) return gradeDiff;
    const secDiff = a.section.localeCompare(b.section, 'tr-TR');
    if (secDiff !== 0) return secDiff;
    return a.branch.localeCompare(b.branch, 'tr-TR');
  });

  return groups;
}
