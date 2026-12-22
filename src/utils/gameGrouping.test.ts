import test from 'node:test';
import assert from 'node:assert/strict';
import {
  groupGamesByClassAndBranch,
  normalizeSection,
  normalizeSubmissionUrl,
  validateGameSubmission,
} from './gameGrouping';
import type { GameSubmission } from '../types/portal';

test('normalizeSection trims and uppercases with Turkish locale', () => {
  assert.equal(normalizeSection(' b '), 'B');
  assert.equal(normalizeSection('i'), 'İ');
});

test('normalizeSubmissionUrl prepends https:// for domains without protocol', () => {
  assert.equal(
    normalizeSubmissionUrl('scratch.mit.edu/projects/12345'),
    'https://scratch.mit.edu/projects/12345',
  );
  assert.equal(normalizeSubmissionUrl('https://itch.io/game'), 'https://itch.io/game');
  assert.equal(normalizeSubmissionUrl('javascript:alert(1)'), 'javascript:alert(1)');
});

test('validateGameSubmission catches missing required fields and invalid URLs while accepting protocol-less domains', () => {
  const errors = validateGameSubmission({
    firstName: '',
    lastName: 'Kaya',
    grade: '10. Sınıf',
    section: '',
    branch: 'Bilişim Teknolojileri',
    gameTitle: '',
    engine: 'Scratch',
    description: 'Platform oyunu',
    submissionType: 'url',
    gameUrl: 'not-a-url',
  });

  assert.ok(errors.firstName);
  assert.ok(errors.section);
  assert.ok(errors.gameTitle);
  assert.ok(errors.gameUrl);
  assert.equal(errors.lastName, undefined);

  const validNoProto = validateGameSubmission({
    firstName: 'Ali',
    lastName: 'Kaya',
    grade: '10. Sınıf',
    section: 'A',
    branch: 'Bilişim Teknolojileri',
    gameTitle: 'Uzay Oyunu',
    engine: 'Scratch (.sb3)',
    description: 'Scratch projesi',
    submissionType: 'url',
    gameUrl: 'scratch.mit.edu/projects/123456',
  });
  assert.deepEqual(validNoProto, {});
});

test('groupGamesByClassAndBranch groups same sınıf, şube, and branş into separate sorted lists', () => {
  const sample: GameSubmission[] = [
    {
      id: '1',
      firstName: 'Elif',
      lastName: 'Demir',
      grade: '10. Sınıf',
      section: 'b',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Atık Avcısı',
      engine: 'Scratch',
      description: 'Geri dönüşüm oyunu',
      submissionType: 'url',
      gameUrl: 'https://scratch.mit.edu/projects/1',
      teacherStatus: 'Beklemede',
      createdAt: '2026-12-10T10:00:00Z',
    },
    {
      id: '2',
      firstName: 'Mert',
      lastName: 'Yılmaz',
      grade: '10. Sınıf',
      section: 'B',
      branch: 'Bilişim Teknolojileri',
      gameTitle: 'Labirent Bot',
      engine: 'Python',
      description: 'Algoritma oyunu',
      submissionType: 'url',
      gameUrl: 'https://itch.io/labirent',
      teacherStatus: 'İncelendi',
      createdAt: '2026-12-11T10:00:00Z',
    },
    {
      id: '3',
      firstName: 'Zeynep',
      lastName: 'Ak',
      grade: '9. Sınıf',
      section: 'A',
      branch: 'Yabancı Dil (İngilizce)',
      gameTitle: 'Word Quest',
      engine: 'Web HTML5',
      description: 'İngilizce kelime oyunu',
      submissionType: 'url',
      gameUrl: 'https://example.com/wordquest',
      teacherStatus: 'Seçildi',
      createdAt: '2026-12-09T10:00:00Z',
    },
  ];

  const groups = groupGamesByClassAndBranch(sample);
  assert.equal(groups.length, 2);
  assert.equal(groups[0].label, '9. Sınıf - A Şubesi · Yabancı Dil (İngilizce)');
  assert.equal(groups[0].submissions.length, 1);
  assert.equal(groups[1].label, '10. Sınıf - B Şubesi · Bilişim Teknolojileri');
  assert.equal(groups[1].submissions.length, 2);
  assert.equal(groups[1].submissions[0].firstName, 'Mert');
});
