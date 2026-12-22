import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  jsonb,
  pgTable,
  real,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(),
  email: text('email').notNull().unique(),
  fullName: text('full_name').notNull(),
  role: text('role').notNull().default('student'), // 'teacher' | 'student'
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  lastLoginAt: timestamp('last_login_at').defaultNow().notNull(),
});

export const classes = pgTable('classes', {
  id: serial('id').primaryKey(),
  grade: text('grade').notNull(), // e.g. '10. Sınıf'
  section: text('section').notNull(), // e.g. 'A'
  branch: text('branch').notNull(), // e.g. 'Bilişim Teknolojileri'
  advisorNote: text('advisor_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const students = pgTable('students', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  classId: integer('class_id').references(() => classes.id, { onDelete: 'set null' }),
  studentNumber: text('student_number'),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  grade: text('grade').notNull(),
  section: text('section').notNull(),
  branch: text('branch').notNull(),
  englishLevel: text('english_level').notNull().default('B1'),
  bio: text('bio'),
  academicPoints: integer('academic_points').notNull().default(0),
  socialPoints: integer('social_points').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const announcements = pgTable('announcements', {
  id: serial('id').primaryKey(),
  authorUserId: integer('author_user_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  content: text('content').notNull(),
  targetGrade: text('target_grade').notNull().default('Tümü'),
  priority: text('priority').notNull().default('Normal'), // 'Normal' | 'Önemli'
  category: text('category').notNull().default('Teknolojik Duyuru'),
  weekLabel: text('week_label'),
  imageUrl: text('image_url'),
  sourceName: text('source_name'),
  sourceUrl: text('source_url'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const tasks = pgTable('tasks', {
  id: serial('id').primaryKey(),
  creatorUserId: integer('creator_user_id').references(() => users.id, { onDelete: 'set null' }),
  title: text('title').notNull(),
  description: text('description').notNull(),
  module: text('module').notNull().default('Genel'),
  points: integer('points').notNull().default(20),
  dueDate: text('due_date').notNull(),
  targetGrade: text('target_grade').notNull().default('Tümü'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentTaskCompletions = pgTable('student_task_completions', {
  id: serial('id').primaryKey(),
  taskId: integer('task_id')
    .references(() => tasks.id, { onDelete: 'cascade' })
    .notNull(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  completedAt: timestamp('completed_at').defaultNow().notNull(),
});

export const badges = pgTable('badges', {
  id: serial('id').primaryKey(),
  code: text('code').notNull().unique(),
  name: text('name').notNull(),
  description: text('description').notNull(),
  category: text('category').notNull(),
  pointsReward: integer('points_reward').notNull().default(50),
});

export const studentBadges = pgTable('student_badges', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  badgeId: integer('badge_id')
    .references(() => badges.id, { onDelete: 'cascade' })
    .notNull(),
  awardedAt: timestamp('awarded_at').defaultNow().notNull(),
});

export const messages = pgTable('messages', {
  id: serial('id').primaryKey(),
  senderUserId: integer('sender_user_id').references(() => users.id, { onDelete: 'set null' }),
  studentId: integer('student_id')
    .references(() => students.id, { onDelete: 'cascade' })
    .notNull(),
  direction: text('direction').notNull().default('teacher_to_student'), // 'teacher_to_student' | 'student_to_teacher'
  subject: text('subject').notNull(),
  body: text('body').notNull(),
  isRead: boolean('is_read').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studentGames = pgTable('student_games', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
  firstName: text('first_name').notNull(),
  lastName: text('last_name').notNull(),
  grade: text('grade').notNull(),
  section: text('section').notNull(),
  branch: text('branch').notNull(),
  gameTitle: text('game_title').notNull(),
  engine: text('engine').notNull(),
  description: text('description').notNull(),
  submissionType: text('submission_type').notNull(), // 'url' | 'file'
  gameUrl: text('game_url'),
  fileName: text('file_name'),
  fileUrl: text('file_url'),
  fileSize: integer('file_size'),
  teacherStatus: text('teacher_status').notNull().default('Beklemede'),
  teacherScore: integer('teacher_score'),
  teacherNote: text('teacher_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const exams = pgTable('exams', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
  studentName: text('student_name').notNull(),
  examName: text('exam_name').notNull(),
  examDate: text('exam_date').notNull(),
  examType: text('exam_type').notNull(), // 'TYT' | 'AYT'
  field: text('field').notNull(),
  totalNet: real('total_net').notNull(),
  maxTotalQuestions: integer('max_total_questions').notNull(),
  accuracyPercent: real('accuracy_percent').notNull(),
  estimatedScore: real('estimated_score').notNull(),
  aiAnalysis: text('ai_analysis'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const examSubjectResults = pgTable('exam_subject_results', {
  id: serial('id').primaryKey(),
  examId: integer('exam_id')
    .references(() => exams.id, { onDelete: 'cascade' })
    .notNull(),
  subjectName: text('subject_name').notNull(),
  maxQuestions: integer('max_questions').notNull(),
  correct: integer('correct').notNull(),
  wrong: integer('wrong').notNull(),
  net: real('net').notNull(),
});

export const projectSubmissions = pgTable('project_submissions', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
  studentName: text('student_name').notNull(),
  gradeSection: text('grade_section').notNull(),
  gradeLevel: text('grade_level').notNull(),
  targetInstitution: text('target_institution').notNull(),
  idea: text('idea').notNull(),
  purpose: text('purpose').notNull(),
  targetAudience: text('target_audience').notNull(),
  problem: text('problem').notNull(),
  technology: text('technology').notNull(),
  aiResultJson: jsonb('ai_result_json').notNull(),
  teacherScore: integer('teacher_score'),
  teacherFeedback: text('teacher_feedback'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const studyPdfs = pgTable('study_pdfs', {
  id: serial('id').primaryKey(),
  title: text('title').notNull(),
  description: text('description'),
  course: text('course').notNull().default('Bilişim Teknolojileri ve Yazılım'),
  unitTag: text('unit_tag'),
  fileName: text('file_name').notNull(),
  fileUrl: text('file_url').notNull(),
  fileSize: integer('file_size').notNull(),
  uploadedByUserId: integer('uploaded_by_user_id').references(() => users.id, { onDelete: 'set null' }),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const teacherSettings = pgTable('teacher_settings', {
  id: serial('id').primaryKey(),
  teacherEmail: text('teacher_email').notNull().unique(),
  passcodeHash: text('passcode_hash').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  fullName: text('full_name').notNull(),
  email: text('email').notNull(),
  classOrOrg: text('class_or_org'),
  topic: text('topic').notNull(),
  appointmentDate: text('appointment_date').notNull(),
  appointmentSlot: text('appointment_slot').notNull(),
  message: text('message').notNull(),
  status: text('status').notNull().default('Bekliyor'),
  teacherNote: text('teacher_note'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const siteSettings = pgTable('site_settings', {
  id: serial('id').primaryKey(),
  settingKey: text('setting_key').notNull().unique(),
  seoTitle: text('seo_title').notNull(),
  seoDescription: text('seo_description').notNull(),
  seoKeywords: text('seo_keywords').notNull(),
  heroTitle: text('hero_title').notNull(),
  heroSubtitle: text('hero_subtitle').notNull(),
  brandSlogan: text('brand_slogan').notNull(),
  welcomeTitle: text('welcome_title').notNull(),
  welcomeBody: text('welcome_body').notNull(),
  wordpressUrl: text('wordpress_url'),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const socialProjects = pgTable('social_projects', {
  id: serial('id').primaryKey(),
  studentId: integer('student_id').references(() => students.id, { onDelete: 'cascade' }),
  studentName: text('student_name').notNull(),
  gradeSection: text('grade_section').notNull(),
  title: text('title').notNull(),
  category: text('category').notNull(),
  targetGroup: text('target_group').notNull(),
  summary: text('summary').notNull(),
  stepsJson: jsonb('steps_json').notNull(),
  expectedImpact: text('expected_impact').notNull().default(''),
  status: text('status').notNull().default('Taslak'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id, { onDelete: 'set null' }),
  actorEmail: text('actor_email').notNull(),
  actorRole: text('actor_role').notNull(),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  details: text('details'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ one }) => ({
  studentProfile: one(students, {
    fields: [users.id],
    references: [students.userId],
  }),
}));

export const classesRelations = relations(classes, ({ many }) => ({
  students: many(students),
}));

export const studentsRelations = relations(students, ({ one, many }) => ({
  user: one(users, {
    fields: [students.userId],
    references: [users.id],
  }),
  classroom: one(classes, {
    fields: [students.classId],
    references: [classes.id],
  }),
  taskCompletions: many(studentTaskCompletions),
  badges: many(studentBadges),
  messages: many(messages),
  games: many(studentGames),
  exams: many(exams),
  projects: many(projectSubmissions),
  socialProjects: many(socialProjects),
}));

export const examsRelations = relations(exams, ({ many }) => ({
  subjects: many(examSubjectResults),
}));

export const examSubjectResultsRelations = relations(examSubjectResults, ({ one }) => ({
  exam: one(exams, {
    fields: [examSubjectResults.examId],
    references: [exams.id],
  }),
}));
