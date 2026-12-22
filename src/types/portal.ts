export type WorkspaceTab =
  | 'dashboard'
  | 'admin'
  | 'profile'
  | 'games'
  | 'exam-prep'
  | 'projects'
  | 'tyt-ayt'
  | 'portal-projeler'
  | 'dergilerimiz'
  | 'kaynaklarimiz';

export type UserRole = 'teacher' | 'student';

export type TeacherReviewStatus =
  | 'Beklemede'
  | 'İncelendi'
  | 'Seçildi'
  | 'Geliştirilmeli';

export interface AuthUserProfile {
  id: number;
  uid: string;
  email: string;
  fullName: string;
  role: UserRole;
  avatarUrl?: string | null;
  lastLoginAt: string;
}

export interface ClassRoom {
  id: number;
  grade: string;
  section: string;
  branch: string;
  advisorNote?: string | null;
  studentCount?: number;
  createdAt: string;
}

export interface StudentRecord {
  id: number;
  userId: number;
  email: string;
  classId?: number | null;
  studentNumber?: string | null;
  firstName: string;
  lastName: string;
  grade: string;
  section: string;
  branch: string;
  englishLevel: string;
  bio?: string | null;
  academicPoints: number;
  socialPoints: number;
  gameCount?: number;
  examCount?: number;
  projectCount?: number;
  badgeCount?: number;
  totalScore?: number;
  createdAt: string;
}

export interface AnnouncementItem {
  id: number;
  title: string;
  content: string;
  targetGrade: string;
  priority: 'Normal' | 'Önemli';
  category?: string;
  weekLabel?: string | null;
  imageUrl?: string | null;
  sourceName?: string | null;
  sourceUrl?: string | null;
  authorName?: string;
  createdAt: string;
}

export interface TaskItem {
  id: number;
  title: string;
  description: string;
  module: string;
  points: number;
  dueDate: string;
  targetGrade: string;
  completed?: boolean;
  completedAt?: string | null;
  createdAt: string;
}

export interface BadgeItem {
  id: number;
  code: string;
  name: string;
  description: string;
  category: string;
  pointsReward: number;
  awardedAt?: string | null;
}

export interface MessageItem {
  id: number;
  studentId: number;
  studentName?: string;
  senderName?: string;
  direction?: 'teacher_to_student' | 'student_to_teacher';
  subject: string;
  body: string;
  isRead: boolean;
  createdAt: string;
}

export interface AuditLogItem {
  id: number;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: string | null;
  createdAt: string;
}

export interface GameSubmission {
  id: string;
  studentId?: number | null;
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
  fileName?: string;
  fileUrl?: string;
  fileSize?: number;
  teacherStatus: TeacherReviewStatus;
  teacherScore?: number | null;
  teacherNote?: string;
  createdAt: string;
}

export interface TeknofestCategoryRecommendation {
  competition: string;
  category: string;
  level: string;
  matchReason: string;
}

export interface TeknofestTimelinePhase {
  phase: string;
  duration: string;
  deliverable: string;
}

export interface TeknofestReportSection {
  sectionTitle: string;
  guidance: string;
  draftContent: string;
}

export interface GroundingSource {
  title: string;
  uri: string;
}

export interface TeknofestAiOutput {
  recommendedCategories: TeknofestCategoryRecommendation[];
  projectTitle: string;
  originality: string;
  problemStatement: string;
  methodology: string;
  techStack: string[];
  timeline: TeknofestTimelinePhase[];
  expectedImpact: string;
  reportTemplate: TeknofestReportSection[];
  sources?: GroundingSource[];
}

export interface TeknofestProjectDraft {
  id: string;
  studentId?: number | null;
  studentName: string;
  gradeSection: string;
  gradeLevel: string;
  targetInstitution: string;
  idea: string;
  purpose: string;
  targetAudience: string;
  problem: string;
  technology: string;
  aiResult: TeknofestAiOutput;
  teacherScore?: number | null;
  teacherFeedback?: string | null;
  createdAt: string;
}

export interface StudyPdfItem {
  id: number;
  title: string;
  description?: string | null;
  course: string;
  unitTag?: string | null;
  fileName: string;
  fileUrl: string;
  fileSize: number;
  createdAt: string;
}

export interface ExamSubjectScore {
  name: string;
  maxQuestions: number;
  correct: number;
  wrong: number;
  net: number;
}

export type ExamType = 'TYT' | 'AYT';
export type ExamField = 'Sayısal' | 'Eşit Ağırlık' | 'Sözel' | 'Yabancı Dil';

export interface ExamResult {
  id: string;
  studentId?: number | null;
  studentName: string;
  examName: string;
  examDate: string;
  examType: ExamType;
  field: ExamField;
  subjects: ExamSubjectScore[];
  totalNet: number;
  maxTotalQuestions: number;
  accuracyPercent: number;
  estimatedScore: number;
  aiAnalysis?: string;
  createdAt: string;
}

export interface SocialProject {
  id: string;
  studentId?: number | null;
  studentName: string;
  gradeSection: string;
  title: string;
  category: string;
  targetGroup: string;
  summary: string;
  steps: string[];
  expectedImpact: string;
  status: 'Taslak' | 'Uygulamada' | 'Tamamlandı';
  createdAt: string;
}

export interface QuizQuestion {
  question: string;
  options: string[];
  correctIndex: number;
  explanation: string;
}

export interface StudyOutput {
  topicTitle: string;
  summaryPoints: string[];
  keyTerms: { term: string; definition: string }[];
  questions: QuizQuestion[];
}

export interface VocabCard {
  id: string;
  word: string;
  pronunciation: string;
  partOfSpeech: string;
  turkish: string;
  category: 'Technology & AI' | 'Recycling & Eco' | 'School & Coding' | 'YDT Academic';
  exampleEn: string;
  exampleTr: string;
}

export interface DialogueLine {
  speaker: string;
  role: string;
  en: string;
  tr: string;
}

export interface DialogueScenario {
  id: string;
  title: string;
  theme: string;
  level: string;
  lines: DialogueLine[];
}

export interface LeaderboardEntry {
  studentId: number;
  fullName: string;
  gradeSection: string;
  branch: string;
  academicPoints: number;
  socialPoints: number;
  totalScore: number;
  badgeCount: number;
  gameCount: number;
}

export type PublicPageId =
  | 'ana-sayfa'
  | 'duyurular'
  | 'projeler'
  | 'dergilerimiz'
  | 'kaynaklarimiz'
  | 'uygulamalar'
  | 'iletisim';

export type AppointmentStatus = 'Bekliyor' | 'Onaylandı' | 'Tamamlandı' | 'İptal';

export interface AppointmentItem {
  id: number;
  fullName: string;
  email: string;
  classOrOrg?: string | null;
  topic: string;
  appointmentDate: string;
  appointmentSlot: string;
  message: string;
  status: AppointmentStatus;
  teacherNote?: string | null;
  createdAt: string;
}

export interface SiteCmsSettings {
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string;
  heroTitle: string;
  heroSubtitle: string;
  brandSlogan: string;
  welcomeTitle: string;
  welcomeBody: string;
  wordpressUrl?: string | null;
  updatedAt?: string;
}

export interface DashboardPayload {
  announcements: AnnouncementItem[];
  tasks: TaskItem[];
  badges: BadgeItem[];
  messages: MessageItem[];
  games: GameSubmission[];
  projects: TeknofestProjectDraft[];
  exams: ExamResult[];
  studyPdfs: StudyPdfItem[];
  leaderboard: LeaderboardEntry[];
  recentLogs: AuditLogItem[];
}

