import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  Clock,
  Download,
  Edit3,
  ExternalLink,
  Eye,
  FileText,
  FolderTree,
  Gamepad2,
  ImagePlus,
  KeyRound,
  LineChart,
  Loader2,
  Lock,
  Mail,
  Plus,
  Printer,
  RefreshCw,
  Reply,
  Search,
  Send,
  ShieldCheck,
  Trash2,
  Trophy,
  Unlock,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  AnnouncementItem,
  AppointmentItem,
  AuditLogItem,
  BadgeItem,
  ClassRoom,
  ExamResult,
  GameSubmission,
  LeaderboardEntry,
  MessageItem,
  SiteCmsSettings,
  StudentRecord,
  StudyPdfItem,
  TaskItem,
  TeacherReviewStatus,
  TeknofestProjectDraft,
} from '../types/portal.ts';
import { buildTeacherGameHierarchy } from '../utils/adminHelpers.ts';
import {
  buildClassCategoryFilterOptions,
  getStudentClassCode,
  groupProjectsByGradeAndClass,
  normalizeSectionForGrade,
  parseClassCategory,
  SECTION_LETTER_OPTIONS,
} from '../utils/classCategorization.ts';
import { DEFAULT_SITE_CMS_SETTINGS } from '../utils/appointmentAndSeo.ts';
import { TEKNOLOJIK_OGRETMENLER_BASE_URL } from '../utils/sourceFeeds.ts';
import { SandboxedGamePreviewModal } from './SandboxedGamePreviewModal.tsx';
import { TeacherCmsAppointmentsTab } from './TeacherCmsAppointmentsTab.tsx';

interface TeacherAdminPanelProps {
  teacherUnlockToken: string | null;
  onTeacherUnlocked: (token: string) => void;
  onTeacherLocked: () => void;
  onGamesChanged: () => Promise<void>;
  onDashboardChanged: () => Promise<void>;
}

const GRADES = [
  '5. Sınıf',
  '6. Sınıf',
  '7. Sınıf',
  '8. Sınıf',
  '9. Sınıf',
  '10. Sınıf',
  '11. Sınıf',
  '12. Sınıf',
];

const BRANCHES = [
  'Bilişim Teknolojileri',
  'Yapay Zeka ve Veri',
  'Sayısal',
  'Eşit Ağırlık',
  'Sözel',
  'Ortaokul Genel',
];

const REVIEW_STATUSES: TeacherReviewStatus[] = [
  'Beklemede',
  'İncelendi',
  'Seçildi',
  'Geliştirilmeli',
];

const ANNOUNCEMENT_CATEGORIES = [
  'Teknolojik Duyuru',
  'Oyun & Yazılım',
  'Yarışma & Sınav',
];

function getDefaultWeekLabel(): string {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 1);
  const diffDays = Math.floor((now.getTime() - start.getTime()) / 86400000);
  const weekNum = Math.max(1, Math.ceil((diffDays + start.getDay() + 1) / 7));
  return `${now.getFullYear()} · ${weekNum}. Hafta`;
}

