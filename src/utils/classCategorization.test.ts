import assert from 'node:assert/strict';
import test from 'node:test';
import type { GameSubmission, TeknofestProjectDraft } from '../types/portal.ts';
import {
  STANDARD_CLASS_CATEGORIES,
  buildClassCategoryFilterOptions,
  formatProjectGradeSectionLabel,
  groupGamesByClassCategory,
  groupProjectsByGradeAndClass,
  normalizeSectionForGrade,
  parseClassCategory,
} from './classCategorization.ts';

test('STANDARD_CLASS_CATEGORIES exposes 14 distinct high school class categories from 9-A to 12-C', () => {
  assert.equal(STANDARD_CLASS_CATEGORIES.length, 14);
  assert.equal(STANDARD_CLASS_CATEGORIES[0].code, '9-A');
  assert.equal(STANDARD_CLASS_CATEGORIES[4].code, '10-A');
  assert.equal(STANDARD_CLASS_CATEGORIES[13].code, '12-C');
});

test('normalizeSectionForGrade strips redundant grade prefix such as 10A or 10-B', () => {
  assert.equal(normalizeSectionForGrade('10. Sınıf', '10a'), 'A');
  assert.equal(normalizeSectionForGrade('10. Sınıf', '10-B'), 'B');
  assert.equal(normalizeSectionForGrade('9. Sınıf', '9 c'), 'C');
  assert.equal(normalizeSectionForGrade('10. Sınıf', 'b'), 'B');
});

test('parseClassCategory parses structured and free-text class strings consistently', () => {
  assert.deepEqual(parseClassCategory('10. Sınıf', '10a'), {
    grade: '10. Sınıf',
    gradeNumber: 10,
    section: 'A',
    classCode: '10-A',
    displayLabel: '10-A Sınıfı',
  });
  assert.deepEqual(parseClassCategory(undefined, '10. Sınıf - B · Yapay Zeka ve Veri'), {
    grade: '10. Sınıf',
    gradeNumber: 10,
    section: 'B',
    classCode: '10-B',
    displayLabel: '10-B Sınıfı',
  });
  assert.deepEqual(parseClassCategory(undefined, '9A'), {
    grade: '9. Sınıf',
    gradeNumber: 9,
    section: 'A',
    classCode: '9-A',
    displayLabel: '9-A Sınıfı',
  });
  assert.equal(formatProjectGradeSectionLabel('10. Sınıf', 'A', 'Bilişim Teknolojileri'), '10-A · Bilişim Teknolojileri');
});

test('groupGamesByClassCategory collects all 10-A students together regardless of branch and separates 9th vs 10th grade', () => {
  const sample: GameSubmission[] = [
    {
      id: '1',
      firstName: 'Ali',
      lastName: 'Yılmaz',
      grade: '10. Sınıf',
      section: '10A',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Oyun A1',
      engine: 'Scratch',
      description: 'desc',
      submissionType: 'url',
      gameUrl: 'https://scratch.mit.edu/projects/1',
      teacherStatus: 'Beklemede',
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: '2',
      firstName: 'Zeynep',
      lastName: 'Kaya',
      grade: '10. Sınıf',
      section: 'a',
      branch: 'Yapay Zeka ve Veri',
      gameTitle: 'Oyun A2',
      engine: 'Python',
      description: 'desc',
      submissionType: 'url',
      gameUrl: 'https://example.com/2',
      teacherStatus: 'İncelendi',
      createdAt: '2026-12-11T10:00:00Z',
    },
    {
      id: '3',
      firstName: 'Mehmet',
      lastName: 'Demir',
      grade: '10. Sınıf',
      section: 'B',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Oyun B1',
      engine: 'HTML5',
      description: 'desc',
      submissionType: 'url',
      gameUrl: 'https://example.com/3',
      teacherStatus: 'Beklemede',
      createdAt: '2026-12-09T10:00:00Z',
    },
    {
      id: '4',
      firstName: 'Ece',
      lastName: 'Arslan',
      grade: '9. Sınıf',
      section: 'A',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Oyun 9A',
      engine: 'Scratch',
      description: 'desc',
      submissionType: 'url',
      gameUrl: 'https://example.com/4',
      teacherStatus: 'Seçildi',
      createdAt: '2026-12-12T10:00:00Z',
    },
  ];

  const grouped = groupGamesByClassCategory(sample);
  assert.equal(grouped.length, 3);
  assert.equal(grouped[0].classCode, '9-A');
  assert.equal(grouped[1].classCode, '10-A');
  assert.equal(grouped[1].submissions.length, 2);
  assert.equal(grouped[1].submissions[0].firstName, 'Zeynep');
  assert.equal(grouped[2].classCode, '10-B');
});

test('groupProjectsByGradeAndClass separates 9. Sınıf and 10. Sınıf and collects 10-A / 10-B into distinct buckets', () => {
  const mkProj = (id: string, gradeSection: string, title: string): TeknofestProjectDraft => ({
    id,
    studentName: `Öğrenci ${id}`,
    gradeSection,
    gradeLevel: 'Lise',
    targetInstitution: 'TEKNOFEST',
    idea: title,
    purpose: 'Amaç',
    targetAudience: 'Okul',
    problem: 'Problem',
    technology: 'Python',
    aiResult: {
      recommendedCategories: [],
      projectTitle: title,
      originality: 'Özgün',
      problemStatement: 'Problem',
      methodology: 'Yöntem',
      techStack: ['Python'],
      timeline: [],
      expectedImpact: 'Etki',
      reportTemplate: [],
    },
    createdAt: '2026-12-10T10:00:00Z',
  });

  const folders = groupProjectsByGradeAndClass([
    mkProj('1', '10. Sınıf - A · Bilişim Teknolojileri', '10A Proje 1'),
    mkProj('2', '10-A · Yapay Zeka', '10A Proje 2'),
    mkProj('3', '10-B · Bilişim', '10B Proje 1'),
    mkProj('4', '9-A · Bilişim', '9A Proje 1'),
  ]);

  assert.equal(folders.length, 2);
  assert.equal(folders[0].grade, '9. Sınıf');
  assert.equal(folders[0].classes[0].classCode, '9-A');
  assert.equal(folders[1].grade, '10. Sınıf');
  assert.equal(folders[1].classes.length, 2);
  assert.equal(folders[1].classes[0].classCode, '10-A');
  assert.equal(folders[1].classes[0].projects.length, 2);
  assert.equal(folders[1].classes[1].classCode, '10-B');
});

test('buildClassCategoryFilterOptions merges 14 standard categories with dynamic counts', () => {
  const options = buildClassCategoryFilterOptions({
    classCodesFromItems: ['10-A', '10-A', '9-A', '8-A'],
  });
  assert.ok(options.length >= 15);
  const opt8A = options.find((o) => o.code === '8-A');
  const opt10A = options.find((o) => o.code === '10-A');
  assert.equal(opt8A?.count, 1);
  assert.equal(opt10A?.count, 2);
});
