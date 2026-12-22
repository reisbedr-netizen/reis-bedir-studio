import test from 'node:test';
import assert from 'node:assert/strict';
import {
  doesOrphanExamMatchStudent,
  doesOrphanGameMatchStudent,
  doesOrphanProjectMatchStudent,
} from './studentCleanup.ts';

const sampleStudent = {
  id: 14,
  firstName: 'İpek',
  lastName: 'Şahin',
  grade: '10. Sınıf',
  section: 'A',
};

test('matches owned games by studentId and legacy orphan games by exact identity', () => {
  assert.equal(
    doesOrphanGameMatchStudent(
      {
        studentId: 14,
        firstName: 'Farklı',
        lastName: 'İsim',
        grade: '9. Sınıf',
        section: 'B',
      },
      sampleStudent,
    ),
    true,
  );

  assert.equal(
    doesOrphanGameMatchStudent(
      {
        studentId: null,
        firstName: ' ipek ',
        lastName: 'şahin',
        grade: '10. Sınıf',
        section: 'a',
      },
      sampleStudent,
    ),
    true,
  );

  // Never deletes another active student's submission
  assert.equal(
    doesOrphanGameMatchStudent(
      {
        studentId: 99,
        firstName: 'İpek',
        lastName: 'Şahin',
        grade: '10. Sınıf',
        section: 'A',
      },
      sampleStudent,
    ),
    false,
  );
});

test('matches orphan exams and projects safely', () => {
  assert.equal(
    doesOrphanExamMatchStudent(
      {
        studentId: null,
        studentName: 'İpek Şahin (10. Sınıf-A)',
      },
      sampleStudent,
    ),
    true,
  );

  assert.equal(
    doesOrphanExamMatchStudent(
      {
        studentId: null,
        studentName: 'Başka Öğrenci (10. Sınıf-A)',
      },
      sampleStudent,
    ),
    false,
  );

  assert.equal(
    doesOrphanProjectMatchStudent(
      {
        studentId: null,
        studentName: 'İpek Şahin',
        gradeSection: '10. Sınıf - A',
      },
      sampleStudent,
    ),
    true,
  );
});
