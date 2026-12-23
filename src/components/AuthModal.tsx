import React, { useEffect, useRef, useState } from 'react';
import {
  ExternalLink,
  KeyRound,
  Loader2,
  Lock,
  LogIn,
  Mail,
  ShieldCheck,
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
  onClearGoogleError?: () => void;
  onDirectSessionSuccess: (payload: DirectAuthPayload) => Promise<void>;
  onGoogleSignIn: (mode: 'student' | 'teacher') => Promise<void>;
  onGoogleRedirectSignIn: (mode?: 'student' | 'teacher') => Promise<void>;
  isGoogleBusy: boolean;
  googleError: string | null;
  isPopupBlockedError?: boolean;
  isInsideIframe: boolean;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode,
  onClose,
  onClearGoogleError,
  onDirectSessionSuccess,
  onGoogleSignIn,
  onGoogleRedirectSignIn,
  isGoogleBusy,
  googleError,
  isPopupBlockedError = false,
  isInsideIframe,
}) => {
  const mode = initialMode;
  const teacherPasscodeInputRef = useRef<HTMLInputElement | null>(null);
  const currentAppUrl = typeof window !== 'undefined' ? window.location.href : '/';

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

  const activeError = mode === 'student' ? googleError : teacherError || googleError;
  const isRecoverablePopupError = isPopupBlockedError && (mode === 'student' || !teacherError);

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
                {mode === 'student' ? 'Mail ile Giriş' : 'Öğretmen Girişi'}
              </h2>
              <p className="text-[11px] text-sky-400">
                {mode === 'student'
                  ? 'Google (Gmail) Hesabı ile Bağlan'
                  : 'Reis Bedir · Yönetici Paneli'}
              </p>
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

        <div className="p-6 space-y-5">
          {activeError && (
            <div
              role="alert"
              className={`p-3.5 rounded-xl text-xs leading-relaxed space-y-3 border ${
                isRecoverablePopupError
                  ? 'bg-amber-950/50 border-amber-700/80 text-amber-100'
                  : 'bg-rose-950/60 border-rose-700 text-rose-200'
              }`}
            >
              <p>
                {isRecoverablePopupError
                  ? isInsideIframe
                    ? 'Bu gömülü önizleme penceresinde tarayıcı Google açılır penceresini engelledi. Yeni sekmede açarak Google hesabınızla hemen giriş yapabilirsiniz:'
                    : 'Tarayıcınız Google açılır penceresini engelledi. Açılır pencere olmadan aynı sekmede Google hesabınızla devam edebilirsiniz:'
                  : activeError}
              </p>

              {isRecoverablePopupError && (
                <div className="flex flex-col gap-2">
                  {mode === 'teacher' && (
                    <button
                      type="button"
                      onClick={() => {
                        onClearGoogleError?.();
                        teacherPasscodeInputRef.current?.focus();
                      }}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-sky-500 hover:bg-sky-400 text-slate-950 text-xs font-semibold rounded-lg transition-colors"
                    >
                      <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Öğretmen Şifresiyle Giriş Yap</span>
                    </button>
                  )}

                  {!isInsideIframe ? (
                    <button
                      type="button"
                      disabled={isGoogleBusy}
                      onClick={() => onGoogleRedirectSignIn(mode)}
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Aynı Sekmede Google ile Devam Et</span>
                    </button>
                  ) : (
                    <a
                      href={currentAppUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="w-full inline-flex items-center justify-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Yeni Sekmede Aç ve Google ile Giriş Yap</span>
                    </a>
                  )}
                </div>
              )}
            </div>
          )}

          {mode === 'student' ? (
            <div className="space-y-4">
              <div className="p-4 bg-[#0B1120] border border-slate-800 rounded-xl flex items-start gap-3">
                <Mail className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                <p className="text-xs text-slate-300 leading-relaxed">
                  Google (Gmail) hesabınızla giriş yaparak uygulama teslimi, ödev ve
                  TEKNOFEST / TÜBİTAK proje başvurularınızı hemen gönderebilirsiniz.
                </p>
              </div>

              <button
                type="button"
                disabled={isGoogleBusy}
                onClick={() => onGoogleSignIn('student')}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                {isGoogleBusy ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Google ile Bağlanılıyor...</span>
                  </>
                ) : (
                  <>
                    <LogIn className="w-4 h-4" aria-hidden="true" />
                    <span>Google Hesabı ile Giriş Yap</span>
                  </>
                )}
              </button>

              {!isInsideIframe ? (
                <button
                  type="button"
                  disabled={isGoogleBusy}
                  onClick={() => onGoogleRedirectSignIn('student')}
                  className="w-full text-center text-[11px] text-sky-400 hover:underline py-1"
                >
                  Açılır pencere olmadan aynı sekmede Google ile devam et
                </button>
              ) : (
                <a
                  href={currentAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="block w-full text-center text-[11px] text-sky-400 hover:underline py-1"
                >
                  Açılır pencere engellenirse yeni sekmede açıp Google ile giriş yap
                </a>
              )}
            </div>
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
                    <label
                      htmlFor="auth-teacher-passcode"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
                      Öğretmen Paneli Şifresi *
                    </label>
                    <div className="relative">
                      <Lock
                        className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                        aria-hidden="true"
                      />
                      <input
                        ref={teacherPasscodeInputRef}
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
                    <label
                      htmlFor="auth-teacher-setup-1"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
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
                    <label
                      htmlFor="auth-teacher-setup-2"
                      className="block text-xs font-medium text-slate-300 mb-1"
                    >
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

              <div className="space-y-2">
                <button
                  type="button"
                  disabled={isGoogleBusy || teacherBusy}
                  onClick={() => onGoogleSignIn('teacher')}
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 bg-[#0B1120] hover:bg-slate-800 border border-slate-700 disabled:opacity-60 text-slate-200 text-xs font-semibold rounded-xl transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  <span>Google ({teacherHint}) ile Bağlan</span>
                </button>

                {!isInsideIframe ? (
                  <button
                    type="button"
                    disabled={isGoogleBusy || teacherBusy}
                    onClick={() => onGoogleRedirectSignIn('teacher')}
                    className="w-full text-center text-[11px] text-sky-400 hover:underline py-1"
                  >
                    Açılır pencere olmadan aynı sekmede Google ile devam et
                  </button>
                ) : (
                  <a
                    href={currentAppUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="block w-full text-center text-[11px] text-sky-400 hover:underline py-1"
                  >
                    Açılır pencere engellenirse yeni sekmede açıp Google ile giriş yap
                  </a>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
