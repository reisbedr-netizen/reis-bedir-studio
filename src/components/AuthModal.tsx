import React, { useEffect, useState } from 'react';
import {
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import type { AuthUserProfile, ClassRoom, StudentRecord } from '../types/portal.ts';
import { RB_LOGO_URL } from '../utils/sourceFeeds.ts';

export interface DirectAuthPayload {
  sessionToken: string;
  unlockToken?: string;
  user: AuthUserProfile;
  studentProfile: StudentRecord | null;
  classes: ClassRoom[];
}

interface AuthModalProps {
  isOpen: boolean;
  initialMode: 'student' | 'teacher';
  onClose: () => void;
  onDirectSessionSuccess: (payload: DirectAuthPayload) => Promise<void>;
  onGoogleSignIn: (mode: 'student' | 'teacher') => Promise<void>;
  onGoogleRedirectSignIn: () => Promise<void>;
  isGoogleBusy: boolean;
  googleError: string | null;
  isInsideIframe: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  onDirectSessionSuccess,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  isGoogleBusy,
  googleError,
  isInsideIframe,
}) => {
  const [mode, setMode] = useState<'student' | 'teacher'>(initialMode);

  // Student mail-only login state (no password field per user spec)
  const [studentEmail, setStudentEmail] = useState('');
  const [studentFullName, setStudentFullName] = useState('');
  const [studentBusy, setStudentBusy] = useState(false);
  const [studentError, setStudentError] = useState<string | null>(null);

  // Teacher passcode login/setup state
  const [teacherStatusLoading, setTeacherStatusLoading] = useState(false);
  const [teacherHasPasscode, setTeacherHasPasscode] = useState(true);
  const [teacherHint, setTeacherHint] = useState('reisbedr@gmail.com');
  const [teacherPasscode, setTeacherPasscode] = useState('');
  const [setupPasscode, setSetupPasscode] = useState('');
  const [setupConfirm, setSetupConfirm] = useState('');
  const [teacherBusy, setTeacherBusy] = useState(false);
  const [teacherError, setTeacherError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setMode(initialMode);
    setStudentError(null);
    setTeacherError(null);
  }, [isOpen, initialMode]);

  useEffect(() => {
    if (!isOpen || mode !== 'teacher') return;
    let active = true;
    setTeacherStatusLoading(true);
    fetch('/api/auth/teacher-status')
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        setTeacherHasPasscode(Boolean(data?.hasPasscode));
        if (typeof data?.teacherEmailHint === 'string') {
          setTeacherHint(data.teacherEmailHint);
        }
      })
      .catch(() => {
        if (active) setTeacherHasPasscode(true);
      })
      .finally(() => {
        if (active) setTeacherStatusLoading(false);
      });
    return () => {
      active = false;
    };
  }, [isOpen, mode]);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleStudentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStudentError(null);
    const trimmedEmail = studentEmail.trim();
    if (!trimmedEmail) {
      setStudentError('Lütfen okul veya kişisel mail adresinizi yazın.');
      return;
    }

    setStudentBusy(true);
    try {
      const res = await fetch('/api/auth/student-mail-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: trimmedEmail,
          fullName: studentFullName.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStudentError(data.error || 'Mail hesabıyla giriş yapılamadı.');
        return;
      }
      await onDirectSessionSuccess(data as DirectAuthPayload);
    } catch {
      setStudentError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setStudentBusy(false);
    }
  };

  const handleTeacherLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError(null);
    if (!teacherPasscode.trim()) {
      setTeacherError('Lütfen öğretmen paneli şifrenizi girin.');
      return;
    }

    setTeacherBusy(true);
    try {
      const res = await fetch('/api/auth/teacher-login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: teacherPasscode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTeacherError(data.error || 'Öğretmen girişi başarısız.');
        return;
      }
      setTeacherPasscode('');
      await onDirectSessionSuccess(data as DirectAuthPayload);
    } catch {
      setTeacherError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setTeacherBusy(false);
    }
  };

  const handleTeacherSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setTeacherError(null);
    if (setupPasscode.trim().length < 4) {
      setTeacherError('Öğretmen şifresi en az 4 karakter olmalıdır.');
      return;
    }
    if (setupPasscode.trim() !== setupConfirm.trim()) {
      setTeacherError('Şifreler birbiriyle eşleşmiyor.');
      return;
    }

    setTeacherBusy(true);
    try {
      const res = await fetch('/api/auth/teacher-setup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ passcode: setupPasscode }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setTeacherError(data.error || 'Şifre kaydedilemedi.');
        return;
      }
      setSetupPasscode('');
      setSetupConfirm('');
      await onDirectSessionSuccess(data as DirectAuthPayload);
    } catch {
      setTeacherError('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setTeacherBusy(false);
    }
  };

  const activeError = mode === 'student' ? studentError || googleError : teacherError || googleError;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm"
    >
      <div className="bg-[#111A2E] border border-slate-700 rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-[#0B1120] border-b border-slate-800 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-8 h-8 rounded-lg bg-white p-0.5 border border-slate-700 flex items-center justify-center overflow-hidden shrink-0">
              <img src={RB_LOGO_URL} alt="Reis B Studio" className="w-full h-full object-contain" />
            </span>
            <div>
              <h2 id="auth-modal-title" className="text-sm font-bold text-white">
                Reis B Studio Giriş
              </h2>
              <p className="text-[11px] text-sky-400">Siirt / Kurtalan · Bilişim Portalı</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Giriş penceresini kapat"
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white hover:bg-slate-800 rounded-lg transition-colors"
          >
            <X className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Mode Switcher */}
        <div className="px-6 pt-5">
          <div className="grid grid-cols-2 gap-1.5 p-1 bg-[#0B1120] border border-slate-800 rounded-xl">
            <button
              type="button"
              onClick={() => {
                setMode('student');
                setTeacherError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'student'
                  ? 'bg-blue-600 text-white'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Mail className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Mail ile Giriş</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('teacher');
                setStudentError(null);
              }}
              className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition-colors ${
                mode === 'teacher'
                  ? 'bg-sky-500 text-slate-950'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Öğretmen Girişi</span>
            </button>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {activeError && (
            <div
              role="alert"
              className="p-3 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs rounded-xl leading-relaxed"
            >
              {activeError}
            </div>
          )}

          {mode === 'student' ? (
            <>
              <form onSubmit={handleStudentSubmit} className="space-y-3.5">
                <p className="text-xs text-slate-300 leading-relaxed">
                  Mail adresinizle hemen oturum açın; ödev, oyun ve TEKNOFEST/TÜBİTAK proje
                  taslaklarınızı öğretmen paneline gönderin.
                </p>

                <div>
                  <label htmlFor="auth-student-email" className="block text-xs font-medium text-slate-300 mb-1">
                    Öğrenci Mail Adresi *
                  </label>
                  <div className="relative">
                    <Mail
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-student-email"
                      type="email"
                      required
                      autoFocus
                      value={studentEmail}
                      onChange={(e) => setStudentEmail(e.target.value)}
                      placeholder="ad.soyad@gmail.com"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                </div>

                <div>
                  <label htmlFor="auth-student-name" className="block text-xs font-medium text-slate-300 mb-1">
                    Ad Soyad (İlk girişte önerilir)
                  </label>
                  <div className="relative">
                    <User
                      className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="auth-student-name"
                      type="text"
                      value={studentFullName}
                      onChange={(e) => setStudentFullName(e.target.value)}
                      placeholder="Örn. Elif Demir"
                      className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={studentBusy || isGoogleBusy}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
                >
                  {studentBusy ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                      <span>Giriş Yapılıyor...</span>
                    </>
                  ) : (
                    <>
                      <LogIn className="w-4 h-4" aria-hidden="true" />
                      <span>Mail Hesabıyla Giriş Yap</span>
                    </>
                  )}
                </button>
              </form>

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-800" />
                <span className="shrink mx-3 text-[11px] text-slate-500">veya Google hesabı</span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isGoogleBusy || studentBusy}
                  onClick={() => onGoogleSignIn('student')}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0B1120] hover:bg-slate-800 border border-slate-700 disabled:opacity-60 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
                >
                  {isGoogleBusy ? (
                    <>
                      <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                      <span>Google Penceresi Açılıyor...</span>
                    </>
                  ) : (
                    <>
                      <ExternalLink className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                      <span>Google Mail Hesabıyla Bağlan</span>
                    </>
                  )}
                </button>

                {!isInsideIframe && (
                  <button
                    type="button"
                    disabled={isGoogleBusy || studentBusy}
                    onClick={onGoogleRedirectSignIn}
                    className="w-full text-center text-[11px] text-sky-400 hover:underline py-1"
                  >
                    Açılır pencere engellenirse aynı sekmede Google ile devam et
                  </button>
                )}
              </div>
            </>
          ) : (
            <>
              <div className="p-3 bg-[#0B1120] border border-slate-800 rounded-xl flex items-center gap-3">
                <KeyRound className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                <div className="text-xs">
                  <p className="font-semibold text-white">Reis Bedir Öğretmen Hesabı</p>
                  <p className="text-[11px] font-mono text-sky-400">{teacherHint}</p>
                </div>
              </div>

              {teacherStatusLoading ? (
                <div className="py-6 flex items-center justify-center gap-2 text-xs text-slate-400">
                  <Loader2 className="w-4 h-4 animate-spin text-sky-400" aria-hidden="true" />
                  <span>Öğretmen giriş durumu kontrol ediliyor...</span>
                </div>
              ) : teacherHasPasscode ? (
                <form onSubmit={handleTeacherLogin} className="space-y-3.5">
                  <div>
                    <label htmlFor="auth-teacher-passcode" className="block text-xs font-medium text-slate-300 mb-1">
                      Öğretmen Paneli Şifresi *
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        id="auth-teacher-passcode"
                        type="password"
                        required
                        autoFocus
                        value={teacherPasscode}
                        onChange={(e) => setTeacherPasscode(e.target.value)}
                        placeholder="Belirlediğiniz öğretmen şifresini girin"
                        className="w-full pl-9 pr-3 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-xl text-white"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={teacherBusy || isGoogleBusy}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-xl transition-colors"
                  >
                    {teacherBusy ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                        <span>Doğrulanıyor...</span>
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                        <span>Öğretmen Paneline Giriş Yap</span>
                      </>
                    )}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleTeacherSetup} className="space-y-3.5">
                  <p className="text-xs text-amber-200 bg-amber-950/40 border border-amber-700/60 p-3 rounded-xl">
                    İlk kez öğretmen girişi yapılıyor. Yönetici paneli için kendi şifrenizi belirleyin.
                  </p>
                  <div>
                    <label htmlFor="auth-teacher-setup-1" className="block text-xs font-medium text-slate-300 mb-1">
                      Yeni Öğretmen Şifresi *
                    </label>
                    <input
                      id="auth-teacher-setup-1"
                      type="password"
                      required
                      value={setupPasscode}
                      onChange={(e) => setSetupPasscode(e.target.value)}
                      placeholder="En az 4 karakter"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                  <div>
                    <label htmlFor="auth-teacher-setup-2" className="block text-xs font-medium text-slate-300 mb-1">
                      Şifre Tekrar *
                    </label>
                    <input
                      id="auth-teacher-setup-2"
                      type="password"
                      required
                      value={setupConfirm}
                      onChange={(e) => setSetupConfirm(e.target.value)}
                      placeholder="Şifreyi tekrar yazın"
                      className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-xl text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={teacherBusy || isGoogleBusy}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-sky-500 hover:bg-sky-400 disabled:opacity-60 text-slate-950 text-sm font-semibold rounded-xl transition-colors"
                  >
                    {teacherBusy ? 'Kaydediliyor...' : 'Şifreyi Belirle ve Giriş Yap'}
                  </button>
                </form>
              )}

              <div className="relative flex items-center py-1">
                <div className="flex-grow border-t border-slate-800" />
                <span className="shrink mx-3 text-[11px] text-slate-500">veya Google hesabı</span>
                <div className="flex-grow border-t border-slate-800" />
              </div>

              <button
                type="button"
                disabled={isGoogleBusy || teacherBusy}
                onClick={() => onGoogleSignIn('teacher')}
                className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0B1120] hover:bg-slate-800 border border-slate-700 disabled:opacity-60 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                <span>Google ({teacherHint}) ile Bağlan</span>
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