export const TeacherAdminPanel: React.FC<TeacherAdminPanelProps> = ({
  teacherUnlockToken,
  onTeacherUnlocked,
  onTeacherLocked,
  onGamesChanged,
  onDashboardChanged,
}) => {
  // Passcode Lock State
  const [lockStatusLoading, setLockStatusLoading] = useState(true);
  const [hasPasscode, setHasPasscode] = useState(false);
  const [usesEnvDefault, setUsesEnvDefault] = useState(false);
  const [setupPasscode, setSetupPasscode] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [unlockPasscode, setUnlockPasscode] = useState('');
  const [lockError, setLockError] = useState<string | null>(null);
  const [lockBusy, setLockBusy] = useState(false);

  // Change Passcode Drawer
  const [showPasscodeDrawer, setShowPasscodeDrawer] = useState(false);
  const [currentPasscode, setCurrentPasscode] = useState('');
  const [newPasscode, setNewPasscode] = useState('');
  const [confirmNewPasscode, setConfirmNewPasscode] = useState('');
  const [passcodeChangeError, setPasscodeChangeError] = useState<string | null>(null);

  const [subTab, setSubTab] = useState<
    | 'games-tree'
    | 'projects-exams'
    | 'announcements-tasks'
    | 'students'
    | 'cms-appointments'
    | 'leaderboard'
    | 'audit'
  >('games-tree');

  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);

  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [tasks, setTasks] = useState<TaskItem[]>([]);
  const [badges, setBadges] = useState<BadgeItem[]>([]);
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>([]);
  const [games, setGames] = useState<GameSubmission[]>([]);
  const [projects, setProjects] = useState<TeknofestProjectDraft[]>([]);
  const [exams, setExams] = useState<ExamResult[]>([]);
  const [studyPdfs, setStudyPdfs] = useState<StudyPdfItem[]>([]);
  const [appointments, setAppointments] = useState<AppointmentItem[]>([]);
  const [siteCms, setSiteCms] = useState<SiteCmsSettings>(DEFAULT_SITE_CMS_SETTINGS);
  const [leaderboard, setLeaderboard] = useState<LeaderboardEntry[]>([]);

  // Student Filters & Add Form
  const [stuSearch, setStuSearch] = useState('');
  const [stuGradeFilter, setStuGradeFilter] = useState('Tümü');
  const [stuClassFilter, setStuClassFilter] = useState('Tümü');
  const [gameGradeFilter, setGameGradeFilter] = useState('Tümü');
  const [gameClassFilter, setGameClassFilter] = useState('Tümü');
  const [projGradeFilter, setProjGradeFilter] = useState('Tümü');
  const [projClassFilter, setProjClassFilter] = useState('Tümü');
  const [newStuEmail, setNewStuEmail] = useState('');
  const [newStuFirst, setNewStuFirst] = useState('');
  const [newStuLast, setNewStuLast] = useState('');
  const [newStuGrade, setNewStuGrade] = useState('10. Sınıf');
  const [newStuSection, setNewStuSection] = useState('A');
  const [newStuBranch, setNewStuBranch] = useState('Bilişim Teknolojileri');
  const [newStuNumber, setNewStuNumber] = useState('');

  // Edit & Detail Student Modal
  const [editingStudent, setEditingStudent] = useState<StudentRecord | null>(null);
  const [detailStudent, setDetailStudent] = useState<StudentRecord | null>(null);

  // Add Class Form
  const [clsGrade, setClsGrade] = useState('10. Sınıf');
  const [clsSection, setClsSection] = useState('C');
  const [clsBranch, setClsBranch] = useState('Bilişim Teknolojileri');
  const [clsNote, setClsNote] = useState('');

  // Send Message & Award Badge
  const [msgStudentId, setMsgStudentId] = useState<number>(0);
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [badgeStudentId, setBadgeStudentId] = useState<number>(0);
  const [badgeId, setBadgeId] = useState<number>(0);
  const msgFormRef = useRef<HTMLFormElement | null>(null);

  // Announcements, Study PDFs & Tasks Forms
  const [annTitle, setAnnTitle] = useState('');
  const [annContent, setAnnContent] = useState('');
  const [annTarget, setAnnTarget] = useState('Tümü');
  const [annPriority, setAnnPriority] = useState<'Normal' | 'Önemli'>('Normal');
  const [annCategory, setAnnCategory] = useState('Teknolojik Duyuru');
  const [annWeekLabel, setAnnWeekLabel] = useState(getDefaultWeekLabel());
  const [annPhoto, setAnnPhoto] = useState<File | null>(null);
  const annPhotoRef = useRef<HTMLInputElement | null>(null);

  const [pdfTitle, setPdfTitle] = useState('');
  const [pdfCourse, setPdfCourse] = useState('Bilişim Teknolojileri ve Yazılım');
  const [pdfUnitTag, setPdfUnitTag] = useState('');
  const [pdfDesc, setPdfDesc] = useState('');
  const [studyPdfFile, setStudyPdfFile] = useState<File | null>(null);
  const studyPdfInputRef = useRef<HTMLInputElement | null>(null);

  const [taskTitle, setTaskTitle] = useState('');
  const [taskDesc, setTaskDesc] = useState('');
  const [taskModule, setTaskModule] = useState('Bilişim');
  const [taskPoints, setTaskPoints] = useState(25);
  const [taskDue, setTaskDue] = useState(new Date().toISOString().slice(0, 10));

  // Game Review Tree & Project Feedback State
  const [previewGame, setPreviewGame] = useState<GameSubmission | null>(null);
  const [gameNoteDrafts, setGameNoteDrafts] = useState<Record<string, string>>({});
  const [gameScoreDrafts, setGameScoreDrafts] = useState<Record<string, string>>({});
  const [savingGameId, setSavingGameId] = useState<string | null>(null);
  const [projectFeedbackDrafts, setProjectFeedbackDrafts] = useState<Record<string, string>>({});
  const [projectScoreDrafts, setProjectScoreDrafts] = useState<Record<string, string>>({});
  const [savingProjectId, setSavingProjectId] = useState<string | null>(null);

  const adminFetch = useCallback(
    async (input: string, init: RequestInit = {}) => {
      const headers = new Headers(init.headers);
      if (teacherUnlockToken) {
        headers.set('X-Teacher-Unlock', teacherUnlockToken);
      }
      const res = await authFetch(input, { ...init, headers });
      if (res.status === 403) {
        const cloned = await res.clone().json().catch(() => ({}));
        if (cloned?.code === 'TEACHER_LOCK_REQUIRED') {
          onTeacherLocked();
        }
      }
      return res;
    },
    [teacherUnlockToken, onTeacherLocked],
  );

  const checkLockStatus = useCallback(async () => {
    setLockStatusLoading(true);
    setLockError(null);
    try {
      const res = await authFetch('/api/admin/lock/status');
      const data = await res.json();
      if (!res.ok) {
        setLockError(data.error || 'Kilit durumu sorgulanamadı.');
        return;
      }
      setHasPasscode(Boolean(data.hasPasscode));
      setUsesEnvDefault(Boolean(data.usesEnvDefault));
    } catch {
      setLockError('Sunucuya bağlanılamadı.');
    } finally {
      setLockStatusLoading(false);
    }
  }, []);

  const loadAdminOverview = useCallback(async () => {
    if (!teacherUnlockToken) return;
    setErrorMsg(null);
    setLoading(true);
    try {
      const res = await adminFetch('/api/admin/overview');
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Yönetici verileri yüklenemedi.');
        return;
      }
      const stuList: StudentRecord[] = Array.isArray(data.students) ? data.students : [];
      const bdgList: BadgeItem[] = Array.isArray(data.badges) ? data.badges : [];
      setStudents(stuList);
      setClasses(Array.isArray(data.classes) ? data.classes : []);
      setAnnouncements(Array.isArray(data.announcements) ? data.announcements : []);
      setTasks(Array.isArray(data.tasks) ? data.tasks : []);
      setBadges(bdgList);
      setMessages(Array.isArray(data.messages) ? data.messages : []);
      setAuditLogs(Array.isArray(data.auditLogs) ? data.auditLogs : []);
      setGames(Array.isArray(data.games) ? data.games : []);
      setProjects(Array.isArray(data.projects) ? data.projects : []);
      setExams(Array.isArray(data.exams) ? data.exams : []);
      setStudyPdfs(Array.isArray(data.studyPdfs) ? data.studyPdfs : []);
      setAppointments(Array.isArray(data.appointments) ? data.appointments : []);
      if (data.siteCms) {
        setSiteCms(data.siteCms as SiteCmsSettings);
      }
      setLeaderboard(Array.isArray(data.leaderboard) ? data.leaderboard : []);

      setMsgStudentId((prev) =>
        stuList.some((s) => s.id === prev) ? prev : (stuList[0]?.id ?? 0),
      );
      setBadgeStudentId((prev) =>
        stuList.some((s) => s.id === prev) ? prev : (stuList[0]?.id ?? 0),
      );
      setBadgeId((prev) =>
        bdgList.some((b) => b.id === prev) ? prev : (bdgList[0]?.id ?? 0),
      );
    } catch {
      setErrorMsg('Sunucuya bağlanılamadı.');
    } finally {
      setLoading(false);
    }
  }, [teacherUnlockToken, adminFetch]);

  useEffect(() => {
    if (!teacherUnlockToken) {
      checkLockStatus();
    } else {
      setLockStatusLoading(false);
      loadAdminOverview();
    }
  }, [teacherUnlockToken, checkLockStatus, loadAdminOverview]);

  const handleSetupPasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    if (setupPasscode.trim().length < 6) {
      setLockError('Öğretmen paneli şifresi en az 6 karakter olmalıdır.');
      return;
    }
    if (setupPasscode !== setupConfirm) {
      setLockError('Girilen şifreler birbiriyle eşleşmiyor.');
      return;
    }
    setLockBusy(true);
    try {
      const res = await authFetch('/api/admin/lock/setup', {
        method: 'POST',
        body: JSON.stringify({ passcode: setupPasscode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLockError(data.error || 'Şifre belirlenemedi.');
        return;
      }
      setSetupPasscode('');
      setSetupConfirm('');
      onTeacherUnlocked(data.unlockToken);
    } catch {
      setLockError('Sunucuya bağlanılamadı.');
    } finally {
      setLockBusy(false);
    }
  };

  const handleUnlockPanel = async (e: React.FormEvent) => {
    e.preventDefault();
    setLockError(null);
    if (!unlockPasscode.trim()) {
      setLockError('Lütfen öğretmen paneli şifresini girin.');
      return;
    }
    setLockBusy(true);
    try {
      const res = await authFetch('/api/admin/lock/unlock', {
        method: 'POST',
        body: JSON.stringify({ passcode: unlockPasscode }),
      });
      const data = await res.json();
      if (!res.ok) {
        setLockError(data.error || 'Şifre doğrulanamadı.');
        return;
      }
      setUnlockPasscode('');
      onTeacherUnlocked(data.unlockToken);
    } catch {
      setLockError('Sunucuya bağlanılamadı.');
    } finally {
      setLockBusy(false);
    }
  };

  const handleChangePasscode = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasscodeChangeError(null);
    if (newPasscode.trim().length < 6) {
      setPasscodeChangeError('Yeni şifre en az 6 karakter olmalıdır.');
      return;
    }
    if (newPasscode !== confirmNewPasscode) {
      setPasscodeChangeError('Yeni şifre ve tekrarı eşleşmiyor.');
      return;
    }
    setBusyAction('change-passcode');
    try {
      const res = await adminFetch('/api/admin/lock/change', {
        method: 'POST',
        body: JSON.stringify({
          currentPasscode,
          newPasscode,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setPasscodeChangeError(data.error || 'Şifre güncellenemedi.');
        return;
      }
      onTeacherUnlocked(data.unlockToken);
      setCurrentPasscode('');
      setNewPasscode('');
      setConfirmNewPasscode('');
      setShowPasscodeDrawer(false);
      setStatusBanner('Öğretmen paneli giriş şifresi güncellendi.');
    } catch {
      setPasscodeChangeError('Şifre güncellenirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const studentClassOptions = useMemo(
    () =>
      buildClassCategoryFilterOptions({
        classCodesFromItems: students.map((s) => getStudentClassCode(s)),
        classes,
      }),
    [students, classes],
  );

  const filteredStudents = useMemo(() => {
    const q = stuSearch.trim().toLocaleLowerCase('tr-TR');
    return students.filter((s) => {
      const parsed = parseClassCategory(s.grade, s.section);
      if (stuGradeFilter !== 'Tümü' && parsed.grade !== stuGradeFilter) return false;
      if (stuClassFilter !== 'Tümü' && parsed.classCode !== stuClassFilter) return false;
      if (!q) return true;
      const hay =
        `${s.firstName} ${s.lastName} ${s.email} ${parsed.classCode} ${s.section} ${s.branch} ${s.studentNumber ?? ''}`.toLocaleLowerCase(
          'tr-TR',
        );
      return hay.includes(q);
    });
  }, [students, stuSearch, stuGradeFilter, stuClassFilter]);

  const gameClassOptions = useMemo(
    () =>
      buildClassCategoryFilterOptions({
        classCodesFromItems: games.map((g) => parseClassCategory(g.grade, g.section).classCode),
        classes,
      }),
    [games, classes],
  );

  const filteredAdminGames = useMemo(
    () =>
      games.filter((g) => {
        const parsed = parseClassCategory(g.grade, g.section);
        if (gameGradeFilter !== 'Tümü' && parsed.grade !== gameGradeFilter) return false;
        if (gameClassFilter !== 'Tümü' && parsed.classCode !== gameClassFilter) return false;
        return true;
      }),
    [games, gameGradeFilter, gameClassFilter],
  );

  const gameHierarchy = useMemo(
    () => buildTeacherGameHierarchy(filteredAdminGames),
    [filteredAdminGames],
  );

  const projectClassOptions = useMemo(
    () =>
      buildClassCategoryFilterOptions({
        classCodesFromItems: projects.map(
          (p) => parseClassCategory(undefined, p.gradeSection).classCode,
        ),
        classes,
      }),
    [projects, classes],
  );

  const filteredAdminProjects = useMemo(
    () =>
      projects.filter((p) => {
        const parsed = parseClassCategory(undefined, p.gradeSection);
        if (projGradeFilter !== 'Tümü' && parsed.grade !== projGradeFilter) return false;
        if (projClassFilter !== 'Tümü' && parsed.classCode !== projClassFilter) return false;
        return true;
      }),
    [projects, projGradeFilter, projClassFilter],
  );

  const groupedProjectFolders = useMemo(
    () => groupProjectsByGradeAndClass(filteredAdminProjects),
    [filteredAdminProjects],
  );

  const unreadStudentMessagesCount = useMemo(
    () => messages.filter((m) => m.direction === 'student_to_teacher' && !m.isRead).length,
    [messages],
  );

  const pendingAppointmentsCount = useMemo(
    () => appointments.filter((a) => a.status === 'Bekliyor').length,
    [appointments],
  );

  const handleAddStudent = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction('add-student');
    try {
      const cleanSection = normalizeSectionForGrade(newStuGrade, newStuSection);
      const res = await adminFetch('/api/admin/students', {
        method: 'POST',
        body: JSON.stringify({
          email: newStuEmail,
          firstName: newStuFirst,
          lastName: newStuLast,
          grade: newStuGrade,
          section: cleanSection,
          branch: newStuBranch,
          studentNumber: newStuNumber,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Öğrenci eklenemedi.');
        return;
      }
      setNewStuEmail('');
      setNewStuFirst('');
      setNewStuLast('');
      setNewStuNumber('');
      setStatusBanner(`"${data.student.firstName} ${data.student.lastName}" listeye eklendi.`);
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Öğrenci eklenirken sunucuya bağlanılamadı.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSaveStudentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction('save-student');
    try {
      const cleanSection = normalizeSectionForGrade(editingStudent.grade, editingStudent.section);
      const res = await adminFetch(`/api/admin/students/${editingStudent.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          firstName: editingStudent.firstName,
          lastName: editingStudent.lastName,
          grade: editingStudent.grade,
          section: cleanSection,
          branch: editingStudent.branch,
          studentNumber: editingStudent.studentNumber ?? '',
          academicPoints: editingStudent.academicPoints,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Öğrenci bilgileri güncellenemedi.');
        return;
      }
      setEditingStudent(null);
      setStatusBanner('Öğrenci bilgileri güncellendi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Öğrenci güncellenirken bağlantı hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteStudent = async (id: number) => {
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction(`del-student-${id}`);
    try {
      const res = await adminFetch(`/api/admin/students/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Öğrenci kaydı silinemedi.');
        return;
      }
      if (detailStudent?.id === id) setDetailStudent(null);
      if (editingStudent?.id === id) setEditingStudent(null);
      setStatusBanner('Öğrenci hesabı ve gönderdiği tüm ödev/oyun/proje kayıtları silindi.');
      await Promise.all([loadAdminOverview(), onGamesChanged(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Öğrenci silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleAddClass = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    if (!clsSection.trim()) {
      setErrorMsg('Lütfen şube harfini girin.');
      return;
    }
    setBusyAction('add-class');
    try {
      const cleanSection = normalizeSectionForGrade(clsGrade, clsSection);
      const res = await adminFetch('/api/admin/classes', {
        method: 'POST',
        body: JSON.stringify({
          grade: clsGrade,
          section: cleanSection,
          branch: clsBranch,
          advisorNote: clsNote,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Sınıf tanımlanamadı.');
        return;
      }
      setClsNote('');
      setStatusBanner(`${clsGrade} - ${cleanSection} sınıfı tanımlandı.`);
      await loadAdminOverview();
    } catch {
      setErrorMsg('Sınıf tanımlanırken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteClass = async (id: number) => {
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction(`del-class-${id}`);
    try {
      const res = await adminFetch(`/api/admin/classes/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Sınıf silinemedi.');
        return;
      }
      setStatusBanner('Sınıf/şube kaydı silindi.');
      await loadAdminOverview();
    } catch {
      setErrorMsg('Sınıf silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    if (!msgStudentId || !msgSubject.trim() || !msgBody.trim()) {
      setErrorMsg('Lütfen öğrenci, konu ve mesaj metni alanlarını doldurun.');
      return;
    }
    setBusyAction('send-message');
    try {
      const res = await adminFetch('/api/admin/messages', {
        method: 'POST',
        body: JSON.stringify({ studentId: msgStudentId, subject: msgSubject, body: msgBody }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Mesaj gönderilemedi.');
        return;
      }
      setMsgSubject('');
      setMsgBody('');
      setStatusBanner('Öğrenciye özel geri bildirim mesajı gönderildi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Mesaj gönderilirken sunucuya bağlanılamadı.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleMarkMessageReadByTeacher = async (msgId: number) => {
    setErrorMsg(null);
    setBusyAction(`read-msg-${msgId}`);
    try {
      const res = await adminFetch(`/api/admin/messages/${msgId}/read`, { method: 'PATCH' });
      if (res.ok) {
        await Promise.all([loadAdminOverview(), onDashboardChanged()]);
      }
    } catch {
      setErrorMsg('Mesaj durumu güncellenemedi.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReplyToMessage = (m: MessageItem) => {
    setMsgStudentId(m.studentId);
    setMsgSubject(m.subject.startsWith('Ynt:') ? m.subject : `Ynt: ${m.subject}`);
    msgFormRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleAwardBadge = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    if (!badgeStudentId || !badgeId) {
      setErrorMsg('Lütfen rozet verilecek öğrenci ve rozet seçin.');
      return;
    }
    setBusyAction('award-badge');
    try {
      const res = await adminFetch('/api/admin/badges/award', {
        method: 'POST',
        body: JSON.stringify({ studentId: badgeStudentId, badgeId }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Rozet atanamadı.');
        return;
      }
      setStatusBanner('Rozet ve puan öğrencinin profiline eklendi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Rozet tanımlanırken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    if (!annTitle.trim() || !annContent.trim()) {
      setErrorMsg('Duyuru başlığı ve metni zorunludur.');
      return;
    }
    if (annPhoto && annPhoto.size > 5 * 1024 * 1024) {
      setErrorMsg('Duyuru fotoğrafı en fazla 5 MB olabilir.');
      return;
    }
    setBusyAction('create-ann');
    try {
      const formData = new FormData();
      formData.append('title', annTitle.trim());
      formData.append('content', annContent.trim());
      formData.append('targetGrade', annTarget);
      formData.append('priority', annPriority);
      formData.append('category', annCategory);
      formData.append('weekLabel', annWeekLabel.trim());
      if (annPhoto) {
        formData.append('photo', annPhoto);
      }

      const res = await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Duyuru yayınlanamadı.');
        return;
      }
      setAnnTitle('');
      setAnnContent('');
      setAnnPhoto(null);
      if (annPhotoRef.current) {
        annPhotoRef.current.value = '';
      }
      setStatusBanner('Haftalık teknolojik duyuru yayınlandı.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Duyuru yayınlanırken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteAnnouncement = async (id: number) => {
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction(`del-ann-${id}`);
    try {
      const res = await adminFetch(`/api/admin/announcements/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Duyuru silinemedi.');
        return;
      }
      setStatusBanner('Duyuru kaldırıldı.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Duyuru silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleSyncTeknolojikOgretmenler = async () => {
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction('sync-teknolojik');
    try {
      const res = await adminFetch('/api/admin/wordpress/sync', {
        method: 'POST',
        body: JSON.stringify({
          wordpressUrl: siteCms.wordpressUrl || TEKNOLOJIK_OGRETMENLER_BASE_URL,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Teknolojik Öğretmenler duyuruları çekilemedi.');
        return;
      }
      setStatusBanner(data.message || 'Teknolojik Öğretmenler duyuruları güncellendi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Kaynak siteye bağlanılırken hata oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleUploadStudyPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    if (!pdfTitle.trim() || !studyPdfFile) {
      setErrorMsg('PDF başlığı ve PDF dosyası seçimi zorunludur.');
      return;
    }
    if (studyPdfFile.size > 25 * 1024 * 1024) {
      setErrorMsg('Sınav hazırlık PDF dosyası en fazla 25 MB olabilir.');
      return;
    }
    setBusyAction('upload-pdf');
    try {
      const formData = new FormData();
      formData.append('title', pdfTitle.trim());
      formData.append('course', pdfCourse);
      formData.append('unitTag', pdfUnitTag.trim());
      formData.append('description', pdfDesc.trim());
      formData.append('pdf', studyPdfFile);

      const res = await adminFetch('/api/admin/study-pdfs', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'PDF kaynağı yüklenemedi.');
        return;
      }
      setPdfTitle('');
      setPdfUnitTag('');
      setPdfDesc('');
      setStudyPdfFile(null);
      if (studyPdfInputRef.current) {
        studyPdfInputRef.current.value = '';
      }
      setStatusBanner(`"${data.studyPdf.title}" Bilişim Hazırlık PDF havuzuna eklendi.`);
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('PDF yüklenirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteStudyPdf = async (id: number) => {
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction(`del-pdf-${id}`);
    try {
      const res = await adminFetch(`/api/admin/study-pdfs/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'PDF kaynağı silinemedi.');
        return;
      }
      setStatusBanner('Sınav hazırlık PDF kaynağı silindi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('PDF silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleCreateTask = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction('create-task');
    try {
      const res = await adminFetch('/api/admin/tasks', {
        method: 'POST',
        body: JSON.stringify({
          title: taskTitle,
          description: taskDesc,
          module: taskModule,
          points: taskPoints,
          dueDate: taskDue,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Görev atanamadı.');
        return;
      }
      setTaskTitle('');
      setTaskDesc('');
      setStatusBanner('Yeni ödev / günlük görev eklendi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Görev oluşturulurken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteTask = async (id: number) => {
    setStatusBanner(null);
    setErrorMsg(null);
    setBusyAction(`del-task-${id}`);
    try {
      const res = await adminFetch(`/api/admin/tasks/${id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Görev silinemedi.');
        return;
      }
      setStatusBanner('Görev silindi.');
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Görev silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleReviewGame = async (game: GameSubmission, nextStatus?: TeacherReviewStatus) => {
    setErrorMsg(null);
    setStatusBanner(null);
    setSavingGameId(game.id);
    try {
      const note =
        gameNoteDrafts[game.id] !== undefined ? gameNoteDrafts[game.id] : game.teacherNote ?? '';
      const rawScore = gameScoreDrafts[game.id];
      const parsedScore =
        rawScore !== undefined
          ? rawScore.trim() === ''
            ? null
            : Number(rawScore)
          : game.teacherScore;

      if (
        parsedScore !== null &&
        parsedScore !== undefined &&
        (!Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100)
      ) {
        setErrorMsg('Oyun puanı 0 ile 100 arasında olmalıdır.');
        return;
      }

      const res = await adminFetch(`/api/games/${game.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          teacherStatus: nextStatus ?? game.teacherStatus,
          teacherNote: note,
          teacherScore: parsedScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Oyun değerlendirmesi kaydedilemedi.');
        return;
      }
      setStatusBanner(`"${game.gameTitle}" değerlendirmesi ve puanı kaydedildi.`);
      await Promise.all([loadAdminOverview(), onGamesChanged(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Oyun değerlendirmesi kaydedilirken sunucu hatası oluştu.');
    } finally {
      setSavingGameId(null);
    }
  };

  const handleSaveProjectFeedback = async (proj: TeknofestProjectDraft) => {
    setErrorMsg(null);
    setStatusBanner(null);
    const feedback =
      projectFeedbackDrafts[proj.id] !== undefined
        ? projectFeedbackDrafts[proj.id]
        : proj.teacherFeedback ?? '';

    const rawScore = projectScoreDrafts[proj.id];
    const parsedScore =
      rawScore !== undefined
        ? rawScore.trim() === ''
          ? null
          : Number(rawScore)
        : proj.teacherScore;

    if (
      parsedScore !== null &&
      parsedScore !== undefined &&
      (!Number.isFinite(parsedScore) || parsedScore < 0 || parsedScore > 100)
    ) {
      setErrorMsg('Proje puanı 0 ile 100 arasında bir sayı olmalıdır.');
      return;
    }

    setSavingProjectId(proj.id);
    try {
      const res = await adminFetch(`/api/admin/projects/${proj.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          teacherFeedback: feedback,
          teacherScore: parsedScore,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Proje değerlendirmesi kaydedilemedi.');
        return;
      }
      setStatusBanner(`"${proj.aiResult.projectTitle}" değerlendirmesi ve puanı kaydedildi.`);
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Proje geri bildirimi kaydedilirken sunucu hatası oluştu.');
    } finally {
      setSavingProjectId(null);
    }
  };

  const handleDeleteGame = async (game: GameSubmission) => {
    setErrorMsg(null);
    setStatusBanner(null);
    setBusyAction(`del-game-${game.id}`);
    try {
      const res = await adminFetch(`/api/games/${game.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Oyun kaydı silinemedi.');
        return;
      }
      setStatusBanner(`"${game.gameTitle}" oyun teslimi tüm listelerden silindi.`);
      await Promise.all([loadAdminOverview(), onGamesChanged(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Oyun silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteProject = async (proj: TeknofestProjectDraft) => {
    setErrorMsg(null);
    setStatusBanner(null);
    setBusyAction(`del-proj-${proj.id}`);
    try {
      const res = await adminFetch(`/api/projects/${proj.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Proje taslağı silinemedi.');
        return;
      }
      setStatusBanner(`"${proj.aiResult.projectTitle}" taslağı silindi.`);
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Proje silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleDeleteExam = async (ex: ExamResult) => {
    setErrorMsg(null);
    setStatusBanner(null);
    setBusyAction(`del-exam-${ex.id}`);
    try {
      const res = await adminFetch(`/api/exams/${ex.id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Deneme kaydı silinemedi.');
        return;
      }
      setStatusBanner(`"${ex.examName}" deneme kaydı silindi.`);
      await Promise.all([loadAdminOverview(), onDashboardChanged()]);
    } catch {
      setErrorMsg('Deneme silinirken sunucu hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const handleExportCsv = async () => {
    setErrorMsg(null);
    setBusyAction('export-csv');
    try {
      const res = await adminFetch('/api/admin/export/students.csv');
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setErrorMsg(data.error || 'CSV gelişim raporu indirilemedi.');
        return;
      }
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'reis-bedir-ogrenci-gelisim-raporu.csv';
      a.click();
      URL.revokeObjectURL(url);
      setStatusBanner('Öğrenci gelişim raporu (CSV) indirildi.');
      await loadAdminOverview();
    } catch {
      setErrorMsg('Rapor dışa aktarılırken bağlantı hatası oluştu.');
    } finally {
      setBusyAction(null);
    }
  };

  const detailData = useMemo(() => {
    if (!detailStudent) return null;
    const fullLower = `${detailStudent.firstName} ${detailStudent.lastName}`.toLocaleLowerCase(
      'tr-TR',
    );
    return {
      games: games.filter(
        (g) =>
          g.studentId === detailStudent.id ||
          `${g.firstName} ${g.lastName}`.toLocaleLowerCase('tr-TR') === fullLower,
      ),
      projects: projects.filter(
        (p) =>
          p.studentId === detailStudent.id ||
          p.studentName.toLocaleLowerCase('tr-TR').includes(fullLower),
      ),
      exams: exams.filter(
        (e) =>
          e.studentId === detailStudent.id ||
          e.studentName.toLocaleLowerCase('tr-TR').includes(fullLower),
      ),
      messages: messages.filter((m) => m.studentId === detailStudent.id),
    };
  }, [detailStudent, games, projects, exams, messages]);

  // --- PASSCODE LOCK GATE ---
  if (!teacherUnlockToken) {
    if (lockStatusLoading) {
      return (
        <div className="py-16 flex items-center justify-center gap-3 text-slate-300">
          <Loader2 className="w-5 h-5 animate-spin text-sky-400" aria-hidden="true" />
          <span>Öğretmen paneli kilit durumu kontrol ediliyor...</span>
        </div>
      );
    }

    return (
      <div className="max-w-lg mx-auto py-8">
        <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-start gap-4 border-b border-slate-800 pb-5">
            <div className="w-12 h-12 rounded-xl bg-blue-950 border border-blue-800 flex items-center justify-center text-sky-400 shrink-0">
              {hasPasscode ? (
                <Lock className="w-6 h-6" aria-hidden="true" />
              ) : (
                <KeyRound className="w-6 h-6" aria-hidden="true" />
              )}
            </div>
            <div>
              <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
                Reis Bedir · Özel Yönetici Kilidi
              </p>
              <h1 className="text-xl font-bold text-white mt-0.5">
                {hasPasscode
                  ? 'Öğretmen Paneli Kilitli — Giriş Şifresini Girin'
                  : 'İlk Kullanım: Öğretmen Paneli Giriş Şifresi Belirle'}
              </h1>
              <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                {hasPasscode
                  ? 'Bu paneli yalnızca belirlediğiniz şifreyi bilen öğretmen kullanabilir.'
                  : 'Paneli kilitlemek ve yalnızca sizin erişebilmeniz için en az 6 karakterli özel öğretmen şifrenizi belirleyin.'}
              </p>
            </div>
          </div>

          {lockError && (
            <div
              role="alert"
              className="p-3.5 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs rounded-xl"
            >
              {lockError}
            </div>
          )}

          {!hasPasscode ? (
            <form onSubmit={handleSetupPasscode} className="space-y-4">
              <div>
                <label
                  htmlFor="teacher-setup-pass"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Öğretmen Paneli Şifresi (En az 6 karakter)
                </label>
                <input
                  id="teacher-setup-pass"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={setupPasscode}
                  onChange={(e) => setSetupPasscode(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label
                  htmlFor="teacher-setup-confirm"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Şifreyi Tekrar Girin
                </label>
                <input
                  id="teacher-setup-confirm"
                  type="password"
                  required
                  minLength={6}
                  autoComplete="new-password"
                  value={setupConfirm}
                  onChange={(e) => setSetupConfirm(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <button
                type="submit"
                disabled={lockBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                <span>
                  {lockBusy ? 'Şifre Kaydediliyor...' : 'Şifreyi Belirle ve Paneli Aç'}
                </span>
              </button>
            </form>
          ) : (
            <form onSubmit={handleUnlockPanel} className="space-y-4">
              {usesEnvDefault && (
                <p className="text-[11px] text-amber-300 bg-amber-950/40 border border-amber-700/60 rounded-lg p-2.5">
                  Şu an varsayılan yönetici şifresi aktif. Kilidi açtıktan sonra &quot;Şifre
                  Değiştir&quot; alanından kendi kalıcı şifrenizi kaydedebilirsiniz.
                </p>
              )}
              <div>
                <label
                  htmlFor="teacher-unlock-pass"
                  className="block text-xs font-medium text-slate-300 mb-1.5"
                >
                  Öğretmen Paneli Giriş Şifresi
                </label>
                <input
                  id="teacher-unlock-pass"
                  type="password"
                  required
                  autoComplete="current-password"
                  value={unlockPasscode}
                  onChange={(e) => setUnlockPasscode(e.target.value)}
                  placeholder="Şifrenizi girin..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <button
                type="submit"
                disabled={lockBusy}
                className="w-full inline-flex items-center justify-center gap-2 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <Unlock className="w-4 h-4" aria-hidden="true" />
                <span>{lockBusy ? 'Doğrulanıyor...' : 'Kilidi Aç ve Panele Gir'}</span>
              </button>
            </form>
          )}
        </div>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="py-16 flex items-center justify-center gap-3 text-slate-300">
        <Loader2 className="w-5 h-5 animate-spin text-sky-400" aria-hidden="true" />
        <span>Öğretmen Yönetici Paneli yükleniyor...</span>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
              Reis Bedir · Şifre Korumalı Yönetici Konsolu
            </p>
            <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
              Öğretmen ve Yönetici Paneli
            </h1>
            <p className="text-sm text-slate-400 mt-1">
              Oyun teslimlerini puanlayın, haftalık fotoğraflı teknolojik duyurular ve bilişim
              sınav PDF&apos;leri ekleyin, öğrenci mesajlarını yanıtlayın.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                setPasscodeChangeError(null);
                setShowPasscodeDrawer((prev) => !prev);
              }}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 rounded-lg"
            >
              <KeyRound className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
              <span>Şifre Değiştir</span>
            </button>
            <button
              type="button"
              onClick={onTeacherLocked}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-rose-950/70 hover:bg-rose-900 text-rose-200 border border-rose-700/70 rounded-lg"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Paneli Kilitle</span>
            </button>
          </div>
        </div>

        {showPasscodeDrawer && (
          <form
            onSubmit={handleChangePasscode}
            className="p-4 bg-[#111A2E] border border-sky-700/60 rounded-xl space-y-3"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold text-white">Öğretmen Paneli Şifresini Güncelle</h2>
              <button
                type="button"
                onClick={() => setShowPasscodeDrawer(false)}
                className="text-xs text-slate-400 hover:text-white"
              >
                Kapat
              </button>
            </div>
            {passcodeChangeError && (
              <p className="text-xs text-rose-300">{passcodeChangeError}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <input
                type="password"
                required
                placeholder="Mevcut şifre"
                value={currentPasscode}
                onChange={(e) => setCurrentPasscode(e.target.value)}
                className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Yeni şifre (en az 6 karakter)"
                value={newPasscode}
                onChange={(e) => setNewPasscode(e.target.value)}
                className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
              <input
                type="password"
                required
                minLength={6}
                placeholder="Yeni şifre tekrar"
                value={confirmNewPasscode}
                onChange={(e) => setConfirmNewPasscode(e.target.value)}
                className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
              <button
                type="submit"
                disabled={busyAction === 'change-passcode'}
                className="px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg"
              >
                {busyAction === 'change-passcode' ? 'Kaydediliyor...' : 'Yeni Şifreyi Kaydet'}
              </button>
            </div>
          </form>
        )}

        <div
          role="tablist"
          aria-label="Yönetici Paneli Sekmeleri"
          className="flex flex-wrap items-center gap-1.5 p-1 bg-[#111A2E] border border-slate-800 rounded-xl"
        >
          {[
            { id: 'games-tree', label: `Oyun İnceleme (${games.length})`, icon: FolderTree },
            {
              id: 'projects-exams',
              label: `Proje & Deneme (${projects.length + exams.length})`,
              icon: BookOpen,
            },
            {
              id: 'announcements-tasks',
              label: `Duyuru, PDF & Görev (${studyPdfs.length})`,
              icon: Bell,
            },
            {
              id: 'students',
              label: `Öğrenci, Sınıf & Mesaj (${students.length}${unreadStudentMessagesCount > 0 ? ` · ${unreadStudentMessagesCount} Yeni` : ''})`,
              icon: Users,
            },
            {
              id: 'cms-appointments',
              label: `Randevular & Site / SEO (${appointments.length}${pendingAppointmentsCount > 0 ? ` · ${pendingAppointmentsCount} Bekleyen` : ''})`,
              icon: CalendarDays,
            },
            { id: 'leaderboard', label: 'Sıralama & Rapor', icon: Trophy },
            { id: 'audit', label: 'İşlem Kayıtları', icon: Clock },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id as typeof subTab)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white hover:bg-slate-800'
                }`}
              >
                <Icon className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {errorMsg && (
        <div
          role="alert"
          className="p-4 bg-rose-950/60 border border-rose-700 text-rose-200 text-sm rounded-xl flex items-center justify-between gap-3"
        >
          <span>{errorMsg}</span>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="text-xs font-semibold text-rose-300 hover:text-white shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {statusBanner && (
        <div
          role="status"
          className="p-4 bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-sm rounded-xl flex items-center justify-between gap-3"
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{statusBanner}</span>
          </div>
          <button
            type="button"
            onClick={() => setStatusBanner(null)}
            className="text-xs font-semibold text-emerald-300 hover:text-white shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {/* TAB 1 (DEFAULT): GRADE -> CLASS-SECTION GAME REVIEW HIERARCHY */}
      {subTab === 'games-tree' && (
        <div className="space-y-6">
          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-xs font-semibold text-slate-400 mr-1">Sınıf Seviyesi:</span>
                {['Tümü', '9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf'].map((grd) => (
                  <button
                    key={grd}
                    type="button"
                    onClick={() => {
                      setGameGradeFilter(grd);
                      setGameClassFilter('Tümü');
                    }}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                      gameGradeFilter === grd
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#0B1120] border-slate-700 text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {grd}
                  </button>
                ))}
              </div>
              {(gameGradeFilter !== 'Tümü' || gameClassFilter !== 'Tümü') && (
                <button
                  type="button"
                  onClick={() => {
                    setGameGradeFilter('Tümü');
                    setGameClassFilter('Tümü');
                  }}
                  className="text-xs font-semibold text-sky-400 hover:underline"
                >
                  Filtreyi Sıfırla
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-3">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mr-1">
                Sınıf Kategorileri:
              </span>
              <button
                type="button"
                onClick={() => setGameClassFilter('Tümü')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                  gameClassFilter === 'Tümü'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0B1120] border-slate-700 text-slate-300'
                }`}
              >
                Tümü ({games.length})
              </button>
              {(gameGradeFilter === 'Tümü'
                ? gameClassOptions
                : gameClassOptions.filter((opt) => opt.grade === gameGradeFilter)
              ).map((cat) => (
                <button
                  key={cat.code}
                  type="button"
                  onClick={() =>
                    setGameClassFilter((prev) => (prev === cat.code ? 'Tümü' : cat.code))
                  }
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                    gameClassFilter === cat.code
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : cat.count > 0
                        ? 'bg-[#0B1120] border-sky-700/60 text-sky-300 hover:border-sky-500'
                        : 'bg-[#0B1120] border-slate-800 text-slate-500'
                  }`}
                >
                  {cat.code}
                  {cat.count > 0 ? ` (${cat.count})` : ''}
                </button>
              ))}
            </div>
          </div>

          {gameHierarchy.length === 0 ? (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-10 text-center text-sm text-slate-400">
              {games.length === 0
                ? 'Henüz öğrenci oyun teslimi bulunmuyor.'
                : 'Seçili sınıf veya şube kategorisinde oyun teslimi bulunmuyor.'}
            </div>
          ) : (
            gameHierarchy.map((gradeNode) => (
              <section
                key={gradeNode.grade}
                className="bg-[#111A2E] border border-slate-800 rounded-xl overflow-hidden"
              >
                <div className="px-6 py-4 bg-[#0B1120] border-b border-slate-800 flex items-center justify-between">
                  <h2 className="text-base font-bold text-white">{gradeNode.grade}ler</h2>
                  <span className="text-xs font-mono text-sky-400 tabular-nums">
                    {gradeNode.totalGames} Oyun Teslimi
                  </span>
                </div>

                <div className="p-5 space-y-6">
                  {gradeNode.sections.map((secNode) => (
                    <div
                      key={secNode.classCode}
                      className="border border-slate-800 rounded-xl p-4 bg-[#0B1120]/60 space-y-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                        <h3 className="text-sm font-bold text-sky-400">
                          {secNode.classCode} Sınıfı ({secNode.section} Şubesi · {secNode.branch})
                        </h3>
                        <span className="text-xs font-mono text-slate-400 tabular-nums">
                          {secNode.students.length} Öğrenci · {secNode.totalGames} Proje
                        </span>
                      </div>

                      <div className="space-y-4">
                        {secNode.students.map((stuNode) => (
                          <div key={stuNode.studentKey} className="space-y-2.5">
                            <p className="text-xs font-bold text-white flex items-center gap-2">
                              <Gamepad2 className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                              <span>{stuNode.studentName}</span>
                            </p>

                            <div className="grid grid-cols-1 gap-3 pl-4 border-l-2 border-slate-800">
                              {stuNode.games.map((gm) => (
                                <div
                                  key={gm.id}
                                  className="p-4 bg-[#111A2E] border border-slate-800 rounded-lg flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                                >
                                  <div className="space-y-1 flex-1 min-w-0">
                                    <div className="flex flex-wrap items-center gap-2">
                                      <p className="text-sm font-bold text-white">{gm.gameTitle}</p>
                                      <span className="text-xs font-mono text-slate-400">
                                        ({gm.engine})
                                      </span>
                                      <span className="text-[11px] font-medium text-sky-300 bg-blue-950/50 border border-blue-800/60 px-2 py-0.5 rounded">
                                        {gm.branch}
                                      </span>
                                    </div>
                                    <p className="text-xs text-slate-300 leading-relaxed">
                                      {gm.description}
                                    </p>
                                    <div className="flex flex-wrap items-center gap-3 pt-1">
                                      <button
                                        type="button"
                                        onClick={() => setPreviewGame(gm)}
                                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:underline"
                                      >
                                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                        <span>Güvenli Önizleme / İncele</span>
                                      </button>
                                      {gm.fileUrl && (
                                        <a
                                          href={gm.fileUrl}
                                          download={gm.fileName}
                                          className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                                        >
                                          <Download className="w-3.5 h-3.5" aria-hidden="true" />
                                          <span>{gm.fileName}</span>
                                        </a>
                                      )}
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap items-center gap-2 shrink-0">
                                    <select
                                      aria-label={`${gm.gameTitle} durum`}
                                      value={gm.teacherStatus}
                                      disabled={savingGameId === gm.id}
                                      onChange={(e) =>
                                        handleReviewGame(gm, e.target.value as TeacherReviewStatus)
                                      }
                                      className="px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                                    >
                                      {REVIEW_STATUSES.map((st) => (
                                        <option key={st} value={st}>
                                          {st}
                                        </option>
                                      ))}
                                    </select>
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      aria-label={`${gm.gameTitle} puan`}
                                      placeholder="Puan"
                                      value={
                                        gameScoreDrafts[gm.id] !== undefined
                                          ? gameScoreDrafts[gm.id]
                                          : gm.teacherScore !== null &&
                                              gm.teacherScore !== undefined
                                            ? String(gm.teacherScore)
                                            : ''
                                      }
                                      onChange={(e) =>
                                        setGameScoreDrafts((prev) => ({
                                          ...prev,
                                          [gm.id]: e.target.value,
                                        }))
                                      }
                                      className="w-20 px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white font-mono"
                                    />
                                    <input
                                      type="text"
                                      aria-label={`${gm.gameTitle} notu`}
                                      placeholder="Öğretmen notu..."
                                      value={
                                        gameNoteDrafts[gm.id] !== undefined
                                          ? gameNoteDrafts[gm.id]
                                          : gm.teacherNote ?? ''
                                      }
                                      onChange={(e) =>
                                        setGameNoteDrafts((prev) => ({
                                          ...prev,
                                          [gm.id]: e.target.value,
                                        }))
                                      }
                                      className="w-44 px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                                    />
                                    <button
                                      type="button"
                                      disabled={savingGameId === gm.id}
                                      onClick={() => handleReviewGame(gm)}
                                      className="px-3 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-lg whitespace-nowrap shrink-0"
                                    >
                                      {savingGameId === gm.id ? 'Kaydediliyor...' : 'Kaydet'}
                                    </button>
                                    <button
                                      type="button"
                                      disabled={busyAction === `del-game-${gm.id}`}
                                      aria-label={`${gm.gameTitle} oyununu sil`}
                                      onClick={() => handleDeleteGame(gm)}
                                      className="p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-50 rounded-lg"
                                    >
                                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ))
          )}
        </div>
      )}

      {/* TAB 2: PROJECTS (WITH OPTIONAL 0-100 SCORING) & EXAMS REVIEW */}
      {subTab === 'projects-exams' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8 items-start">
          {/* TEKNOFEST & TÜBİTAK Project Drafts — Grouped by Grade -> Class-Section */}
          <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Award className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>
                  TEKNOFEST &amp; TÜBİTAK Başvuruları ({filteredAdminProjects.length} / {projects.length})
                </span>
              </h2>
              {(projGradeFilter !== 'Tümü' || projClassFilter !== 'Tümü') && (
                <button
                  type="button"
                  onClick={() => {
                    setProjGradeFilter('Tümü');
                    setProjClassFilter('Tümü');
                  }}
                  className="text-xs font-semibold text-sky-400 hover:underline"
                >
                  Filtreyi Temizle
                </button>
              )}
            </div>

            <div className="space-y-2.5 bg-[#0B1120] border border-slate-800 rounded-lg p-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {['Tümü', '9. Sınıf', '10. Sınıf', '11. Sınıf', '12. Sınıf'].map((grd) => (
                  <button
                    key={grd}
                    type="button"
                    onClick={() => {
                      setProjGradeFilter(grd);
                      setProjClassFilter('Tümü');
                    }}
                    className={`px-2 py-1 text-[11px] font-semibold rounded border ${
                      projGradeFilter === grd
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : 'bg-[#111A2E] border-slate-700 text-slate-300'
                    }`}
                  >
                    {grd}
                  </button>
                ))}
              </div>
              <div className="flex flex-wrap items-center gap-1.5 pt-1 border-t border-slate-800/80">
                <button
                  type="button"
                  onClick={() => setProjClassFilter('Tümü')}
                  className={`px-2 py-1 text-[11px] font-semibold rounded border ${
                    projClassFilter === 'Tümü'
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#111A2E] border-slate-700 text-slate-300'
                  }`}
                >
                  Tümü ({projects.length})
                </button>
                {(projGradeFilter === 'Tümü'
                  ? projectClassOptions
                  : projectClassOptions.filter((opt) => opt.grade === projGradeFilter)
                ).map((cat) => (
                  <button
                    key={cat.code}
                    type="button"
                    onClick={() =>
                      setProjClassFilter((prev) => (prev === cat.code ? 'Tümü' : cat.code))
                    }
                    className={`px-2 py-1 text-[11px] font-semibold rounded border ${
                      projClassFilter === cat.code
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : cat.count > 0
                          ? 'bg-[#111A2E] border-sky-700/60 text-sky-300'
                          : 'bg-[#111A2E] border-slate-800 text-slate-500'
                    }`}
                  >
                    {cat.code}
                    {cat.count > 0 ? ` (${cat.count})` : ''}
                  </button>
                ))}
              </div>
            </div>

            {groupedProjectFolders.length === 0 ? (
              <p className="text-xs text-slate-400">
                {projects.length === 0
                  ? 'Henüz kayıtlı yarışma taslağı yok.'
                  : 'Seçili sınıf kategorisinde kayıtlı proje taslağı yok.'}
              </p>
            ) : (
              <div className="space-y-5">
                {groupedProjectFolders.map((gradeFolder) => (
                  <div
                    key={gradeFolder.grade}
                    className="border border-slate-800 rounded-xl overflow-hidden bg-[#0B1120]/50"
                  >
                    <div className="px-4 py-2.5 bg-[#0B1120] border-b border-slate-800 flex items-center justify-between">
                      <h3 className="text-xs font-bold text-white uppercase tracking-wide">
                        {gradeFolder.grade}ler
                      </h3>
                      <span className="text-[11px] font-mono text-sky-400">
                        {gradeFolder.totalProjects} Proje
                      </span>
                    </div>

                    <div className="p-3.5 space-y-4">
                      {gradeFolder.classes.map((clsBucket) => (
                        <div key={clsBucket.classCode} className="space-y-3">
                          <div className="flex items-center justify-between border-b border-slate-800 pb-1.5">
                            <span className="text-xs font-bold text-sky-400">
                              {clsBucket.label}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {clsBucket.projects.length} Başvuru
                            </span>
                          </div>

                          <div className="space-y-3">
                            {clsBucket.projects.map((proj) => (
                              <div
                                key={proj.id}
                                className="p-4 bg-[#0B1120] border border-slate-800 rounded-lg space-y-3"
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div>
                                    <p className="text-xs font-semibold text-sky-400">
                                      {proj.studentName} ({clsBucket.classCode}) · {proj.targetInstitution}
                                    </p>
                                    <h4 className="text-sm font-bold text-white mt-0.5">
                                      {proj.aiResult.projectTitle}
                                    </h4>
                                  </div>
                                  <div className="flex items-center gap-2 shrink-0">
                                    {proj.teacherScore !== null && proj.teacherScore !== undefined && (
                                      <span className="text-xs font-mono font-bold text-emerald-400 bg-emerald-950/60 border border-emerald-700/60 px-2 py-0.5 rounded">
                                        {proj.teacherScore}/100
                                      </span>
                                    )}
                                    <button
                                      type="button"
                                      disabled={busyAction === `del-proj-${proj.id}`}
                                      aria-label={`${proj.aiResult.projectTitle} projesini sil`}
                                      onClick={() => handleDeleteProject(proj)}
                                      className="p-1 text-slate-500 hover:text-rose-400 disabled:opacity-50"
                                    >
                                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                                    </button>
                                  </div>
                                </div>
                                <p className="text-xs text-slate-300 leading-relaxed">{proj.idea}</p>
                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                  <input
                                    type="number"
                                    min={0}
                                    max={100}
                                    aria-label={`${proj.aiResult.projectTitle} puan`}
                                    placeholder="Puan (0-100)"
                                    value={
                                      projectScoreDrafts[proj.id] !== undefined
                                        ? projectScoreDrafts[proj.id]
                                        : proj.teacherScore !== null && proj.teacherScore !== undefined
                                          ? String(proj.teacherScore)
                                          : ''
                                    }
                                    onChange={(e) =>
                                      setProjectScoreDrafts((prev) => ({
                                        ...prev,
                                        [proj.id]: e.target.value,
                                      }))
                                    }
                                    className="w-28 px-2.5 py-1.5 text-xs font-mono bg-[#111A2E] border border-slate-700 rounded-lg text-white"
                                  />
                                  <input
                                    type="text"
                                    aria-label={`${proj.aiResult.projectTitle} öğretmen değerlendirmesi`}
                                    placeholder="Danışman öğretmen değerlendirmesi..."
                                    value={
                                      projectFeedbackDrafts[proj.id] !== undefined
                                        ? projectFeedbackDrafts[proj.id]
                                        : proj.teacherFeedback ?? ''
                                    }
                                    onChange={(e) =>
                                      setProjectFeedbackDrafts((prev) => ({
                                        ...prev,
                                        [proj.id]: e.target.value,
                                      }))
                                    }
                                    className="flex-1 min-w-[180px] px-3 py-1.5 text-xs bg-[#111A2E] border border-slate-700 rounded-lg text-white"
                                  />
                                  <button
                                    type="button"
                                    disabled={savingProjectId === proj.id}
                                    onClick={() => handleSaveProjectFeedback(proj)}
                                    className="px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                                  >
                                    {savingProjectId === proj.id ? 'Kaydediliyor...' : 'Kaydet'}
                                  </button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Student TYT / AYT Exam Results */}
          <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <LineChart className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>TYT &amp; AYT Deneme Sonuçları ({exams.length})</span>
            </h2>
            {exams.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz kayıtlı deneme sonucu bulunmuyor.</p>
            ) : (
              <div className="space-y-3">
                {exams.map((ex) => (
                  <div
                    key={ex.id}
                    className="p-4 bg-[#0B1120] border border-slate-800 rounded-lg space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <p className="text-xs font-semibold text-sky-400">
                          {ex.studentName} · {ex.examType} ({ex.field})
                        </p>
                        <p className="text-sm font-bold text-white mt-0.5">{ex.examName}</p>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="text-right font-mono tabular-nums">
                          <p className="text-sm font-bold text-white">{ex.totalNet.toFixed(2)} Net</p>
                          <p className="text-xs text-emerald-400">
                            {ex.estimatedScore.toFixed(1)} Puan
                          </p>
                        </div>
                        <button
                          type="button"
                          disabled={busyAction === `del-exam-${ex.id}`}
                          aria-label={`${ex.examName} denemesini sil`}
                          onClick={() => handleDeleteExam(ex)}
                          className="p-1 text-slate-500 hover:text-rose-400 disabled:opacity-50"
                        >
                          <Trash2 className="w-4 h-4" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                    <p className="text-[11px] font-mono text-slate-400">
                      Tarih: {ex.examDate} · Başarı: %{ex.accuracyPercent}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      )}

      {/* TAB 3: WEEKLY PHOTO ANNOUNCEMENTS, SADECE BİLİŞİM PDF POOL & TASKS */}
      {subTab === 'announcements-tasks' && (
        <div className="space-y-8">
          {/* Sadece Bilişim Hazırlık PDF Upload & Management */}
          <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Sadece Bilişim Hazırlık — Sınav Öncesi PDF Yükle &amp; Yönet</span>
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Öğrencilerin &quot;Sadece Bilişim Hazırlık&quot; sekmesinden inceleyebileceği ve
                doğrudan özet/test üretebileceği ders PDF&apos;lerini ekleyin.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <form onSubmit={handleUploadStudyPdf} className="lg:col-span-6 space-y-3">
                <input
                  type="text"
                  required
                  placeholder="PDF Başlığı (Örn. 1. Dönem Bilişim ve Python Sınav Özeti) *"
                  value={pdfTitle}
                  onChange={(e) => setPdfTitle(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <select
                    aria-label="Ders seçimi"
                    value={pdfCourse}
                    onChange={(e) => setPdfCourse(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Bilişim Teknolojileri ve Yazılım">
                      Bilişim Teknolojileri ve Yazılım
                    </option>
                    <option value="Yapay Zeka Uygulamaları">Yapay Zeka Uygulamaları</option>
                  </select>
                  <input
                    type="text"
                    placeholder="Ünite Etiketi (Örn. 2. Ünite)"
                    value={pdfUnitTag}
                    onChange={(e) => setPdfUnitTag(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Kısa açıklama (isteğe bağlı)"
                  value={pdfDesc}
                  onChange={(e) => setPdfDesc(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <div>
                  <label
                    htmlFor="admin-study-pdf"
                    className="block text-xs font-medium text-slate-300 mb-1"
                  >
                    PDF Dosyası (.pdf — en fazla 25 MB) *
                  </label>
                  <input
                    ref={studyPdfInputRef}
                    id="admin-study-pdf"
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={(e) => setStudyPdfFile(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:font-semibold file:bg-blue-600 file:text-white bg-[#0B1120] border border-slate-700 rounded-lg p-1.5"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyAction === 'upload-pdf'}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                >
                  {busyAction === 'upload-pdf'
                    ? 'Yükleniyor...'
                    : 'Sınav Hazırlık PDF Kaynağını Ekle'}
                </button>
              </form>

              <div className="lg:col-span-6 space-y-2.5">
                <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wide">
                  Yayındaki Bilişim Hazırlık PDF&apos;leri ({studyPdfs.length})
                </h3>
                {studyPdfs.length === 0 ? (
                  <p className="text-xs text-slate-400 p-4 bg-[#0B1120] border border-slate-800 rounded-lg">
                    Henüz sınav hazırlık PDF&apos;i yüklenmedi.
                  </p>
                ) : (
                  <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
                    {studyPdfs.map((pdf) => (
                      <li
                        key={pdf.id}
                        className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <p className="font-bold text-white truncate">{pdf.title}</p>
                          <p className="text-sky-400">
                            {pdf.course}
                            {pdf.unitTag ? ` · ${pdf.unitTag}` : ''}
                          </p>
                          <p className="font-mono text-[11px] text-slate-500 truncate">
                            {pdf.fileName} ({Math.max(1, Math.round(pdf.fileSize / 1024))} KB)
                          </p>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <a
                            href={pdf.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2 py-1 bg-slate-800 hover:bg-slate-700 text-slate-200 rounded"
                          >
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                            <span>Aç</span>
                          </a>
                          <button
                            type="button"
                            disabled={busyAction === `del-pdf-${pdf.id}`}
                            aria-label={`${pdf.title} PDF kaynağını sil`}
                            onClick={() => handleDeleteStudyPdf(pdf.id)}
                            className="p-1 text-slate-500 hover:text-rose-400 disabled:opacity-50"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </section>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Weekly Teknolojik Announcements with Photo */}
            <div className="space-y-4">
              <form
                onSubmit={handleCreateAnnouncement}
                className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-3"
              >
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Bell className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span>Haftalık Teknolojik Duyuru Yayınla</span>
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Duyuru başlığı"
                  value={annTitle}
                  onChange={(e) => setAnnTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Teknolojik gelişme veya sınıf duyurusu metni..."
                  value={annContent}
                  onChange={(e) => setAnnContent(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <div className="grid grid-cols-2 gap-3">
                  <input
                    type="text"
                    aria-label="Hafta etiketi"
                    placeholder="Örn. 2026 · 51. Hafta"
                    value={annWeekLabel}
                    onChange={(e) => setAnnWeekLabel(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  />
                  <select
                    aria-label="Duyuru kategorisi"
                    value={annCategory}
                    onChange={(e) => setAnnCategory(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    {ANNOUNCEMENT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <select
                    aria-label="Hedef sınıf"
                    value={annTarget}
                    onChange={(e) => setAnnTarget(e.target.value)}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Tümü">Tüm Sınıflar</option>
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Öncelik"
                    value={annPriority}
                    onChange={(e) => setAnnPriority(e.target.value as 'Normal' | 'Önemli')}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Normal">Normal Öncelik</option>
                    <option value="Önemli">Önemli Duyuru</option>
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="ann-photo"
                    className="flex items-center gap-1.5 text-xs font-medium text-slate-300 mb-1"
                  >
                    <ImagePlus className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                    <span>Fotoğraf Ekle (İsteğe bağlı · JPG/PNG/WEBP, max 5 MB)</span>
                  </label>
                  <input
                    ref={annPhotoRef}
                    id="ann-photo"
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    onChange={(e) => setAnnPhoto(e.target.files?.[0] ?? null)}
                    className="w-full text-xs text-slate-300 file:mr-3 file:py-1.5 file:px-3 file:rounded-md file:border-0 file:font-semibold file:bg-slate-800 file:text-white bg-[#0B1120] border border-slate-700 rounded-lg p-1.5"
                  />
                </div>

                <button
                  type="submit"
                  disabled={busyAction === 'create-ann'}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                >
                  {busyAction === 'create-ann' ? 'Yayınlanıyor...' : 'Duyuruyu Yayınla'}
                </button>
              </form>

              <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-white">Yayındaki Duyurular</h3>
                  <button
                    type="button"
                    disabled={busyAction === 'sync-teknolojik'}
                    onClick={handleSyncTeknolojikOgretmenler}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sky-300 text-xs font-semibold rounded-lg"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${busyAction === 'sync-teknolojik' ? 'animate-spin' : ''}`}
                      aria-hidden="true"
                    />
                    <span>
                      {busyAction === 'sync-teknolojik'
                        ? 'Çekiliyor...'
                        : "Teknolojik Öğretmenler'den Güncelle"}
                    </span>
                  </button>
                </div>
                {announcements.length === 0 ? (
                  <p className="text-xs text-slate-400">Henüz duyuru yayınlanmadı.</p>
                ) : (
                  announcements.map((a) => (
                    <div
                      key={a.id}
                      className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg flex items-start justify-between gap-3"
                    >
                      <div className="flex items-start gap-3 min-w-0">
                        {a.imageUrl && (
                          <img
                            src={a.imageUrl}
                            alt={a.title}
                            referrerPolicy="no-referrer"
                            className="w-16 h-16 object-cover rounded-md border border-slate-700 shrink-0"
                          />
                        )}
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-white">{a.title}</p>
                          <p className="text-xs text-slate-400 mt-1">{a.content}</p>
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] font-mono text-slate-500 mt-1">
                            <span>
                              {a.weekLabel ? `${a.weekLabel} · ` : ''}
                              {a.category || 'Teknolojik Duyuru'} · {a.targetGrade} · {a.priority}
                            </span>
                            {a.sourceUrl && (
                              <a
                                href={a.sourceUrl}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 text-sky-400 hover:underline font-sans font-semibold"
                              >
                                <span>Kaynak: {a.sourceName || 'Teknolojik Öğretmenler'}</span>
                                <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              </a>
                            )}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === `del-ann-${a.id}`}
                        aria-label={`${a.title} duyurusunu sil`}
                        onClick={() => handleDeleteAnnouncement(a.id)}
                        className="text-slate-500 hover:text-rose-400 disabled:opacity-50 shrink-0"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Tasks */}
            <div className="space-y-4">
              <form
                onSubmit={handleCreateTask}
                className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-3"
              >
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <ClipboardList className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>Ödev / Günlük Görev Tanımla</span>
                </h2>
                <input
                  type="text"
                  required
                  placeholder="Görev başlığı"
                  value={taskTitle}
                  onChange={(e) => setTaskTitle(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Görev açıklaması..."
                  value={taskDesc}
                  onChange={(e) => setTaskDesc(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <div className="grid grid-cols-3 gap-2">
                  <select
                    aria-label="Görev modülü"
                    value={taskModule}
                    onChange={(e) => setTaskModule(e.target.value)}
                    className="px-2 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    <option value="Bilişim">Bilişim</option>
                    <option value="Oyun">Oyun</option>
                    <option value="Proje">Proje</option>
                    <option value="TYT/AYT">TYT/AYT</option>
                  </select>
                  <input
                    type="number"
                    min={5}
                    max={500}
                    aria-label="Görev puanı"
                    value={taskPoints}
                    onChange={(e) => setTaskPoints(Number(e.target.value) || 20)}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white font-mono"
                  />
                  <input
                    type="date"
                    aria-label="Son tarih"
                    value={taskDue}
                    onChange={(e) => setTaskDue(e.target.value)}
                    className="px-2 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white font-mono"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyAction === 'create-task'}
                  className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                >
                  {busyAction === 'create-task' ? 'Atanıyor...' : 'Görevi Öğrencilere Ata'}
                </button>
              </form>

              <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
                <h3 className="text-sm font-bold text-white">Aktif Görevler</h3>
                {tasks.length === 0 ? (
                  <p className="text-xs text-slate-400">Henüz aktif görev bulunmuyor.</p>
                ) : (
                  tasks.map((t) => (
                    <div
                      key={t.id}
                      className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg flex items-start justify-between gap-3"
                    >
                      <div>
                        <p className="text-xs font-bold text-white">{t.title}</p>
                        <p className="text-xs text-slate-400 mt-1">{t.description}</p>
                        <p className="text-[11px] font-mono text-sky-400 mt-1">
                          {t.module} · +{t.points} P · Son: {t.dueDate}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={busyAction === `del-task-${t.id}`}
                        aria-label={`${t.title} görevini sil`}
                        onClick={() => handleDeleteTask(t.id)}
                        className="text-slate-500 hover:text-rose-400 disabled:opacity-50"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: STUDENTS, CLASSES & BIDIRECTIONAL MESSAGES */}
      {subTab === 'students' && (
        <div className="space-y-8">
          {/* Student List + Filters */}
          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <h2 className="text-lg font-bold text-white">
                Kayıtlı Öğrenciler ({filteredStudents.length} / {students.length})
              </h2>
              <div className="flex flex-wrap items-center gap-3">
                <div className="relative">
                  <Search
                    className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="search"
                    aria-label="Öğrenci ara"
                    value={stuSearch}
                    onChange={(e) => setStuSearch(e.target.value)}
                    placeholder="Ad, e-posta, 10-A ara..."
                    className="pl-9 pr-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  />
                </div>
                <select
                  aria-label="Sınıfa göre filtrele"
                  value={stuGradeFilter}
                  onChange={(e) => {
                    setStuGradeFilter(e.target.value);
                    setStuClassFilter('Tümü');
                  }}
                  className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  <option value="Tümü">Tüm Sınıflar</option>
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800 pt-3">
              <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide mr-1">
                Sınıf Kategorileri:
              </span>
              <button
                type="button"
                onClick={() => setStuClassFilter('Tümü')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${
                  stuClassFilter === 'Tümü'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0B1120] border-slate-700 text-slate-300'
                }`}
              >
                Tümü ({students.length})
              </button>
              {(stuGradeFilter === 'Tümü'
                ? studentClassOptions
                : studentClassOptions.filter((opt) => opt.grade === stuGradeFilter)
              ).map((cat) => (
                <button
                  key={cat.code}
                  type="button"
                  onClick={() =>
                    setStuClassFilter((prev) => (prev === cat.code ? 'Tümü' : cat.code))
                  }
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border ${
                    stuClassFilter === cat.code
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : cat.count > 0
                        ? 'bg-[#0B1120] border-sky-700/60 text-sky-300'
                        : 'bg-[#0B1120] border-slate-800 text-slate-500'
                  }`}
                >
                  {cat.code}
                  {cat.count > 0 ? ` (${cat.count})` : ''}
                </button>
              ))}
            </div>

            <div className="overflow-x-auto border border-slate-800 rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#0B1120] border-b border-slate-800 text-slate-400 font-semibold">
                    <th className="py-3 px-4">Öğrenci / E-posta</th>
                    <th className="py-3 px-4">Sınıf / Şube</th>
                    <th className="py-3 px-4">Branş</th>
                    <th className="py-3 px-4 text-right">Akademik Puan</th>
                    <th className="py-3 px-4 text-right">Oyun / Rozet</th>
                    <th className="py-3 px-4 text-right">İşlem</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800">
                  {filteredStudents.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="py-8 px-4 text-center text-slate-400">
                        Arama kriterlerine uyan öğrenci bulunamadı.
                      </td>
                    </tr>
                  ) : (
                    filteredStudents.map((stu) => (
                      <tr key={stu.id} className="hover:bg-[#162038]/60">
                        <td className="py-3 px-4">
                          <p className="font-bold text-white">
                            {stu.firstName} {stu.lastName}{' '}
                            {stu.studentNumber ? (
                              <span className="font-mono text-slate-400">#{stu.studentNumber}</span>
                            ) : null}
                          </p>
                          <p className="text-slate-400 font-mono text-[11px]">{stu.email}</p>
                        </td>
                        <td className="py-3 px-4 text-slate-200 whitespace-nowrap">
                          {getStudentClassCode(stu)} Sınıfı ({stu.grade} · {stu.section})
                        </td>
                        <td className="py-3 px-4 text-slate-300">{stu.branch}</td>
                        <td className="py-3 px-4 text-right font-mono text-sky-400 tabular-nums">
                          {stu.academicPoints} P
                        </td>
                        <td className="py-3 px-4 text-right font-mono text-slate-200 tabular-nums">
                          {stu.gameCount ?? 0} / {stu.badgeCount ?? 0}
                        </td>
                        <td className="py-3 px-4 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              aria-label={`${stu.firstName} ${stu.lastName} detayını gör`}
                              onClick={() => setDetailStudent(stu)}
                              className="px-2 py-1 text-[11px] font-semibold text-sky-400 hover:bg-slate-800 rounded"
                            >
                              Detay
                            </button>
                            <button
                              type="button"
                              aria-label={`${stu.firstName} ${stu.lastName} düzenle`}
                              onClick={() => setEditingStudent(stu)}
                              className="p-1.5 text-slate-400 hover:text-sky-400"
                            >
                              <Edit3 className="w-4 h-4" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              disabled={busyAction === `del-student-${stu.id}`}
                              aria-label={`${stu.firstName} ${stu.lastName} sil`}
                              onClick={() => handleDeleteStudent(stu.id)}
                              className="p-1.5 text-slate-400 hover:text-rose-400 disabled:opacity-50"
                            >
                              <Trash2 className="w-4 h-4" aria-hidden="true" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Student Detail Modal / Drawer */}
          {detailStudent && detailData && (
            <div className="bg-[#162038] border border-sky-500/70 rounded-xl p-6 space-y-5">
              <div className="flex items-start justify-between gap-4 border-b border-slate-700 pb-4">
                <div>
                  <p className="text-xs font-semibold text-sky-400">Öğrenci Gelişim Profili</p>
                  <h3 className="text-lg font-bold text-white mt-0.5">
                    {detailStudent.firstName} {detailStudent.lastName} · {detailStudent.grade} -{' '}
                    {detailStudent.section}
                  </h3>
                  <p className="text-xs text-slate-300 mt-0.5">
                    {detailStudent.email} · Branş: {detailStudent.branch}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setDetailStudent(null)}
                  aria-label="Öğrenci detayını kapat"
                  className="p-1.5 text-slate-300 hover:text-white rounded-lg hover:bg-slate-800"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 text-xs">
                <div className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <p className="text-slate-400">Akademik Puan</p>
                  <p className="text-lg font-bold font-mono text-sky-400 tabular-nums mt-0.5">
                    {detailStudent.academicPoints}
                  </p>
                </div>
                <div className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <p className="text-slate-400">Oyun / Proje</p>
                  <p className="text-lg font-bold font-mono text-white tabular-nums mt-0.5">
                    {detailData.games.length} / {detailData.projects.length}
                  </p>
                </div>
                <div className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <p className="text-slate-400">TYT / AYT Deneme</p>
                  <p className="text-lg font-bold font-mono text-amber-400 tabular-nums mt-0.5">
                    {detailData.exams.length}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg space-y-2">
                  <p className="font-bold text-white">Yüklenen Oyunlar ({detailData.games.length})</p>
                  {detailData.games.length === 0 ? (
                    <p className="text-slate-500">Kayıtlı oyun yok.</p>
                  ) : (
                    detailData.games.map((g) => (
                      <div key={g.id} className="border-t border-slate-800 pt-1.5">
                        <p className="font-semibold text-slate-200">{g.gameTitle}</p>
                        <p className="text-slate-400">
                          {g.engine} · {g.teacherStatus}
                        </p>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg space-y-2">
                  <p className="font-bold text-white">
                    Yarışma Projeleri ({detailData.projects.length})
                  </p>
                  {detailData.projects.length === 0 ? (
                    <p className="text-slate-500">Kayıtlı proje taslağı yok.</p>
                  ) : (
                    detailData.projects.map((p) => (
                      <div key={p.id} className="border-t border-slate-800 pt-1.5">
                        <p className="font-semibold text-slate-200">{p.aiResult.projectTitle}</p>
                        <p className="text-slate-400">{p.targetInstitution}</p>
                      </div>
                    ))
                  )}
                </div>

                <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg space-y-2">
                  <p className="font-bold text-white">Deneme Sonuçları ({detailData.exams.length})</p>
                  {detailData.exams.length === 0 ? (
                    <p className="text-slate-500">Kayıtlı deneme yok.</p>
                  ) : (
                    detailData.exams.map((ex) => (
                      <div key={ex.id} className="border-t border-slate-800 pt-1.5">
                        <p className="font-semibold text-slate-200">{ex.examName}</p>
                        <p className="font-mono text-sky-400">
                          {ex.examType} · {ex.totalNet.toFixed(2)} Net
                        </p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Edit Student Modal */}
          {editingStudent && (
            <div className="bg-[#162038] border border-blue-600 rounded-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">
                  Öğrenci Düzenle: {editingStudent.firstName} {editingStudent.lastName}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="text-xs text-slate-300 hover:text-white"
                >
                  Kapat
                </button>
              </div>
              <form
                onSubmit={handleSaveStudentEdit}
                className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs"
              >
                <input
                  type="text"
                  aria-label="Ad"
                  required
                  value={editingStudent.firstName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, firstName: e.target.value })
                  }
                  className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <input
                  type="text"
                  aria-label="Soyad"
                  required
                  value={editingStudent.lastName}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, lastName: e.target.value })
                  }
                  className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <select
                  aria-label="Sınıf"
                  value={editingStudent.grade}
                  onChange={(e) => setEditingStudent({ ...editingStudent, grade: e.target.value })}
                  className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  list="admin-section-letters"
                  aria-label="Şube"
                  required
                  value={editingStudent.section}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      section: e.target.value.toUpperCase(),
                    })
                  }
                  className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white uppercase"
                />
                <select
                  aria-label="Branş"
                  value={editingStudent.branch}
                  onChange={(e) =>
                    setEditingStudent({ ...editingStudent, branch: e.target.value })
                  }
                  className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  aria-label="Akademik Puan"
                  value={editingStudent.academicPoints}
                  onChange={(e) =>
                    setEditingStudent({
                      ...editingStudent,
                      academicPoints: Number(e.target.value) || 0,
                    })
                  }
                  className="px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white font-mono"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'save-student'}
                  className="sm:col-span-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white font-semibold rounded-lg"
                >
                  {busyAction === 'save-student' ? 'Kaydediliyor...' : 'Değişiklikleri Kaydet'}
                </button>
              </form>
            </div>
          )}

          {/* Forms Grid: Add Student · Classes · Message & Badge */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Add Student */}
            <form
              onSubmit={handleAddStudent}
              className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3"
            >
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Plus className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Yeni Öğrenci Ekle</span>
              </h3>
              <input
                type="email"
                required
                placeholder="Öğrenci e-postası *"
                value={newStuEmail}
                onChange={(e) => setNewStuEmail(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  required
                  placeholder="Ad *"
                  value={newStuFirst}
                  onChange={(e) => setNewStuFirst(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <input
                  type="text"
                  required
                  placeholder="Soyad *"
                  value={newStuLast}
                  onChange={(e) => setNewStuLast(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-3 gap-2">
                <select
                  value={newStuGrade}
                  onChange={(e) => setNewStuGrade(e.target.value)}
                  className="px-2 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  list="admin-section-letters"
                  required
                  placeholder="Şube"
                  value={newStuSection}
                  onChange={(e) => setNewStuSection(e.target.value.toUpperCase())}
                  className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white uppercase"
                />
                <input
                  type="text"
                  placeholder="Okul No"
                  value={newStuNumber}
                  onChange={(e) => setNewStuNumber(e.target.value)}
                  className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <select
                value={newStuBranch}
                onChange={(e) => setNewStuBranch(e.target.value)}
                className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                disabled={busyAction === 'add-student'}
                className="w-full py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
              >
                {busyAction === 'add-student' ? 'Kaydediliyor...' : 'Öğrenciyi Kaydet'}
              </button>
            </form>

            {/* Classrooms CRUD */}
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-4">
              <h3 className="text-sm font-bold text-white">Sınıf ve Şube Yönetimi</h3>
              <form onSubmit={handleAddClass} className="space-y-2.5">
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={clsGrade}
                    onChange={(e) => setClsGrade(e.target.value)}
                    className="px-2 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    {GRADES.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                  <input
                    type="text"
                    list="admin-section-letters"
                    required
                    placeholder="Şube (A, B...)"
                    value={clsSection}
                    onChange={(e) => setClsSection(e.target.value.toUpperCase())}
                    className="px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white uppercase"
                  />
                </div>
                <datalist id="admin-section-letters">
                  {SECTION_LETTER_OPTIONS.map((letter) => (
                    <option key={letter} value={letter} />
                  ))}
                </datalist>
                <select
                  value={clsBranch}
                  onChange={(e) => setClsBranch(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {BRANCHES.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                <input
                  type="text"
                  placeholder="Sınıf notu (isteğe bağlı)"
                  value={clsNote}
                  onChange={(e) => setClsNote(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <button
                  type="submit"
                  disabled={busyAction === 'add-class'}
                  className="w-full py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
                >
                  {busyAction === 'add-class' ? 'Tanımlanıyor...' : 'Sınıf / Şube Tanımla'}
                </button>
              </form>

              <ul className="space-y-2 max-h-40 overflow-y-auto text-xs">
                {classes.map((c) => (
                  <li
                    key={c.id}
                    className="flex items-center justify-between p-2 bg-[#0B1120] border border-slate-800 rounded-lg"
                  >
                    <span className="text-slate-200">
                      {c.grade} - {c.section} ({c.branch}) ·{' '}
                      <strong className="font-mono text-sky-400">{c.studentCount ?? 0}</strong>
                    </span>
                    <button
                      type="button"
                      disabled={busyAction === `del-class-${c.id}`}
                      aria-label={`${c.grade} ${c.section} sil`}
                      onClick={() => handleDeleteClass(c.id)}
                      className="text-slate-500 hover:text-rose-400 disabled:opacity-50"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Direct Feedback Message & Award Badge */}
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-5">
              <form ref={msgFormRef} onSubmit={handleSendMessage} className="space-y-2.5">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Mail className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>Öğrenciye Özel Mesaj / Yanıt</span>
                </h3>
                <select
                  aria-label="Mesaj gönderilecek öğrenci"
                  value={msgStudentId}
                  onChange={(e) => setMsgStudentId(Number(e.target.value))}
                  disabled={students.length === 0}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {students.length === 0 ? (
                    <option value={0}>Önce öğrenci ekleyin</option>
                  ) : (
                    students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName} ({s.grade}-{s.section})
                      </option>
                    ))
                  )}
                </select>
                <input
                  type="text"
                  required
                  placeholder="Konu"
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Geri bildirim mesajınız..."
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <button
                  type="submit"
                  disabled={students.length === 0 || busyAction === 'send-message'}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{busyAction === 'send-message' ? 'Gönderiliyor...' : 'Mesaj Gönder'}</span>
                </button>
              </form>

              <form onSubmit={handleAwardBadge} className="space-y-2.5 border-t border-slate-800 pt-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <Award className="w-4 h-4 text-amber-400" aria-hidden="true" />
                  <span>Öğrenciye Rozet Ver</span>
                </h3>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    aria-label="Rozet verilecek öğrenci"
                    value={badgeStudentId}
                    onChange={(e) => setBadgeStudentId(Number(e.target.value))}
                    disabled={students.length === 0}
                    className="px-2 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.firstName} {s.lastName}
                      </option>
                    ))}
                  </select>
                  <select
                    aria-label="Verilecek rozet"
                    value={badgeId}
                    onChange={(e) => setBadgeId(Number(e.target.value))}
                    disabled={badges.length === 0}
                    className="px-2 py-2 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    {badges.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name} (+{b.pointsReward}P)
                      </option>
                    ))}
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={students.length === 0 || badges.length === 0 || busyAction === 'award-badge'}
                  className="w-full py-2 bg-amber-600 hover:bg-amber-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
                >
                  {busyAction === 'award-badge' ? 'Ekleniyor...' : 'Rozeti Tanımla'}
                </button>
              </form>
            </div>
          </div>

          {messages.length > 0 && (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">
                Öğrenci &amp; Öğretmen Mesaj Trafiği ({messages.length})
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                {messages.slice(0, 9).map((m) => {
                  const isIncoming = m.direction === 'student_to_teacher';
                  return (
                    <div
                      key={m.id}
                      className={`p-3.5 rounded-lg border space-y-1.5 ${
                        isIncoming && !m.isRead
                          ? 'bg-blue-950/35 border-sky-500/70'
                          : 'bg-[#0B1120] border-slate-800'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`text-[11px] font-semibold ${
                            isIncoming ? 'text-amber-300' : 'text-sky-400'
                          }`}
                        >
                          {isIncoming
                            ? `Öğrenciden Gelen · ${m.senderName || m.studentName}`
                            : `Reis Bedir → ${m.studentName}`}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {new Date(m.createdAt).toLocaleDateString('tr-TR')}
                        </span>
                      </div>
                      <p className="font-semibold text-white">{m.subject}</p>
                      <p className="text-slate-300 leading-relaxed">{m.body}</p>
                      {isIncoming && (
                        <div className="flex items-center gap-3 pt-1">
                          <button
                            type="button"
                            onClick={() => handleReplyToMessage(m)}
                            className="inline-flex items-center gap-1 text-[11px] font-semibold text-sky-400 hover:underline"
                          >
                            <Reply className="w-3 h-3" aria-hidden="true" />
                            <span>Yanıtla</span>
                          </button>
                          {!m.isRead && (
                            <button
                              type="button"
                              disabled={busyAction === `read-msg-${m.id}`}
                              onClick={() => handleMarkMessageReadByTeacher(m.id)}
                              className="text-[11px] font-semibold text-emerald-400 hover:underline disabled:opacity-50"
                            >
                              Okundu İşaretle
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: LEADERBOARD & REPORT EXPORT */}
      {subTab === 'leaderboard' && (
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-bold text-white flex items-center gap-2">
                <Trophy className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <span>Öğrenci Başarı Sıralaması ve Gelişim Raporu</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Akademik puan, oyun teslimleri ve kazanılan rozetlere göre otomatik sıralama.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2.5 no-print">
              <button
                type="button"
                disabled={busyAction === 'export-csv'}
                onClick={handleExportCsv}
                className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <Download className="w-4 h-4" aria-hidden="true" />
                <span>
                  {busyAction === 'export-csv' ? 'Hazırlanıyor...' : 'CSV Gelişim Raporu İndir'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                <Printer className="w-4 h-4" aria-hidden="true" />
                <span>Yazdır / PDF</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B1120] border-b border-slate-800 text-slate-400 font-semibold">
                  <th className="py-3 px-4">Sıra</th>
                  <th className="py-3 px-4">Öğrenci</th>
                  <th className="py-3 px-4">Sınıf / Branş</th>
                  <th className="py-3 px-4 text-right">Akademik</th>
                  <th className="py-3 px-4 text-right">Oyun / Rozet</th>
                  <th className="py-3 px-4 text-right">Toplam Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {leaderboard.map((row, idx) => (
                  <tr key={row.studentId} className="hover:bg-[#162038]/60">
                    <td className="py-3 px-4 font-mono font-bold text-amber-400 tabular-nums">
                      #{idx + 1}
                    </td>
                    <td className="py-3 px-4 font-bold text-white">{row.fullName}</td>
                    <td className="py-3 px-4 text-slate-300">
                      {row.gradeSection} · {row.branch}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-sky-400 tabular-nums">
                      {row.academicPoints}
                    </td>
                    <td className="py-3 px-4 text-right font-mono text-slate-300 tabular-nums">
                      {row.gameCount} / {row.badgeCount}
                    </td>
                    <td className="py-3 px-4 text-right font-mono font-bold text-white tabular-nums">
                      {row.totalScore}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 6: AUDIT LOGS */}
      {subTab === 'audit' && (
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
          <h2 className="text-lg font-bold text-white flex items-center gap-2">
            <Clock className="w-5 h-5 text-sky-400" aria-hidden="true" />
            <span>Tarih ve Saat Bilgili Sistem İşlem Kayıtları</span>
          </h2>
          <div className="overflow-x-auto border border-slate-800 rounded-xl">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B1120] border-b border-slate-800 text-slate-400 font-semibold">
                  <th className="py-3 px-4">Tarih / Saat</th>
                  <th className="py-3 px-4">Kullanıcı</th>
                  <th className="py-3 px-4">Rol</th>
                  <th className="py-3 px-4">İşlem</th>
                  <th className="py-3 px-4">Detay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {auditLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-[#162038]/60">
                    <td className="py-2.5 px-4 font-mono text-slate-400 whitespace-nowrap tabular-nums">
                      {new Date(log.createdAt).toLocaleString('tr-TR')}
                    </td>
                    <td className="py-2.5 px-4 font-mono text-slate-200">{log.actorEmail}</td>
                    <td className="py-2.5 px-4 text-sky-400 font-semibold">{log.actorRole}</td>
                    <td className="py-2.5 px-4 font-mono text-white">{log.action}</td>
                    <td className="py-2.5 px-4 text-slate-300">{log.details}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 7: APPOINTMENTS, CMS, SEO & WORDPRESS */}
      {subTab === 'cms-appointments' && (
        <TeacherCmsAppointmentsTab
          appointments={appointments}
          siteCms={siteCms}
          adminFetch={adminFetch}
          onRefresh={async () => {
            await Promise.all([loadAdminOverview(), onDashboardChanged()]);
          }}
          onStatusBanner={(msg) => setStatusBanner(msg)}
          onErrorMsg={(msg) => setErrorMsg(msg || null)}
        />
      )}

      <SandboxedGamePreviewModal game={previewGame} onClose={() => setPreviewGame(null)} />
    </div>
  );
};
