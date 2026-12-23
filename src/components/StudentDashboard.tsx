import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CheckCircle2,
  Circle,
  ExternalLink,
  FileText,
  FolderOpen,
  Gamepad2,
  LineChart,
  Mail,
  Medal,
  Send,
  ShieldCheck,
  Sparkles,
  TrendingUp,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  AuthUserProfile,
  DashboardPayload,
  StudentRecord,
  WorkspaceTab,
} from '../types/portal.ts';
import { OFFICIAL_BIBLIOGRAPHY_SOURCES } from '../utils/sourceFeeds.ts';

interface StudentDashboardProps {
  user: AuthUserProfile;
  studentProfile: StudentRecord | null;
  dashboard: DashboardPayload;
  onNavigate: (tab: WorkspaceTab) => void;
  onDashboardRefresh: () => Promise<void>;
  onStudentProfileUpdated: (profile: StudentRecord) => void;
}

export const StudentDashboard: React.FC<StudentDashboardProps> = ({
  user,
  studentProfile,
  dashboard,
  onNavigate,
  onDashboardRefresh,
  onStudentProfileUpdated,
}) => {
  const [togglingTaskId, setTogglingTaskId] = useState<number | null>(null);
  const [markingMsgId, setMarkingMsgId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [actionSuccess, setActionSuccess] = useState<string | null>(null);

  // Student-to-Teacher message state
  const [msgSubject, setMsgSubject] = useState('');
  const [msgBody, setMsgBody] = useState('');
  const [sendingMsg, setSendingMsg] = useState(false);

  const completedTasksCount = dashboard.tasks.filter((t) => t.completed).length;
  const taskProgressPct =
    dashboard.tasks.length > 0
      ? Math.round((completedTasksCount / dashboard.tasks.length) * 100)
      : 0;

  const myGames = useMemo(() => {
    if (user.role === 'teacher' && !studentProfile) {
      return dashboard.games.slice(0, 4);
    }
    if (!studentProfile) return [];
    return dashboard.games
      .filter((g) => g.studentId === studentProfile.id)
      .slice(0, 4);
  }, [dashboard.games, studentProfile, user.role]);

  const handleToggleTask = async (taskId: number) => {
    if (!studentProfile) return;
    setActionError(null);
    setActionSuccess(null);
    setTogglingTaskId(taskId);
    try {
      const res = await authFetch(`/api/tasks/${taskId}/toggle`, { method: 'POST' });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Görev durumu güncellenemedi.');
        return;
      }
      if (data.studentProfile) {
        onStudentProfileUpdated(data.studentProfile as StudentRecord);
      }
      await onDashboardRefresh();
    } catch {
      setActionError('Görev güncellenirken sunucuya bağlanılamadı.');
    } finally {
      setTogglingTaskId(null);
    }
  };

  const handleMarkMessageRead = async (msgId: number) => {
    setActionError(null);
    setMarkingMsgId(msgId);
    try {
      const res = await authFetch(`/api/messages/${msgId}/read`, { method: 'PATCH' });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Mesaj okundu olarak işaretlenemedi.');
        return;
      }
      await onDashboardRefresh();
    } catch {
      setActionError('Mesaj güncellenirken bağlantı hatası oluştu.');
    } finally {
      setMarkingMsgId(null);
    }
  };

  const handleSendMessageToTeacher = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentProfile) return;
    setActionError(null);
    setActionSuccess(null);
    if (!msgSubject.trim() || !msgBody.trim()) {
      setActionError('Lütfen konu ve mesaj metni alanlarını doldurun.');
      return;
    }
    setSendingMsg(true);
    try {
      const res = await authFetch('/api/student/messages', {
        method: 'POST',
        body: JSON.stringify({
          subject: msgSubject.trim(),
          body: msgBody.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setActionError(data.error || 'Öğretmene mesaj gönderilemedi.');
        return;
      }
      setMsgSubject('');
      setMsgBody('');
      setActionSuccess('Mesajınız Reis Bedir öğretmen paneline başarıyla iletildi.');
      await onDashboardRefresh();
    } catch {
      setActionError('Mesaj gönderilirken sunucuya bağlanılamadı.');
    } finally {
      setSendingMsg(false);
    }
  };

  const academicPoints = studentProfile?.academicPoints ?? 0;

  return (
    <div className="space-y-8">
      {actionError && (
        <div
          role="alert"
          className="p-3.5 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs rounded-xl flex items-center justify-between gap-3"
        >
          <span>{actionError}</span>
          <button
            type="button"
            onClick={() => setActionError(null)}
            className="font-semibold text-rose-300 hover:text-white shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {actionSuccess && (
        <div
          role="status"
          className="p-3.5 bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs rounded-xl flex items-center justify-between gap-3"
        >
          <span>{actionSuccess}</span>
          <button
            type="button"
            onClick={() => setActionSuccess(null)}
            className="font-semibold text-emerald-300 hover:text-white shrink-0"
          >
            Kapat
          </button>
        </div>
      )}

      {/* Welcome Strip */}
      <section className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
            Reis B Studio · Yapay Zekâ ile Daha Hızlı, Daha Akıllı Web Uygulamalar
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white">
            Hoş Geldin,{' '}
            {studentProfile
              ? `${studentProfile.firstName} ${studentProfile.lastName}`
              : user.fullName}
          </h1>
          <p className="text-sm text-slate-300">
            {studentProfile
              ? `${studentProfile.grade} · ${studentProfile.section} Şubesi · ${studentProfile.branch} · Yalnızca kendi çalışmalarınız ve mesajlarınız görüntülenir`
              : user.role === 'teacher'
                ? 'Öğretmen / Yönetici Hesabı — Tüm modüller ve sınıf verileri aktif'
                : 'Kişisel Öğrenci Sayfam'}
          </p>
          {user.role === 'teacher' && (
            <button
              type="button"
              onClick={() => onNavigate('admin')}
              className="inline-flex items-center gap-1.5 mt-1 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Öğretmen Yönetici Paneline Geç</span>
            </button>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2 sm:gap-4 shrink-0">
          <div className="bg-[#0B1120] border border-slate-800 rounded-xl px-2.5 sm:px-4 py-3 text-center">
            <p className="text-[11px] sm:text-xs text-slate-400">Akademik Puan</p>
            <p className="text-lg sm:text-xl font-bold font-mono text-sky-400 tabular-nums mt-0.5">
              {academicPoints}
            </p>
          </div>
          <div className="bg-[#0B1120] border border-slate-800 rounded-xl px-2.5 sm:px-4 py-3 text-center">
            <p className="text-[11px] sm:text-xs text-slate-400">Oyun Teslimi</p>
            <p className="text-lg sm:text-xl font-bold font-mono text-emerald-400 tabular-nums mt-0.5">
              {myGames.length}
            </p>
          </div>
          <div className="bg-[#0B1120] border border-slate-800 rounded-xl px-2.5 sm:px-4 py-3 text-center">
            <p className="text-[11px] sm:text-xs text-slate-400">Rozetlerim</p>
            <p className="text-lg sm:text-xl font-bold font-mono text-amber-400 tabular-nums mt-0.5">
              {dashboard.badges.length}
            </p>
          </div>
        </div>
      </section>

      {/* Priority Quick Strip: Oyun Teslimi > Sadece Bilişim Hazırlık > TEKNOFEST & TÜBİTAK */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <button
          type="button"
          onClick={() => onNavigate('games')}
          className="text-left bg-gradient-to-br from-[#13203B] to-[#111A2E] hover:from-[#17284B] hover:to-[#162038] border border-sky-500/40 rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <Gamepad2 className="w-5 h-5 text-sky-400" aria-hidden="true" />
            <span className="text-[11px] font-semibold text-sky-300">Öncelikli Teslim</span>
          </div>
          <h2 className="text-sm font-bold text-white mt-3">Oyun Tasarımı Yükleme Ekranı</h2>
          <p className="text-xs text-slate-400 mt-1">
            Scratch, Python, HTML5 veya Unity oyununu sınıf ve şubenle öğretmen paneline gönder.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('exam-prep')}
          className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <BookOpen className="w-5 h-5 text-sky-400" aria-hidden="true" />
            <span className="text-[11px] font-mono text-slate-400">
              {dashboard.studyPdfs.length} PDF
            </span>
          </div>
          <h2 className="text-sm font-bold text-white mt-3">Sadece Bilişim Hazırlık</h2>
          <p className="text-xs text-slate-400 mt-1">
            Öğretmen PDF notlarını incele, ünite özeti çıkar ve bilişim sınavlarına hazırlan.
          </p>
        </button>

        <button
          type="button"
          onClick={() => onNavigate('projects')}
          className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 rounded-xl p-5 transition-colors"
        >
          <div className="flex items-center justify-between">
            <Sparkles className="w-5 h-5 text-sky-400" aria-hidden="true" />
            <span className="text-[11px] font-mono text-slate-400">
              {dashboard.projects.length} Taslak
            </span>
          </div>
          <h2 className="text-sm font-bold text-white mt-3">
            TEKNOFEST &amp; TÜBİTAK Proje Asistanı
          </h2>
          <p className="text-xs text-slate-400 mt-1">
            Proje fikrini gir, güncel kategori önerisi ve başvuru raporu taslağı oluştur.
          </p>
        </button>
      </section>

      {/* Portal Yayın & Rehber Sekmeleri: Projeler · Dergilerimiz · Kaynaklarımız */}
      <section aria-label="Projeler, Dergilerimiz ve Kaynaklarımız" className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <button
          type="button"
          onClick={() => onNavigate('portal-projeler')}
          className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-blue-950/70 border border-blue-800/70 flex items-center justify-center text-sky-400 shrink-0">
              <Award className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-white truncate">Projeler &amp; AI Rehberleri</h2>
              <p className="text-[11px] text-slate-400 truncate">
                Yapay Zekâ Rotası, Öğretmen Grubu &amp; Vitrin
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('dergilerimiz')}
          className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-amber-950/60 border border-amber-800/70 flex items-center justify-center text-amber-400 shrink-0">
              <BookOpen className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-white truncate">Dergilerimiz</h2>
              <p className="text-[11px] text-slate-400 truncate">1. Dergimiz &amp; 2. Dergimiz (Calaméo)</p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
        </button>

        <button
          type="button"
          onClick={() => onNavigate('kaynaklarimiz')}
          className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-xl p-4 flex items-center justify-between gap-3 transition-colors"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-emerald-950/60 border border-emerald-800/70 flex items-center justify-center text-emerald-400 shrink-0">
              <FolderOpen className="w-4 h-4" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 className="text-xs font-bold text-white truncate">Kaynaklarımız</h2>
              <p className="text-[11px] text-slate-400 truncate">
                60 &amp; 100 Yapay Zekâ Aracı, Arşiv, Web 2.0
              </p>
            </div>
          </div>
          <ArrowRight className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
        </button>
      </section>

      {/* Row 1: Günlük Görevlerim · Akademik & Sınav PDF · Teknolojik Duyurular & Mesajlar */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* 1. Günlük Görevlerim */}
        <div className="lg:col-span-5 bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Günlük Görevlerim</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5 tabular-nums">
                {completedTasksCount} / {dashboard.tasks.length} tamamlandı (%{taskProgressPct})
              </p>
            </div>
            <span className="text-xs font-mono text-sky-400 tabular-nums">%{taskProgressPct}</span>
          </div>

          {!studentProfile && user.role === 'teacher' && (
            <p className="text-xs text-sky-300 bg-[#0B1120] border border-slate-800 rounded-lg p-3">
              Öğretmen görünümündesiniz. Görev tamamlama işaretlemesi öğrenci hesaplarında aktiftir.
            </p>
          )}

          {dashboard.tasks.length === 0 ? (
            <p className="text-xs text-slate-400">Şu an atanmış görev bulunmuyor.</p>
          ) : (
            <ul className="space-y-2.5">
              {dashboard.tasks.slice(0, 5).map((task) => (
                <li
                  key={task.id}
                  className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg flex items-start justify-between gap-3"
                >
                  <button
                    type="button"
                    disabled={!studentProfile || togglingTaskId === task.id}
                    onClick={() => handleToggleTask(task.id)}
                    aria-label={`${task.title} görevini ${task.completed ? 'geri al' : 'tamamla'}`}
                    className="flex items-start gap-3 text-left flex-1 disabled:opacity-60"
                  >
                    {task.completed ? (
                      <CheckCircle2
                        className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <Circle
                        className="w-5 h-5 text-slate-500 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div>
                      <p
                        className={`text-sm font-semibold ${
                          task.completed ? 'line-through text-slate-500' : 'text-white'
                        }`}
                      >
                        {task.title}
                      </p>
                      <p className="text-xs text-slate-400 mt-0.5">{task.description}</p>
                      <p className="text-[11px] font-mono text-slate-500 mt-1">
                        {task.module} · Son tarih: {task.dueDate}
                      </p>
                    </div>
                  </button>
                  <span className="text-xs font-mono font-semibold text-sky-400 shrink-0 tabular-nums">
                    +{task.points}P
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 2. Akademik Gelişimim & Bilişim Hazırlık PDF Havuzu */}
        <div className="lg:col-span-4 space-y-6">
          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Akademik Gelişimim</span>
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('exam-prep')}
                className="text-xs font-semibold text-sky-400 hover:underline"
              >
                Bilişim Hazırlık
              </button>
            </div>
            <div className="space-y-3 text-xs">
              <div>
                <div className="flex justify-between text-slate-300 mb-1 tabular-nums">
                  <span>Görev Tamamlama İlerlemesi</span>
                  <span className="font-mono font-bold text-white">%{taskProgressPct}</span>
                </div>
                <div className="h-2 bg-[#0B1120] rounded-full overflow-hidden">
                  <div
                    className="h-full bg-blue-600 rounded-full"
                    style={{ width: `${taskProgressPct}%` }}
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => onNavigate('games')}
                  className="text-left p-3 bg-[#0B1120] hover:bg-[#162038] border border-slate-800 rounded-lg transition-colors"
                >
                  <p className="text-slate-400">Oyun Teslimi</p>
                  <p className="text-lg font-bold font-mono text-white tabular-nums mt-0.5">
                    {myGames.length}
                  </p>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('tyt-ayt')}
                  className="text-left p-3 bg-[#0B1120] hover:bg-[#162038] border border-slate-800 rounded-lg transition-colors"
                >
                  <p className="text-slate-400">TYT/AYT Deneme</p>
                  <p className="text-lg font-bold font-mono text-white tabular-nums mt-0.5">
                    {dashboard.exams.length}
                  </p>
                </button>
              </div>
            </div>
          </div>

          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileText className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Sınav Öncesi Bilişim PDF&apos;leri</span>
              </h2>
              <span className="text-xs font-mono font-bold text-sky-400">
                {dashboard.studyPdfs.length} Kaynak
              </span>
            </div>
            {dashboard.studyPdfs.length === 0 ? (
              <p className="text-xs text-slate-400">
                Öğretmen tarafından eklenen PDF kaynakları burada görünür.
              </p>
            ) : (
              <ul className="space-y-2">
                {dashboard.studyPdfs.slice(0, 3).map((pdf) => (
                  <li
                    key={pdf.id}
                    className="p-2.5 bg-[#0B1120] border border-slate-800 rounded-lg flex items-center justify-between gap-2 text-xs"
                  >
                    <span className="text-slate-200 font-medium truncate">{pdf.title}</span>
                    <a
                      href={pdf.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-sky-400 font-semibold hover:underline shrink-0"
                    >
                      Aç
                    </a>
                  </li>
                ))}
              </ul>
            )}
            <button
              type="button"
              onClick={() => onNavigate('exam-prep')}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:underline pt-1"
            >
              <span>Bilişim Hazırlık Çalışma Alanına Git</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* 3. Haftalık Teknolojik Duyurular & Öğretmen-Öğrenci Mesajları */}
        <div className="lg:col-span-3 space-y-6">
          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Bell className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Teknolojik Duyurular</span>
            </h2>
            {dashboard.announcements.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz duyuru yok.</p>
            ) : (
              <ul className="space-y-3">
                {dashboard.announcements.slice(0, 4).map((ann) => (
                  <li
                    key={ann.id}
                    className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg space-y-2"
                  >
                    {ann.imageUrl && (
                      <img
                        src={ann.imageUrl}
                        alt={ann.title}
                        referrerPolicy="no-referrer"
                        className="w-full h-28 object-cover rounded-md border border-slate-800"
                      />
                    )}
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">{ann.title}</span>
                      {ann.priority === 'Önemli' && (
                        <span className="text-[11px] font-semibold text-amber-400 shrink-0">
                          Önemli
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-400 leading-relaxed">{ann.content}</p>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
                      <span>
                        {ann.weekLabel ? `${ann.weekLabel} · ` : ''}
                        {ann.category || 'Teknolojik Duyuru'}
                      </span>
                      {ann.sourceUrl && (
                        <a
                          href={ann.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline font-sans font-semibold"
                        >
                          <span>{ann.sourceName || 'Kaynak'}</span>
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="pt-2 border-t border-slate-800 space-y-1 text-[11px]">
              <p className="font-semibold text-slate-400">Kaynakça:</p>
              <div className="flex flex-wrap gap-x-3 gap-y-1">
                {OFFICIAL_BIBLIOGRAPHY_SOURCES.map((src) => (
                  <a
                    key={src.id}
                    href={src.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-sky-400 hover:underline"
                  >
                    {src.organization}
                  </a>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Mail className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Öğretmen Mesajları &amp; İletişim</span>
            </h2>

            {!studentProfile && user.role === 'teacher' && (
              <p className="text-xs text-sky-300 bg-[#0B1120] border border-slate-800 rounded-lg p-3">
                Öğrencilere yeni mesaj yazmak veya yanıt vermek için Yönetici Paneli içindeki
                Mesajlar sekmesini kullanabilirsiniz.
              </p>
            )}

            {studentProfile && (
              <form onSubmit={handleSendMessageToTeacher} className="space-y-2 border-b border-slate-800 pb-4">
                <p className="text-[11px] font-semibold text-sky-400">
                  Reis Bedir Öğretmene Mesaj Gönder
                </p>
                <input
                  type="text"
                  required
                  placeholder="Konu (Örn. Oyun ödevim hk.)"
                  value={msgSubject}
                  onChange={(e) => setMsgSubject(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <textarea
                  rows={2}
                  required
                  placeholder="Mesajınızı yazın..."
                  value={msgBody}
                  onChange={(e) => setMsgBody(e.target.value)}
                  className="w-full px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                <button
                  type="submit"
                  disabled={sendingMsg}
                  className="w-full inline-flex items-center justify-center gap-1.5 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{sendingMsg ? 'Gönderiliyor...' : 'Öğretmene Gönder'}</span>
                </button>
              </form>
            )}

            {dashboard.messages.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz mesaj kaydınız yok.</p>
            ) : (
              <ul className="space-y-2.5">
                {dashboard.messages.slice(0, 4).map((msg) => {
                  const isFromStudent = msg.direction === 'student_to_teacher';
                  return (
                    <li
                      key={msg.id}
                      className={`p-3 rounded-lg border text-xs space-y-1 ${
                        isFromStudent
                          ? 'bg-[#0B1120] border-slate-700'
                          : msg.isRead
                            ? 'bg-[#0B1120] border-slate-800'
                            : 'bg-blue-950/30 border-blue-700/70'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-sky-400">
                          {isFromStudent ? 'Siz → Reis Bedir' : 'Reis Bedir → Siz'}
                        </span>
                        <span className="text-[10px] font-mono text-slate-500">
                          {new Date(msg.createdAt).toLocaleDateString('tr-TR')}
                        </span>
                      </div>
                      <p className="font-bold text-white">{msg.subject}</p>
                      <p className="text-slate-300 leading-relaxed">{msg.body}</p>
                      {!isFromStudent && !msg.isRead && studentProfile && (
                        <div className="pt-1">
                          <button
                            type="button"
                            disabled={markingMsgId === msg.id}
                            onClick={() => handleMarkMessageRead(msg.id)}
                            className="text-[11px] font-semibold text-sky-400 hover:underline disabled:opacity-50"
                          >
                            {markingMsgId === msg.id ? 'İşaretleniyor...' : 'Okundu İşaretle'}
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </div>
      </section>

      {/* Row 2: Priority Order — Son Yüklediğim Oyunlar · Devam Eden Projelerim · Son Sınav Sonuçlarım · Rozetler */}
      <section className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
        {/* 1. Son Yüklediğim Oyunlar (Prioritized) */}
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Gamepad2 className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Son Yüklediğim Oyunlar</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="text-xs font-semibold text-sky-400 hover:underline"
            >
              Oyun Yükle
            </button>
          </div>
          {myGames.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="text-xs text-sky-400 hover:underline"
            >
              Henüz oyun teslimi yok — İlk oyununu gönder →
            </button>
          ) : (
            <ul className="space-y-2.5">
              {myGames.map((gm) => (
                <li key={gm.id} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">{gm.gameTitle}</span>
                    <span className="text-[11px] font-semibold text-sky-400 shrink-0">
                      {gm.teacherStatus}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {gm.engine}
                    {gm.teacherScore !== null && gm.teacherScore !== undefined
                      ? ` · Puan: ${gm.teacherScore}/100`
                      : ''}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 2. Devam Eden Projelerim */}
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Award className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>TEKNOFEST &amp; TÜBİTAK</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs font-semibold text-sky-400 hover:underline"
            >
              Asistan
            </button>
          </div>
          {dashboard.projects.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate('projects')}
              className="text-xs text-sky-400 hover:underline"
            >
              Henüz proje taslağı yok — Proje başlat →
            </button>
          ) : (
            <ul className="space-y-2.5">
              {dashboard.projects.slice(0, 3).map((prj) => (
                <li key={prj.id} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-white line-clamp-1">
                      {prj.aiResult.projectTitle}
                    </p>
                    {prj.teacherScore !== null && prj.teacherScore !== undefined && (
                      <span className="text-[11px] font-mono font-bold text-emerald-400 shrink-0">
                        {prj.teacherScore}/100
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1">
                    {prj.targetInstitution} · {prj.gradeSection}
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 3. Son Sınav Sonuçlarım */}
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <LineChart className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>TYT / AYT Sonuçlarım</span>
            </h2>
            <button
              type="button"
              onClick={() => onNavigate('tyt-ayt')}
              className="text-xs font-semibold text-sky-400 hover:underline"
            >
              Analiz
            </button>
          </div>
          {dashboard.exams.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate('tyt-ayt')}
              className="text-xs text-sky-400 hover:underline"
            >
              Henüz deneme kaydı yok — İlk denemeni ekle →
            </button>
          ) : (
            <ul className="space-y-2.5">
              {dashboard.exams.slice(-3).reverse().map((ex) => (
                <li key={ex.id} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <p className="text-xs font-bold text-white">{ex.examName}</p>
                  <p className="text-xs font-mono text-sky-400 mt-1 tabular-nums">
                    {ex.examType} · {ex.totalNet.toFixed(2)} Net · {ex.estimatedScore.toFixed(1)}{' '}
                    Puan
                  </p>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* 4. Kazandığım Rozetler */}
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Medal className="w-4 h-4 text-amber-400" aria-hidden="true" />
              <span>Kazandığım Rozetler</span>
            </h2>
            <span className="text-xs font-mono text-slate-400 tabular-nums">
              {dashboard.badges.length}
            </span>
          </div>
          {dashboard.badges.length === 0 ? (
            <button
              type="button"
              onClick={() => onNavigate('games')}
              className="text-left text-xs text-sky-400 hover:underline"
            >
              Görevleri tamamlayıp oyun yükleyerek rozet kazan →
            </button>
          ) : (
            <ul className="space-y-2.5">
              {dashboard.badges.slice(0, 4).map((b) => (
                <li key={b.id} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-amber-300">{b.name}</span>
                    <span className="text-[11px] font-mono text-slate-400">
                      +{b.pointsReward}P
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-0.5">{b.description}</p>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
};
