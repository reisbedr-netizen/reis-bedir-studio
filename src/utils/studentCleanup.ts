export interface StudentIdentityRef {
  id: number;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
}

export function normalizeTurkishText(value: string | null | undefined): string {
  return (value ?? '').trim().replace(/\s+/g, ' ').toLocaleLowerCase('tr-TR');
}

export function buildStudentFullName(firstName: string, lastName: string): string {
  return `${firstName.trim()} ${lastName.trim()}`.replace(/\s+/g, ' ').trim();
}

export function doesOrphanGameMatchStudent(
  game: {
    studentId: number | null;
    firstName: string;
    lastName: string;
    grade: string;
    section: string;
  },
  student: StudentIdentityRef,
): boolean {
  if (game.studentId === student.id) return true;
  if (game.studentId !== null) return false;
  return (
    normalizeTurkishText(game.firstName) === normalizeTurkishText(student.firstName) &&
    normalizeTurkishText(game.lastName) === normalizeTurkishText(student.lastName) &&
    normalizeTurkishText(game.grade) === normalizeTurkishText(student.grade) &&
    normalizeTurkishText(game.section) === normalizeTurkishText(student.section)
  );
}

export function doesOrphanExamMatchStudent(
  exam: {
    studentId: number | null;
    studentName: string;
  },
  student: StudentIdentityRef,
): boolean {
  if (exam.studentId === student.id) return true;
  if (exam.studentId !== null) return false;
  const targetFull = normalizeTurkishText(buildStudentFullName(student.firstName, student.lastName));
  const examNameNorm = normalizeTurkishText(exam.studentName);
  const expectedWithGrade = normalizeTurkishText(
    `${buildStudentFullName(student.firstName, student.lastName)} (${student.grade}-${student.section})`,
  );
  return examNameNorm === targetFull || examNameNorm === expectedWithGrade;
}

export function doesOrphanProjectMatchStudent(
  project: {
    studentId: number | null;
    studentName: string;
    gradeSection: string;
  },
  student: StudentIdentityRef,
): boolean {
  if (project.studentId === student.id) return true;
  if (project.studentId !== null) return false;
  const targetFull = normalizeTurkishText(buildStudentFullName(student.firstName, student.lastName));
  return normalizeTurkishText(project.studentName) === targetFull;
}
