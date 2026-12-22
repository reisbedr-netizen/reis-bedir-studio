import type { ExamField, ExamSubjectScore, ExamType } from '../types/portal';

export interface SubjectTemplate {
  name: string;
  maxQuestions: number;
}

export const TYT_SUBJECTS: SubjectTemplate[] = [
  { name: 'Türkçe', maxQuestions: 40 },
  { name: 'Sosyal Bilimler', maxQuestions: 20 },
  { name: 'Temel Matematik', maxQuestions: 40 },
  { name: 'Fen Bilimleri', maxQuestions: 20 },
];

export const AYT_SUBJECTS_BY_FIELD: Record<ExamField, SubjectTemplate[]> = {
  Sayısal: [
    { name: 'AYT Matematik', maxQuestions: 40 },
    { name: 'Fizik', maxQuestions: 14 },
    { name: 'Kimya', maxQuestions: 13 },
    { name: 'Biyoloji', maxQuestions: 13 },
  ],
  'Eşit Ağırlık': [
    { name: 'AYT Matematik', maxQuestions: 40 },
    { name: 'Türk Dili ve Edebiyatı', maxQuestions: 24 },
    { name: 'Tarih-1', maxQuestions: 10 },
    { name: 'Coğrafya-1', maxQuestions: 6 },
  ],
  Sözel: [
    { name: 'Türk Dili ve Edebiyatı', maxQuestions: 24 },
    { name: 'Tarih-1 & Tarih-2', maxQuestions: 21 },
    { name: 'Coğrafya-1 & Coğrafya-2', maxQuestions: 17 },
    { name: 'Felsefe Grubu & Din Kültürü', maxQuestions: 18 },
  ],
  'Yabancı Dil': [
    { name: 'YDT İngilizce', maxQuestions: 80 },
  ],
};

export function getSubjectTemplates(examType: ExamType, field: ExamField): SubjectTemplate[] {
  if (examType === 'TYT') {
    return TYT_SUBJECTS;
  }
  return AYT_SUBJECTS_BY_FIELD[field];
}

export function clampQuestionCounts(
  correct: number,
  wrong: number,
  maxQuestions: number
): { correct: number; wrong: number } {
  const safeCorrect = Math.max(0, Math.min(Math.floor(Number.isFinite(correct) ? correct : 0), maxQuestions));
  const remaining = Math.max(0, maxQuestions - safeCorrect);
  const safeWrong = Math.max(0, Math.min(Math.floor(Number.isFinite(wrong) ? wrong : 0), remaining));
  return { correct: safeCorrect, wrong: safeWrong };
}

export function calculateNet(correct: number, wrong: number, maxQuestions: number): number {
  const clamped = clampQuestionCounts(correct, wrong, maxQuestions);
  const rawNet = clamped.correct - clamped.wrong / 4;
  return Math.round(rawNet * 100) / 100;
}

export function computeExamSummary(
  examType: ExamType,
  rawSubjects: Array<{ name: string; maxQuestions: number; correct: number; wrong: number }>
): {
  subjects: ExamSubjectScore[];
  totalNet: number;
  maxTotalQuestions: number;
  accuracyPercent: number;
  estimatedScore: number;
  strongestSubject: string;
  weakestSubject: string;
} {
  const subjects: ExamSubjectScore[] = rawSubjects.map((s) => {
    const clamped = clampQuestionCounts(s.correct, s.wrong, s.maxQuestions);
    const net = calculateNet(clamped.correct, clamped.wrong, s.maxQuestions);
    return {
      name: s.name,
      maxQuestions: s.maxQuestions,
      correct: clamped.correct,
      wrong: clamped.wrong,
      net,
    };
  });

  const totalNet = Math.round(subjects.reduce((acc, s) => acc + s.net, 0) * 100) / 100;
  const maxTotalQuestions = subjects.reduce((acc, s) => acc + s.maxQuestions, 0);
  const accuracyPercent =
    maxTotalQuestions > 0
      ? Math.max(0, Math.min(100, Math.round((totalNet / maxTotalQuestions) * 1000) / 10))
      : 0;

  // Realistic base score formula (100 base + weighted net up to 500)
  const rawScore =
    examType === 'TYT'
      ? 100 + Math.max(0, totalNet) * 3.33
      : 100 + Math.max(0, totalNet) * 4.85;
  const estimatedScore = Math.min(500, Math.max(100, Math.round(rawScore * 100) / 100));

  let strongest = subjects[0]?.name ?? '-';
  let weakest = subjects[0]?.name ?? '-';
  let maxRatio = -Infinity;
  let minRatio = Infinity;

  for (const s of subjects) {
    const ratio = s.maxQuestions > 0 ? s.net / s.maxQuestions : 0;
    if (ratio > maxRatio) {
      maxRatio = ratio;
      strongest = s.name;
    }
    if (ratio < minRatio) {
      minRatio = ratio;
      weakest = s.name;
    }
  }

  return {
    subjects,
    totalNet,
    maxTotalQuestions,
    accuracyPercent,
    estimatedScore,
    strongestSubject: strongest,
    weakestSubject: weakest,
  };
}
