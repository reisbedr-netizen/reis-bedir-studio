import assert from 'node:assert/strict';
import test from 'node:test';
import type { GameSubmission, StudentRecord } from '../types/portal.ts';
import {
  buildTeacherGameHierarchy,
  computeStudentLeaderboard,
  formatStudentCsvReport,
  isHtmlPreviewableFile,
  isSafePreviewUrl,
  isTeacherEmail,
} from './adminHelpers.ts';

test('isTeacherEmail recognizes reisbedr@gmail.com case-insensitively', () => {
  assert.equal(isTeacherEmail('reisbedr@gmail.com'), true);
  assert.equal(isTeacherEmail(' ReisBedr@Gmail.com '), true);
  assert.equal(isTeacherEmail('ogrenci@okul.edu.tr'), false);
  assert.equal(isTeacherEmail(null), false);
});

test('buildTeacherGameHierarchy builds Grade -> Section -> Student -> Games tree', () => {
  const sampleGames: GameSubmission[] = [
    {
      id: '1',
      firstName: 'Elif',
      lastName: 'Kaya',
      grade: '10. Sınıf',
      section: 'a',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Oyun 1',
      engine: 'Scratch',
      description: 'desc',
      submissionType: 'url',
      gameUrl: 'https://scratch.mit.edu/projects/1',
      teacherStatus: 'Beklemede',
      createdAt: '2026-12-10T10:00:00.000Z',
    },
    {
      id: '2',
      firstName: 'Elif',
      lastName: 'Kaya',
      grade: '10. Sınıf',
      section: 'A',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Oyun 2',
      engine: 'HTML5',
      description: 'desc2',
      submissionType: 'file',
      fileName: 'index.html',
      teacherStatus: 'Seçildi',
      createdAt: '2026-12-11T10:00:00.000Z',
    },
    {
      id: '3',
      firstName: 'Can',
      lastName: 'Arslan',
      grade: '9. Sınıf',
      section: 'B',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Oyun 3',
      engine: 'Python',
      description: 'desc3',
      submissionType: 'url',
      gameUrl: 'https://example.com/game',
      teacherStatus: 'İncelendi',
      createdAt: '2026-12-09T10:00:00.000Z',
    },
  ];

  const tree = buildTeacherGameHierarchy(sampleGames);
  assert.equal(tree.length, 2);
  assert.equal(tree[0].grade, '9. Sınıf');
  assert.equal(tree[1].grade, '10. Sınıf');
  assert.equal(tree[1].sections[0].section, 'A');
  assert.equal(tree[1].sections[0].students[0].studentName, 'Elif Kaya');
  assert.equal(tree[1].sections[0].students[0].games.length, 2);
  assert.equal(tree[1].sections[0].students[0].games[0].gameTitle, 'Oyun 2');
});

test('computeStudentLeaderboard ranks students by total computed score', () => {
  const students: StudentRecord[] = [
    {
      id: 1,
      userId: 10,
      email: 'a@test.com',
      firstName: 'Ali',
      lastName: 'Can',
      grade: '10. Sınıf',
      section: 'A',
      branch: 'Bilişim Teknolojileri',
      englishLevel: 'B1',
      academicPoints: 100,
      socialPoints: 40,
      gameCount: 1,
      badgeCount: 1,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
    {
      id: 2,
      userId: 11,
      email: 'b@test.com',
      firstName: 'Zeynep',
      lastName: 'Demir',
      grade: '10. Sınıf',
      section: 'B',
      branch: 'Yapay Zeka ve Veri',
      englishLevel: 'B2',
      academicPoints: 180,
      socialPoints: 90,
      gameCount: 2,
      badgeCount: 2,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ];

  const board = computeStudentLeaderboard(students);
  assert.equal(board[0].fullName, 'Zeynep Demir');
  assert.equal(board[0].totalScore, 180 + 90 + 60 + 50);
  assert.equal(board[1].totalScore, 100 + 40 + 30 + 25);
});

test('formatStudentCsvReport escapes spreadsheet formulas and keeps Turkish UTF-8 BOM', () => {
  const csv = formatStudentCsvReport([
    {
      id: 1,
      userId: 1,
      email: 'test@example.com',
      studentNumber: '1042',
      firstName: '=CMD()',
      lastName: 'Şahin',
      grade: '10. Sınıf',
      section: 'A',
      branch: 'Bilişim Teknolojileri',
      englishLevel: 'B1',
      academicPoints: 120,
      socialPoints: 60,
      createdAt: '2026-12-01T00:00:00.000Z',
    },
  ]);

  assert.ok(csv.startsWith('\uFEFF'));
  assert.ok(csv.includes('"\'=CMD()"'));
  assert.ok(csv.includes('"Şahin"'));
});

test('isSafePreviewUrl and isHtmlPreviewableFile enforce safe protocols and extensions', () => {
  assert.equal(isSafePreviewUrl('https://scratch.mit.edu/projects/123'), true);
  assert.equal(isSafePreviewUrl('javascript:alert(1)'), false);
  assert.equal(isSafePreviewUrl('data:text/html,<script>alert(1)</script>'), false);
  assert.equal(isHtmlPreviewableFile('oyun.HTML'), true);
  assert.equal(isHtmlPreviewableFile('oyun.sb3'), false);
});
