import React, { useEffect, useState } from 'react';
import { Clock, Medal, Save, ShieldCheck, UserCheck } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  AuditLogItem,
  AuthUserProfile,
  BadgeItem,
  StudentRecord,
  WorkspaceTab,
} from '../types/portal.ts';
import {
  normalizeSectionForGrade,
  SECTION_LETTER_OPTIONS,
} from '../utils/classCategorization.ts';

interface StudentProfileViewProps {
  user: AuthUserProfile;
  studentProfile: StudentRecord | null;
  badges: BadgeItem[];
  recentLogs: AuditLogItem[];
  onSaved: (profile: StudentRecord) => void;
  onNavigate?: (tab: WorkspaceTab) => void;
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

export const StudentProfileView: React.FC<StudentProfileViewProps> = ({
  user,
  studentProfile,
  badges,
  recentLogs,
  onSaved,
  onNavigate,
}) => {
  const nameParts = user.fullName.trim().split(/\s+/);
  const [firstName, setFirstName] = useState(studentProfile?.firstName || nameParts[0] || '');
  const [lastName, setLastName] = useState(
    studentProfile?.lastName || nameParts.slice(1).join(' ') || '',
  );
  const [grade, setGrade] = useState(studentProfile?.grade || '10. Sınıf');
  const [section, setSection] = useState(studentProfile?.section || 'A');
  const [branch, setBranch] = useState(studentProfile?.branch || 'Bilişim Teknolojileri');
  const [studentNumber, setStudentNumber] = useState(studentProfile?.studentNumber || '');
  const [englishLevel, setEnglishLevel] = useState(studentProfile?.englishLevel || 'B1');
  const [bio, setBio] = useState(studentProfile?.bio || '');

  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    if (!studentProfile) return;
    setFirstName(studentProfile.firstName);
    setLastName(studentProfile.lastName);
    setGrade(studentProfile.grade);
    setSection(studentProfile.section);
    setBranch(studentProfile.branch);
    setStudentNumber(studentProfile.studentNumber || '');
    setEnglishLevel(studentProfile.englishLevel || 'B1');
    setBio(studentProfile.bio || '');
  }, [studentProfile]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);
    if (!firstName.trim() || !lastName.trim() || !section.trim()) {
      setFeedback({ type: 'error', text: 'Ad, soyad ve şube alanları zorunludur.' });
      return;
    }

    setSaving(true);
    try {
      const cleanSection = normalizeSectionForGrade(grade, section);
      const res = await authFetch('/api/student/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          firstName,
          lastName,
          grade,
          section: cleanSection,
          branch,
          studentNumber,
          englishLevel,
          bio,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFeedback({ type: 'error', text: data.error || 'Profil güncellenemedi.' });
        return;
      }
      onSaved(data.studentProfile as StudentRecord);
      setFeedback({ type: 'success', text: 'Profil bilgileriniz başarıyla güncellendi.' });
    } catch {
      setFeedback({ type: 'error', text: 'Sunucu bağlantısı kurulamadı.' });
    } finally {
      setSaving(false);
    }
  };

  const isTeacherAccount = user.role === 'teacher' && !studentProfile;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
          Hesap · Gelişim Özeti · İşlem Geçmişi
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
          {isTeacherAccount
            ? 'Öğretmen Hesap Özeti ve Sistem Günlüğü'
            : 'Öğrenci Profilim ve Akademik Geçmiş'}
        </h1>
        <p className="text-sm text-slate-400 mt-1">
          E-posta: <span className="font-mono text-slate-200">{user.email}</span> · Son giriş:{' '}
          <span className="font-mono text-slate-200">
            {new Date(user.lastLoginAt).toLocaleString('tr-TR')}
          </span>
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {isTeacherAccount ? (
          <div className="lg:col-span-6 bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <ShieldCheck className="w-5 h-5 text-sky-400" aria-hidden="true" />
              <span>Öğretmen / Yönetici Hesap Bilgileri</span>
            </h2>
            <div className="space-y-2.5 text-sm text-slate-300">
              <p>
                <span className="text-slate-400">Ad Soyad:</span>{' '}
                <strong className="text-white">{user.fullName}</strong>
              </p>
              <p>
                <span className="text-slate-400">Yetki Rolü:</span>{' '}
                <strong className="text-sky-400">Öğretmen / Platform Yöneticisi</strong>
              </p>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                Bu hesap tüm sınıf listelerini, öğrenci gelişim raporlarını, yarışma taslaklarını
                ve oyun teslimlerini yönetme yetkisine sahiptir.
              </p>
            </div>
            {onNavigate && (
              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => onNavigate('admin')}
                  className="px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                >
                  Yönetici Paneline Git
                </button>
                <button
                  type="button"
                  onClick={() => onNavigate('games')}
                  className="px-4 py-2.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg"
                >
                  Oyun Listelerini İncele
                </button>
              </div>
            )}
          </div>
        ) : (
          <form
            onSubmit={handleSave}
            className="lg:col-span-6 bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <UserCheck className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Kişisel ve Sınıf Bilgileri</span>
            </h2>

            {feedback && (
              <div
                role="alert"
                className={`p-3 rounded-lg border text-xs font-medium ${
                  feedback.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                    : 'bg-rose-950/60 border-rose-700 text-rose-200'
                }`}
              >
                {feedback.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="prof-first" className="block text-xs font-medium text-slate-300 mb-1">
                  Ad
                </label>
                <input
                  id="prof-first"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div>
                <label htmlFor="prof-last" className="block text-xs font-medium text-slate-300 mb-1">
                  Soyad
                </label>
                <input
                  id="prof-last"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  className="w-full px-3.5 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="prof-grade" className="block text-xs font-medium text-slate-300 mb-1">
                  Sınıf
                </label>
                <select
                  id="prof-grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {GRADES.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="prof-sec" className="block text-xs font-medium text-slate-300 mb-1">
                  Şube
                </label>
                <input
                  id="prof-sec"
                  type="text"
                  list="prof-section-list"
                  maxLength={5}
                  value={section}
                  onChange={(e) => setSection(e.target.value.toUpperCase())}
                  placeholder="A, B, C..."
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white uppercase"
                />
                <datalist id="prof-section-list">
                  {SECTION_LETTER_OPTIONS.map((letter) => (
                    <option key={letter} value={letter} />
                  ))}
                </datalist>
              </div>
              <div>
                <label htmlFor="prof-num" className="block text-xs font-medium text-slate-300 mb-1">
                  Okul No
                </label>
                <input
                  id="prof-num"
                  type="text"
                  value={studentNumber}
                  onChange={(e) => setStudentNumber(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
            </div>

            <div>
              <label htmlFor="prof-branch" className="block text-xs font-medium text-slate-300 mb-1">
                Branş / Alan
              </label>
              <select
                id="prof-branch"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              >
                {BRANCHES.map((b) => (
                  <option key={b} value={b}>
                    {b}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="prof-bio" className="block text-xs font-medium text-slate-300 mb-1">
                İlgi Alanları ve Hedefler
              </label>
              <textarea
                id="prof-bio"
                rows={3}
                value={bio}
                onChange={(e) => setBio(e.target.value)}
                placeholder="Örn. Python oyun geliştirme ve TEKNOFEST yapay zeka kategorisine hazırlanıyorum..."
                className="w-full px-3.5 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
              >
                <Save className="w-4 h-4" aria-hidden="true" />
                <span>{saving ? 'Kaydediliyor...' : 'Bilgileri Kaydet'}</span>
              </button>
            </div>
          </form>
        )}

        {/* Right: Badges + Timestamped Activity History */}
        <div className="lg:col-span-6 space-y-6">
          {!isTeacherAccount && (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
              <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
                <Medal className="w-4 h-4 text-amber-400" aria-hidden="true" />
                <span>Rozetler ve Puan Durumu</span>
              </h2>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <p className="text-slate-400">Akademik Puan</p>
                  <p className="text-xl font-bold font-mono text-sky-400 tabular-nums mt-0.5">
                    {studentProfile?.academicPoints ?? 0}
                  </p>
                </div>
                <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg">
                  <p className="text-slate-400">Kazanılan Rozetler</p>
                  <p className="text-xl font-bold font-mono text-amber-400 tabular-nums mt-0.5">
                    {badges.length}
                  </p>
                </div>
              </div>
              {badges.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {badges.map((b) => (
                    <div key={b.id} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                      <p className="text-xs font-bold text-amber-300">{b.name}</p>
                      <p className="text-[11px] text-slate-400 mt-0.5">{b.description}</p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2 border-b border-slate-800 pb-3">
              <Clock className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Tarih ve Saat Bilgili İşlem Geçmişi</span>
            </h2>
            {recentLogs.length === 0 ? (
              <p className="text-xs text-slate-400">Henüz kayıtlı işlem geçmişi yok.</p>
            ) : (
              <ul className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {recentLogs.map((log) => (
                  <li
                    key={log.id}
                    className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg text-xs flex flex-col gap-1"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-semibold text-sky-400">{log.action}</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {new Date(log.createdAt).toLocaleString('tr-TR')}
                      </span>
                    </div>
                    {log.details && <p className="text-slate-300">{log.details}</p>}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
