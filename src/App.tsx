import React, { useCallback, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, type User as FirebaseUser } from 'firebase/auth';
import {
  ArrowRight,
  ChevronDown,
  ExternalLink,
  Loader2,
  Lock,
  LogIn,
  LogOut,
  Menu,
  RefreshCw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { AuthModal, type DirectAuthPayload } from './components/AuthModal.tsx';
import { ExamPrepWorkspace } from './components/ExamPrepWorkspace.tsx';
import { GameSubmissionWorkspace } from './components/GameSubmissionWorkspace.tsx';
import { LoginPortal } from './components/LoginPortal.tsx';
import {
  DergilerimizSection,
  KaynaklarimizSection,
  ProjelerShowcaseSection,
  type PublicProjectShowcase,
} from './components/PortalShowcaseViews.tsx';
import { StudentDashboard } from './components/StudentDashboard.tsx';
import { StudentOnboardingModal } from './components/StudentOnboardingModal.tsx';
import { StudentProfileView } from './components/StudentProfileView.tsx';
import { TeacherAdminPanel } from './components/TeacherAdminPanel.tsx';
import { TeknofestAssistantWorkspace } from './components/TeknofestAssistantWorkspace.tsx';
import { TytAytWorkspace } from './components/TytAytWorkspace.tsx';
import {
  auth,
  authFetch,
  getAppSessionToken,
  logOut,
  readGoogleRedirectResult,
  setAppSessionToken,
  signInWithGoogle,
  signInWithGoogleRedirect,
} from './lib/firebase.ts';
import type {
  AnnouncementItem,
  AuthUserProfile,
  ClassRoom,
  DashboardPayload,
  PublicPageId,
  SiteCmsSettings,
  StudentRecord,
  WorkspaceTab,
} from './types/portal.ts';
import {
  DEFAULT_SITE_CMS_SETTINGS,
  buildPageSeoMetadata,
} from './utils/appointmentAndSeo.ts';
import { formatFirebaseLoginError, isPopupFallbackError } from './utils/authErrorMessages.ts';
import {
  OFFICIAL_BIBLIOGRAPHY_SOURCES,
  PUBLIC_DROPDOWN_MENUS,
  RB_LOGO_URL,
} from './utils/sourceFeeds.ts';

const PENDING_GOOGLE_AUTH_KEY = 'rbs_pending_google_auth';

type StoredPendingGoogleAuth = {
  mode: 'student' | 'teacher';
  pending?: { tab: WorkspaceTab; subView?: 'submit' | 'teacher' } | null;
};

function savePendingGoogleAuth(payload: StoredPendingGoogleAuth) {
  try {
    window.sessionStorage.setItem(PENDING_GOOGLE_AUTH_KEY, JSON.stringify(payload));
  } catch {
    // Ignore storage restriction errors
  }
}

function consumePendingGoogleAuth(): StoredPendingGoogleAuth | null {
  try {
    const raw = window.sessionStorage.getItem(PENDING_GOOGLE_AUTH_KEY);
    if (!raw) return null;
    window.sessionStorage.removeItem(PENDING_GOOGLE_AUTH_KEY);
    const parsed = JSON.parse(raw) as StoredPendingGoogleAuth;
    if (parsed && (parsed.mode === 'student' || parsed.mode === 'teacher')) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

type ExternalDropdownId = 'projeler' | 'dergilerimiz' | 'kaynaklarimiz';
type PublicDropdownId = ExternalDropdownId | 'uygulamalar';

const UYGULAMALAR_DROPDOWN_ACTIONS: Array<{
  id: string;
  label: string;
  description: string;
  badge: string;
  targetTab: WorkspaceTab;
  subView?: 'submit' | 'teacher';
}> = [
  {
    id: 'app-design-submit',
    label: 'Oyun ve Uygulama Tasarımı Teslim',
    description: 'Oyun ve uygulama dosyalarını veya bağlantılarını sınıfına teslim et.',
    badge: 'Oyun & Uygulama',
    targetTab: 'games',
    subView: 'submit',
  },
  {
    id: 'tubitak-teknofest-submit',
    label: 'TÜBİTAK ve Teknofest Proje Teslim',
    description: 'TÜBİTAK ve TEKNOFEST proje taslağını oluştur ve öğretmenine teslim et.',
    badge: 'Proje Teslim',
    targetTab: 'projects',
  },
];

const STUDENT_NAV_ITEMS: Array<{
  key: string;
  id?: WorkspaceTab;
  label: string;
  dropdownId?: PublicDropdownId;
  dropdownOnly?: boolean;
}> = [
  { key: 'dashboard', id: 'dashboard', label: 'Sayfam' },
  {
    key: 'uygulamalar',
    label: 'Uygulama Teslim',
    dropdownId: 'uygulamalar',
    dropdownOnly: true,
  },
  { key: 'exam-prep', id: 'exam-prep', label: 'Bilişim Hazırlık' },
  { key: 'tyt-ayt', id: 'tyt-ayt', label: 'TYT / AYT' },
  {
    key: 'portal-projeler',
    id: 'portal-projeler',
    label: 'Projeler',
    dropdownId: 'projeler',
    dropdownOnly: true,
  },
  {
    key: 'dergilerimiz',
    id: 'dergilerimiz',
    label: 'Dergilerimiz',
    dropdownId: 'dergilerimiz',
  },
  {
    key: 'kaynaklarimiz',
    id: 'kaynaklarimiz',
    label: 'Kaynaklarımız',
    dropdownId: 'kaynaklarimiz',
  },
  { key: 'profile', id: 'profile', label: 'Profilim' },
];

const PUBLIC_NAV_SECTIONS: Array<{ id: PublicPageId; label: string }> = [
  { id: 'ana-sayfa', label: 'Ana Sayfa' },
  { id: 'duyurular', label: 'Duyurular' },
  { id: 'projeler', label: 'Projeler' },
  { id: 'dergilerimiz', label: 'Dergilerimiz' },
  { id: 'kaynaklarimiz', label: 'Kaynaklarımız' },
  { id: 'uygulamalar', label: 'Uygulama Teslim' },
  { id: 'iletisim', label: 'İletişim' },
];

function isExternalDropdownId(id: PublicPageId): id is ExternalDropdownId {
  return id === 'projeler' || id === 'dergilerimiz' || id === 'kaynaklarimiz';
}

function isPublicDropdownId(id: PublicPageId): id is PublicDropdownId {
  return isExternalDropdownId(id) || id === 'uygulamalar';
}

function isDropdownOnlyId(id: PublicPageId): boolean {
  return id === 'projeler' || id === 'uygulamalar';
}

function resolveHashToPublicPage(): PublicPageId {
  if (typeof window === 'undefined') return 'ana-sayfa';
  const raw = window.location.hash.replace(/^#\/?/, '').trim();
  const validIds: PublicPageId[] = [
    'ana-sayfa',
    'duyurular',
    'projeler',
    'dergilerimiz',
    'kaynaklarimiz',
    'uygulamalar',
    'iletisim',
  ];
  return validIds.includes(raw as PublicPageId) ? (raw as PublicPageId) : 'ana-sayfa';
}

const EMPTY_SHOWCASE: PublicProjectShowcase = {
  games: [],
  projects: [],
};

const EMPTY_DASHBOARD: DashboardPayload = {
  announcements: [],
  tasks: [],
  badges: [],
  messages: [],
  games: [],
  projects: [],
  exams: [],
  studyPdfs: [],
  leaderboard: [],
  recentLogs: [],
};

export default function App() {
  const [fbUser, setFbUser] = useState<FirebaseUser | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);
  const [isPopupBlockedError, setIsPopupBlockedError] = useState(false);

  const [dbUser, setDbUser] = useState<AuthUserProfile | null>(null);
  const [studentProfile, setStudentProfile] = useState<StudentRecord | null>(null);
  const [classes, setClasses] = useState<ClassRoom[]>([]);
  const [dashboard, setDashboard] = useState<DashboardPayload>(EMPTY_DASHBOARD);
  const [dataLoading, setDataLoading] = useState(false);
  const [dashboardError, setDashboardError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('dashboard');
  const [gamesSubView, setGamesSubView] = useState<'submit' | 'teacher'>('submit');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activePublicSection, setActivePublicSection] = useState<PublicPageId>(
    resolveHashToPublicPage,
  );
  const [teacherUnlockToken, setTeacherUnlockToken] = useState<string | null>(null);
  const [mapsQuotaExceeded, setMapsQuotaExceeded] = useState(false);
  const [signInTakingLong, setSignInTakingLong] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'student' | 'teacher'>('student');
  const [openDropdownId, setOpenDropdownId] = useState<PublicDropdownId | null>(null);
  const [mobileSubmenuId, setMobileSubmenuId] = useState<PublicDropdownId | null>(null);

  const hydratingPromiseRef = useRef<Promise<AuthUserProfile | null> | null>(null);
  const pendingTabRef = useRef<{ tab: WorkspaceTab; subView?: 'submit' | 'teacher' } | null>(null);
  const signInAttemptRef = useRef(0);
  const dropdownCloseTimerRef = useRef<number | null>(null);
  const headerRef = useRef<HTMLElement | null>(null);

  const [publicCounts, setPublicCounts] = useState({
    classCount: 0,
    studentCount: 0,
    gameCount: 0,
    projectCount: 0,
    examCount: 0,
  });
  const [publicAnnouncements, setPublicAnnouncements] = useState<AnnouncementItem[]>([]);
  const [publicShowcase, setPublicShowcase] = useState<PublicProjectShowcase>(EMPTY_SHOWCASE);
  const [siteCms, setSiteCms] = useState<SiteCmsSettings>(DEFAULT_SITE_CMS_SETTINGS);

  useEffect(() => {
    const onQuota = () => setMapsQuotaExceeded(true);
    window.addEventListener('gmp-quota-exceeded', onQuota);
    return () => window.removeEventListener('gmp-quota-exceeded', onQuota);
  }, []);

  useEffect(() => {
    const onHashChange = () => {
      setActivePublicSection(resolveHashToPublicPage());
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  useEffect(() => {
    if (typeof document === 'undefined') return;
    const seo = buildPageSeoMetadata(activePublicSection, siteCms);
    document.title = seo.title;

    const setMetaTag = (attrName: 'name' | 'property', key: string, value: string) => {
      let el = document.head.querySelector<HTMLMetaElement>(`meta[${attrName}="${key}"]`);
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute(attrName, key);
        document.head.appendChild(el);
      }
      el.setAttribute('content', value);
    };

    setMetaTag('name', 'description', seo.description);
    setMetaTag('name', 'keywords', seo.keywords);
    setMetaTag('property', 'og:title', seo.title);
    setMetaTag('property', 'og:description', seo.description);
    setMetaTag('name', 'twitter:title', seo.title);
    setMetaTag('name', 'twitter:description', seo.description);

    const canonicalUrl = `${window.location.origin}${window.location.pathname}${
      activePublicSection === 'ana-sayfa' ? '' : `#${activePublicSection}`
    }`;
    let canonicalEl = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalEl) {
      canonicalEl = document.createElement('link');
      canonicalEl.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalEl);
    }
    canonicalEl.setAttribute('href', canonicalUrl);
  }, [activePublicSection, siteCms]);

  const loadPublicOverview = useCallback(() => {
    fetch('/api/public/overview')
      .then((res) => res.json())
      .then((data) => {
        if (data?.counts) {
          setPublicCounts({
            classCount: data.counts.classCount ?? 0,
            studentCount: data.counts.studentCount ?? 0,
            gameCount: data.counts.gameCount ?? 0,
            projectCount: data.counts.projectCount ?? 0,
            examCount: data.counts.examCount ?? 0,
          });
        }
        if (Array.isArray(data?.announcements)) {
          setPublicAnnouncements(data.announcements);
        }
        if (data?.showcase) {
          setPublicShowcase({
            games: Array.isArray(data.showcase.games) ? data.showcase.games : [],
            projects: Array.isArray(data.showcase.projects) ? data.showcase.projects : [],
          });
        }
        if (data?.siteCms) {
          setSiteCms(data.siteCms as SiteCmsSettings);
        }
      })
      .catch(() => {
        // Ignore transient public summary load failure
      });
  }, []);

  useEffect(() => {
    loadPublicOverview();
  }, [loadPublicOverview]);

  const loadDashboard = useCallback(async () => {
    setDashboardError(null);
    try {
      const res = await authFetch('/api/dashboard');
      const data = await res.json();
      if (!res.ok) {
        setDashboardError(data.error || 'Panel verileri yüklenemedi.');
        return;
      }
      setDashboard({
        announcements: Array.isArray(data.announcements) ? data.announcements : [],
        tasks: Array.isArray(data.tasks) ? data.tasks : [],
        badges: Array.isArray(data.badges) ? data.badges : [],
        messages: Array.isArray(data.messages) ? data.messages : [],
        games: Array.isArray(data.games) ? data.games : [],
        projects: Array.isArray(data.projects) ? data.projects : [],
        exams: Array.isArray(data.exams) ? data.exams : [],
        studyPdfs: Array.isArray(data.studyPdfs) ? data.studyPdfs : [],
        leaderboard: Array.isArray(data.leaderboard) ? data.leaderboard : [],
        recentLogs: Array.isArray(data.recentLogs) ? data.recentLogs : [],
      });
      loadPublicOverview();
    } catch {
      setDashboardError('Sunucu ile bağlantı kurulurken bir hata oluştu.');
    }
  }, [loadPublicOverview]);

  useEffect(() => {
    const onPointerDown = (event: MouseEvent) => {
      if (headerRef.current && !headerRef.current.contains(event.target as Node)) {
        setOpenDropdownId(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpenDropdownId(null);
      }
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!isSigningIn) {
      setSignInTakingLong(false);
      return;
    }
    const timer = window.setTimeout(() => {
      setSignInTakingLong(true);
    }, 2000);
    return () => window.clearTimeout(timer);
  }, [isSigningIn]);

  const openNavDropdown = (id: PublicDropdownId) => {
    if (dropdownCloseTimerRef.current) {
      window.clearTimeout(dropdownCloseTimerRef.current);
      dropdownCloseTimerRef.current = null;
    }
    setOpenDropdownId(id);
  };

  const scheduleCloseNavDropdown = () => {
    if (dropdownCloseTimerRef.current) {
      window.clearTimeout(dropdownCloseTimerRef.current);
    }
    dropdownCloseTimerRef.current = window.setTimeout(() => {
      setOpenDropdownId(null);
      dropdownCloseTimerRef.current = null;
    }, 180);
  };

  const hydrateAuthenticatedSession = useCallback(async (): Promise<AuthUserProfile | null> => {
    if (hydratingPromiseRef.current) {
      return hydratingPromiseRef.current;
    }

    const promise = (async (): Promise<AuthUserProfile | null> => {
      setDataLoading(true);
      setAuthError(null);
      try {
        let meRes = await authFetch('/api/me');
        if (meRes.status >= 500) {
          await new Promise((r) => setTimeout(r, 1200));
          meRes = await authFetch('/api/me');
        }
        const meData = await meRes.json();
        if (!meRes.ok) {
          setAuthError(meData.error || 'Oturum bilgileri doğrulanamadı.');
          return null;
        }
        const verifiedUser = meData.user as AuthUserProfile;
        setDbUser(verifiedUser);
        setStudentProfile(meData.studentProfile as StudentRecord | null);
        setClasses(Array.isArray(meData.classes) ? meData.classes : []);

        const pending = pendingTabRef.current;
        if (pending) {
          pendingTabRef.current = null;
          if (pending.tab === 'admin' && verifiedUser.role !== 'teacher') {
            setActiveTab('dashboard');
          } else {
            setActiveTab(pending.tab);
            if (pending.tab === 'games' && pending.subView) {
              setGamesSubView(pending.subView);
            }
          }
        } else if (verifiedUser.role === 'teacher') {
          setActiveTab((prev) => (prev === 'dashboard' ? 'admin' : prev));
        }

        await loadDashboard();
        return verifiedUser;
      } catch (err) {
        const msg =
          err instanceof Error && err.message
            ? err.message
            : 'Veritabanı oturumu yüklenirken bağlantı hatası oluştu.';
        setAuthError(msg);
        return null;
      } finally {
        setDataLoading(false);
        hydratingPromiseRef.current = null;
      }
    })();

    hydratingPromiseRef.current = promise;
    return promise;
  }, [loadDashboard]);

  useEffect(() => {
    let active = true;
    const restoredRedirectAuth = consumePendingGoogleAuth();
    if (restoredRedirectAuth?.pending) {
      pendingTabRef.current = restoredRedirectAuth.pending;
    }

    readGoogleRedirectResult()
      .then(async (res) => {
        if (!active || !res?.user) return;
        setAuthError(null);
        setIsPopupBlockedError(false);
        const verified = await hydrateAuthenticatedSession();
        if (!active || !verified) return;
        if (restoredRedirectAuth?.mode === 'teacher' && verified.role !== 'teacher') {
          await logOut();
          setDbUser(null);
          setStudentProfile(null);
          setTeacherUnlockToken(null);
          setAuthModalMode('teacher');
          setAuthModalOpen(true);
          setAuthError(
            `Seçilen Google hesabı (${verified.email}) öğretmen yönetici hesabına ait değil. Yukarıdan öğretmen şifrenizle doğrudan giriş yapabilirsiniz.`,
          );
        }
      })
      .catch((err) => {
        if (active) {
          setIsPopupBlockedError(isPopupFallbackError(err));
          setAuthError(formatFirebaseLoginError(err));
        }
      });

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (!active) return;
      setFbUser(user);
      setAuthReady(true);
      if (user) {
        if (!getAppSessionToken()) {
          await hydrateAuthenticatedSession();
        }
      } else if (!getAppSessionToken()) {
        setDbUser(null);
        setStudentProfile(null);
        setTeacherUnlockToken(null);
        setDashboard(EMPTY_DASHBOARD);
        setDashboardError(null);
      }
    });
    return () => {
      active = false;
      unsubscribe();
    };
  }, [hydrateAuthenticatedSession]);

  const cancelSignIn = () => {
    signInAttemptRef.current += 1;
    setIsSigningIn(false);
    setSignInTakingLong(false);
  };

  const handleSignIn = async (targetTab?: WorkspaceTab, subView?: 'submit' | 'teacher') => {
    if (targetTab) {
      pendingTabRef.current = { tab: targetTab, subView };
    }
    setAuthError(null);
    setIsPopupBlockedError(false);
    setAuthModalMode(targetTab === 'admin' ? 'teacher' : 'student');
    setAuthModalOpen(true);
  };

  const handleDirectSessionSuccess = async (payload: DirectAuthPayload) => {
    if (auth.currentUser) {
      await logOut();
    }
    setAppSessionToken(payload.sessionToken);
    setAuthError(null);
    setDbUser(payload.user);
    setStudentProfile(payload.studentProfile);
    setClasses(Array.isArray(payload.classes) ? payload.classes : []);
    setTeacherUnlockToken(payload.unlockToken ?? null);

    const pending = pendingTabRef.current;
    pendingTabRef.current = null;
    if (payload.user.role === 'teacher') {
      setActiveTab(pending && pending.tab !== 'dashboard' ? pending.tab : 'admin');
    } else if (pending && pending.tab !== 'admin') {
      setActiveTab(pending.tab);
      if (pending.tab === 'games' && pending.subView) {
        setGamesSubView(pending.subView);
      }
    } else {
      setActiveTab('dashboard');
    }

    setAuthModalOpen(false);
    await loadDashboard();
  };

  const handleRedirectSignIn = async (mode?: 'student' | 'teacher') => {
    const resolvedMode = mode ?? authModalMode;
    setAuthError(null);
    setIsPopupBlockedError(false);
    setAppSessionToken(null);
    setIsSigningIn(true);
    savePendingGoogleAuth({
      mode: resolvedMode,
      pending: pendingTabRef.current,
    });
    try {
      await signInWithGoogleRedirect();
    } catch (err) {
      consumePendingGoogleAuth();
      setIsSigningIn(false);
      setIsPopupBlockedError(isPopupFallbackError(err));
      setAuthError(formatFirebaseLoginError(err));
    }
  };

  const handleGoogleSignInInModal = async (mode: 'student' | 'teacher') => {
    if (isSigningIn) return;
    setAuthError(null);
    setIsPopupBlockedError(false);
    setAppSessionToken(null);
    const attemptId = ++signInAttemptRef.current;
    setIsSigningIn(true);
    try {
      await signInWithGoogle(30000);
      if (signInAttemptRef.current !== attemptId) return;
      const verified = await hydrateAuthenticatedSession();
      if (!verified) return;
      if (mode === 'teacher' && verified.role !== 'teacher') {
        await logOut();
        setDbUser(null);
        setStudentProfile(null);
        setTeacherUnlockToken(null);
        setAuthError(
          `Seçilen Google hesabı (${verified.email}) öğretmen yönetici hesabına ait değil. Yukarıdan öğretmen şifrenizle doğrudan giriş yapabilirsiniz.`,
        );
        return;
      }
      setAuthModalOpen(false);
    } catch (err) {
      if (signInAttemptRef.current !== attemptId) return;
      if (isPopupFallbackError(err)) {
        // Outside embedded preview iframes, seamlessly fall back to same-tab Google redirect
        if (!isInsideIframe) {
          try {
            savePendingGoogleAuth({
              mode,
              pending: pendingTabRef.current,
            });
            await signInWithGoogleRedirect();
            return;
          } catch (redirectErr) {
            consumePendingGoogleAuth();
            setIsPopupBlockedError(true);
            setAuthError(formatFirebaseLoginError(redirectErr));
            return;
          }
        }
        setIsPopupBlockedError(true);
      }
      setAuthError(formatFirebaseLoginError(err));
    } finally {
      if (signInAttemptRef.current === attemptId) {
        setIsSigningIn(false);
        setSignInTakingLong(false);
      }
    }
  };

  const handleSignOut = async () => {
    setAuthError(null);
    setDashboardError(null);
    pendingTabRef.current = null;
    setTeacherUnlockToken(null);
    await logOut();
    setDbUser(null);
    setStudentProfile(null);
    setDashboard(EMPTY_DASHBOARD);
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
  };

  const navigateTo = (tab: WorkspaceTab, subView?: 'submit' | 'teacher') => {
    if (tab === 'admin' && dbUser?.role !== 'teacher') {
      setActiveTab('dashboard');
    } else {
      setActiveTab(tab);
      if (tab === 'games' && subView) {
        setGamesSubView(subView);
      }
    }
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const navigatePublicPage = (pageId: PublicPageId) => {
    setActivePublicSection(pageId);
    setMobileMenuOpen(false);
    setOpenDropdownId(null);
    if (typeof window !== 'undefined') {
      const nextHash = `#${pageId}`;
      if (window.location.hash !== nextHash) {
        window.history.replaceState(null, '', nextHash);
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  };

  const handleUygulamaAction = (targetTab: WorkspaceTab, subView?: 'submit' | 'teacher') => {
    setOpenDropdownId(null);
    setMobileSubmenuId(null);
    setMobileMenuOpen(false);
    if (dbUser) {
      navigateTo(targetTab, subView);
    } else {
      handleSignIn(targetTab, subView);
    }
  };

  const isInsideIframe =
    typeof window !== 'undefined' &&
    (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

  const needsStudentOnboarding =
    Boolean(dbUser) && dbUser?.role === 'student' && !studentProfile;

  return (
    <div className="min-h-screen flex flex-col bg-[#0B1120] text-[#F8FAFC]">
      {mapsQuotaExceeded && (
        <div className="bg-amber-50 border-b border-amber-200 text-amber-900 px-4 py-2.5 text-xs md:text-sm text-center sticky top-0 z-50 shadow-sm">
          <span>
            Google Maps Platform quota reached. If you are the app owner, visit{' '}
            <a
              href="https://developers.google.com/maps/ai/ai-studio?utm_campaign=gmp_mcp_codeassist_v1_aistudio#quota_exceeded_errors"
              target="_blank"
              rel="noopener noreferrer"
              className="underline font-semibold text-amber-950 hover:text-amber-800"
            >
              maps developer site
            </a>{' '}
            for instructions to update your account.
          </span>
        </div>
      )}

      {/* Top Navigation Bar */}
      <header ref={headerRef} className="bg-[#111A2E] border-b border-slate-800 sticky top-0 z-40">
        <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-2 sm:gap-4">
          {/* Zone 1: Brand Wordmark + RB Monogram */}
          <button
            type="button"
            onClick={() => {
              if (dbUser) {
                navigateTo(dbUser.role === 'teacher' ? 'admin' : 'dashboard');
              } else {
                navigatePublicPage('ana-sayfa');
              }
            }}
            className="flex items-center gap-2 sm:gap-3 text-left whitespace-nowrap shrink-0"
          >
            <span className="w-8 h-8 sm:w-10 sm:h-10 rounded-lg sm:rounded-xl bg-white p-0.5 border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
              <img
                src={RB_LOGO_URL}
                alt="Reis B Studio RB Monogram Logo"
                className="w-full h-full object-contain"
              />
            </span>
            <span>
              <span className="text-sm sm:text-lg font-bold tracking-tight text-white font-display block leading-tight">
                Reis B Studio
              </span>
              <span className="text-[10px] sm:text-[11px] font-medium text-sky-400 block leading-none">
                Reis Bedir · Siirt / Kurtalan
              </span>
            </span>
          </button>

          {/* Zone 2: Navigation Links */}
          {dbUser ? (
            <nav
              aria-label="Ana Modüller"
              className="hidden xl:flex items-center gap-3 2xl:gap-4 text-[11px] 2xl:text-xs font-medium text-slate-300"
            >
              {STUDENT_NAV_ITEMS.map((item) => {
                const isActive =
                  item.dropdownId === 'uygulamalar'
                    ? activeTab === 'games' || activeTab === 'projects'
                    : Boolean(item.id && activeTab === item.id);
                const dropdownLinks =
                  item.dropdownId && item.dropdownId !== 'uygulamalar'
                    ? PUBLIC_DROPDOWN_MENUS[item.dropdownId]
                    : undefined;

                if (!item.dropdownId) {
                  return (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => {
                        setOpenDropdownId(null);
                        if (item.id) {
                          navigateTo(item.id, item.id === 'games' ? 'submit' : undefined);
                        }
                      }}
                      className={`py-1.5 transition-colors whitespace-nowrap shrink-0 border-b-2 ${
                        isActive
                          ? 'text-sky-400 border-sky-400 font-semibold'
                          : 'text-slate-300 border-transparent hover:text-white'
                      }`}
                    >
                      {item.label}
                    </button>
                  );
                }

                const dropdownKey = item.dropdownId;
                const isDropdownOpen = openDropdownId === dropdownKey;
                const isRightAligned =
                  dropdownKey === 'kaynaklarimiz' || dropdownKey === 'uygulamalar';

                return (
                  <div
                    key={item.key}
                    className="relative"
                    onMouseEnter={() => openNavDropdown(dropdownKey)}
                    onMouseLeave={scheduleCloseNavDropdown}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (item.dropdownOnly || (item.id && activeTab === item.id)) {
                          // Dropdown-only tabs never navigate and stay open on click so users pick an option
                          openNavDropdown(dropdownKey);
                        } else if (item.id) {
                          navigateTo(item.id);
                          openNavDropdown(dropdownKey);
                        }
                      }}
                      aria-expanded={isDropdownOpen}
                      aria-haspopup="menu"
                      className={`inline-flex items-center gap-0.5 py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                        isActive || isDropdownOpen
                          ? 'text-sky-400 border-sky-400 font-semibold'
                          : 'text-slate-300 border-transparent hover:text-white'
                      }`}
                    >
                      <span>{item.label}</span>
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${
                          isDropdownOpen ? 'rotate-180 text-sky-400' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isDropdownOpen && (
                      <div
                        className={`absolute top-full pt-2 z-50 ${
                          isRightAligned
                            ? 'right-0 xl:left-0 xl:right-auto'
                            : 'left-0'
                        }`}
                      >
                        <div
                          role="menu"
                          aria-label={`${item.label} Alt Menüsü`}
                          className="w-80 max-w-[calc(100vw-1.5rem)] bg-[#111A2E] border border-slate-700/90 rounded-xl shadow-2xl p-2 space-y-1"
                        >
                          {dropdownKey === 'uygulamalar'
                            ? UYGULAMALAR_DROPDOWN_ACTIONS.map((action) => (
                                <button
                                  key={action.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() =>
                                    handleUygulamaAction(action.targetTab, action.subView)
                                  }
                                  className={`w-full text-left flex items-start justify-between gap-3 p-2.5 rounded-lg hover:bg-[#162038] border transition-colors group ${
                                    activeTab === action.targetTab
                                      ? 'bg-[#162038] border-sky-600/60'
                                      : 'border-transparent hover:border-slate-700'
                                  }`}
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-semibold text-white group-hover:text-sky-300 leading-snug">
                                        {action.label}
                                      </span>
                                      <span className="text-[10px] font-mono text-sky-400 bg-sky-950/60 px-1.5 py-0.5 rounded shrink-0">
                                        {action.badge}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 leading-snug">
                                      {action.description}
                                    </p>
                                  </div>
                                  <ArrowRight
                                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-400 shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              ))
                            : dropdownLinks?.map((link) => (
                                <a
                                  key={link.id}
                                  role="menuitem"
                                  href={link.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => setOpenDropdownId(null)}
                                  className="flex items-start justify-between gap-3 p-2.5 rounded-lg hover:bg-[#162038] border border-transparent hover:border-slate-700 transition-colors group"
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-semibold text-white group-hover:text-sky-300 leading-snug">
                                        {link.label}
                                      </span>
                                      {link.badge && (
                                        <span className="text-[10px] font-mono text-sky-400 bg-sky-950/60 px-1.5 py-0.5 rounded shrink-0">
                                          {link.badge}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-slate-400 leading-snug">
                                      {link.description}
                                    </p>
                                  </div>
                                  <ExternalLink
                                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-400 shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                </a>
                              ))}
                          {!item.dropdownOnly && item.id && (
                            <div className="pt-1 border-t border-slate-800">
                              <button
                                type="button"
                                onClick={() => {
                                  setOpenDropdownId(null);
                                  navigateTo(item.id!);
                                }}
                                className="w-full text-left px-2.5 py-1.5 text-[11px] font-semibold text-sky-400 hover:bg-[#162038] rounded-lg transition-colors"
                              >
                                {item.label} Sayfasını Görüntüle →
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          ) : (
            <nav
              aria-label="Kurumsal Sayfalar"
              className="hidden lg:flex items-center gap-3.5 xl:gap-5 text-xs xl:text-sm font-medium text-slate-300"
            >
              {PUBLIC_NAV_SECTIONS.map((sec) => {
                const hasDropdown = isPublicDropdownId(sec.id);
                const dropdownLinks = isExternalDropdownId(sec.id)
                  ? PUBLIC_DROPDOWN_MENUS[sec.id]
                  : undefined;

                if (!hasDropdown) {
                  return (
                    <button
                      key={sec.id}
                      type="button"
                      onClick={() => navigatePublicPage(sec.id)}
                      aria-current={activePublicSection === sec.id ? 'page' : undefined}
                      className={`py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                        activePublicSection === sec.id
                          ? 'text-sky-400 border-sky-400 font-semibold'
                          : 'text-slate-300 border-transparent hover:text-white'
                      }`}
                    >
                      {sec.label}
                    </button>
                  );
                }

                const dropdownKey = sec.id as PublicDropdownId;
                const isDropdownOpen = openDropdownId === dropdownKey;

                return (
                  <div
                    key={sec.id}
                    className="relative"
                    onMouseEnter={() => openNavDropdown(dropdownKey)}
                    onMouseLeave={scheduleCloseNavDropdown}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        if (isDropdownOnlyId(sec.id)) {
                          // Never navigate on direct click; keep options open so users choose where to go
                          openNavDropdown(dropdownKey);
                        } else if (activePublicSection === sec.id) {
                          setOpenDropdownId((prev) => (prev === dropdownKey ? null : dropdownKey));
                        } else {
                          navigatePublicPage(sec.id);
                          openNavDropdown(dropdownKey);
                        }
                      }}
                      aria-expanded={isDropdownOpen}
                      aria-haspopup="menu"
                      aria-current={
                        !isDropdownOnlyId(sec.id) && activePublicSection === sec.id
                          ? 'page'
                          : undefined
                      }
                      className={`inline-flex items-center gap-1 py-1.5 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                        activePublicSection === sec.id || isDropdownOpen
                          ? 'text-sky-400 border-sky-400 font-semibold'
                          : 'text-slate-300 border-transparent hover:text-white'
                      }`}
                    >
                      <span>{sec.label}</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          isDropdownOpen ? 'rotate-180 text-sky-400' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isDropdownOpen && (
                      <div
                        className={`absolute top-full pt-2 z-50 ${
                          dropdownKey === 'uygulamalar' || dropdownKey === 'kaynaklarimiz'
                            ? 'right-0 xl:left-0 xl:right-auto'
                            : 'right-0 lg:left-0 lg:right-auto'
                        }`}
                      >
                        <div
                          role="menu"
                          aria-label={`${sec.label} Alt Menüsü`}
                          className="w-80 max-w-[calc(100vw-1.5rem)] bg-[#111A2E] border border-slate-700/90 rounded-xl shadow-2xl p-2 space-y-1"
                        >
                          {dropdownKey === 'uygulamalar'
                            ? UYGULAMALAR_DROPDOWN_ACTIONS.map((action) => (
                                <button
                                  key={action.id}
                                  type="button"
                                  role="menuitem"
                                  onClick={() =>
                                    handleUygulamaAction(action.targetTab, action.subView)
                                  }
                                  className="w-full text-left flex items-start justify-between gap-3 p-2.5 rounded-lg hover:bg-[#162038] border border-transparent hover:border-slate-700 transition-colors group"
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-2 flex-wrap">
                                      <span className="text-xs font-semibold text-white group-hover:text-sky-300 leading-snug">
                                        {action.label}
                                      </span>
                                      <span className="text-[10px] font-mono text-sky-400 bg-sky-950/60 px-1.5 py-0.5 rounded shrink-0">
                                        {action.badge}
                                      </span>
                                    </div>
                                    <p className="text-[11px] text-slate-400 leading-snug">
                                      {action.description}
                                    </p>
                                  </div>
                                  <ArrowRight
                                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-400 shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                </button>
                              ))
                            : dropdownLinks?.map((item) => (
                                <a
                                  key={item.id}
                                  role="menuitem"
                                  href={item.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  onClick={() => setOpenDropdownId(null)}
                                  className="flex items-start justify-between gap-3 p-2.5 rounded-lg hover:bg-[#162038] border border-transparent hover:border-slate-700 transition-colors group"
                                >
                                  <div className="space-y-0.5 min-w-0">
                                    <div className="flex items-center gap-2">
                                      <span className="text-xs font-semibold text-white group-hover:text-sky-300 leading-snug">
                                        {item.label}
                                      </span>
                                      {item.badge && (
                                        <span className="text-[10px] font-mono text-sky-400 bg-sky-950/60 px-1.5 py-0.5 rounded shrink-0">
                                          {item.badge}
                                        </span>
                                      )}
                                    </div>
                                    <p className="text-[11px] text-slate-400 leading-snug">
                                      {item.description}
                                    </p>
                                  </div>
                                  <ExternalLink
                                    className="w-3.5 h-3.5 text-slate-400 group-hover:text-sky-400 shrink-0 mt-0.5"
                                    aria-hidden="true"
                                  />
                                </a>
                              ))}
                          {!isDropdownOnlyId(sec.id) && (
                            <div className="pt-1 border-t border-slate-800">
                              <button
                                type="button"
                                onClick={() => navigatePublicPage(sec.id)}
                                className="w-full text-left px-2.5 py-1.5 text-[11px] font-semibold text-sky-400 hover:bg-[#162038] rounded-lg transition-colors"
                              >
                                {sec.label} Sayfasını Görüntüle →
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </nav>
          )}

          {/* Zone 3: Primary Action + Mobile Drawer */}
          <div className="flex items-center gap-2.5 shrink-0">
            {dbUser ? (
              <>
                {dbUser.role === 'teacher' && (
                  <button
                    type="button"
                    onClick={() => navigateTo('admin')}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                      activeTab === 'admin'
                        ? 'bg-sky-500 text-slate-950'
                        : 'bg-blue-600 hover:bg-blue-700 text-white'
                    }`}
                  >
                    <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Yönetici Paneli</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleSignOut}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-slate-300 hover:text-white bg-slate-800 hover:bg-slate-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Çıkış</span>
                </button>
                <button
                  type="button"
                  aria-label={mobileMenuOpen ? 'Menüyü kapat' : 'Menüyü aç'}
                  onClick={() => setMobileMenuOpen((prev) => !prev)}
                  className="xl:hidden p-2 text-slate-300 hover:bg-slate-800 rounded-lg"
                >
                  {mobileMenuOpen ? (
                    <X className="w-5 h-5" aria-hidden="true" />
                  ) : (
                    <Menu className="w-5 h-5" aria-hidden="true" />
                  )}
                </button>
              </>
            ) : (
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handleSignIn('dashboard')}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <LogIn className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>{isSigningIn ? 'Bağlanıyor...' : 'Mail ile Giriş'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleSignIn('admin')}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-2 text-[11px] sm:text-xs font-semibold text-sky-300 bg-[#0B1120] hover:bg-[#162038] border border-slate-700 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Lock className="w-3.5 h-3.5 hidden sm:inline" aria-hidden="true" />
                  <span>Öğretmen Girişi</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Mobile Navigation for Unauthenticated Visitors */}
        {!dbUser && (
          <div className="lg:hidden border-t border-slate-800 bg-[#0B1120]/90">
            <nav
              aria-label="Mobil Sayfa Menüsü"
              className="px-4 py-2 flex items-center gap-3.5 overflow-x-auto text-xs font-medium"
            >
              {PUBLIC_NAV_SECTIONS.map((sec) => {
                const hasDropdown = isPublicDropdownId(sec.id);
                const isExpanded = hasDropdown && mobileSubmenuId === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      if (hasDropdown) {
                        const key = sec.id as PublicDropdownId;
                        setMobileSubmenuId((prev) => (prev === key ? null : key));
                        if (!isDropdownOnlyId(sec.id)) {
                          navigatePublicPage(sec.id);
                        }
                      } else {
                        setMobileSubmenuId(null);
                        navigatePublicPage(sec.id);
                      }
                    }}
                    aria-current={
                      !isDropdownOnlyId(sec.id) && activePublicSection === sec.id
                        ? 'page'
                        : undefined
                    }
                    className={`inline-flex items-center gap-1 py-1 border-b-2 transition-colors whitespace-nowrap shrink-0 ${
                      activePublicSection === sec.id
                        ? 'text-sky-400 border-sky-400 font-semibold'
                        : 'text-slate-300 border-transparent hover:text-white'
                    }`}
                  >
                    <span>{sec.label}</span>
                    {hasDropdown && (
                      <ChevronDown
                        className={`w-3 h-3 transition-transform ${isExpanded ? 'rotate-180 text-sky-400' : ''}`}
                        aria-hidden="true"
                      />
                    )}
                  </button>
                );
              })}
            </nav>

            {mobileSubmenuId &&
              (mobileSubmenuId === 'uygulamalar' || PUBLIC_DROPDOWN_MENUS[mobileSubmenuId]) && (
                <div className="border-t border-slate-800 bg-[#111A2E] px-4 py-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold text-sky-400">
                    <span>
                      {PUBLIC_NAV_SECTIONS.find((s) => s.id === mobileSubmenuId)?.label}{' '}
                      {mobileSubmenuId === 'uygulamalar' ? 'Teslim Seçenekleri' : 'Bağlantıları'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setMobileSubmenuId(null)}
                      className="text-slate-400 hover:text-white px-1"
                    >
                      Kapat
                    </button>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {mobileSubmenuId === 'uygulamalar'
                      ? UYGULAMALAR_DROPDOWN_ACTIONS.map((action) => (
                          <button
                            key={action.id}
                            type="button"
                            onClick={() =>
                              handleUygulamaAction(action.targetTab, action.subView)
                            }
                            className="flex items-start justify-between gap-2.5 px-3 py-2.5 bg-[#0B1120] border border-slate-800 hover:border-sky-500 rounded-lg text-left"
                          >
                            <div className="min-w-0 flex-1 space-y-0.5">
                              <span className="block text-xs font-semibold text-white leading-snug">
                                {action.label}
                              </span>
                              <span className="block text-[11px] text-slate-400 leading-snug">
                                {action.description}
                              </span>
                            </div>
                            <ArrowRight
                              className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5"
                              aria-hidden="true"
                            />
                          </button>
                        ))
                      : PUBLIC_DROPDOWN_MENUS[mobileSubmenuId]!.map((item) => (
                          <a
                            key={item.id}
                            href={item.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0B1120] border border-slate-800 hover:border-sky-500 rounded-lg text-xs text-slate-200"
                          >
                            <span className="font-medium truncate">{item.label}</span>
                            <ExternalLink
                              className="w-3.5 h-3.5 text-sky-400 shrink-0"
                              aria-hidden="true"
                            />
                          </a>
                        ))}
                  </div>
                </div>
              )}
          </div>
        )}

        {/* Mobile Navigation Drawer */}
        {dbUser && mobileMenuOpen && (
          <nav
            aria-label="Mobil Modül Menüsü"
            className="xl:hidden border-t border-slate-800 bg-[#111A2E] px-4 py-3 flex flex-col gap-1 max-h-[75vh] overflow-y-auto"
          >
            {dbUser.role === 'teacher' && (
              <button
                type="button"
                onClick={() => navigateTo('admin')}
                className={`text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                  activeTab === 'admin'
                    ? 'bg-blue-950/70 text-sky-400 font-semibold'
                    : 'text-slate-300 hover:bg-slate-800'
                }`}
              >
                Yönetici Paneli (Reis Bedir)
              </button>
            )}
            {STUDENT_NAV_ITEMS.map((item) => {
              const dropdownLinks =
                item.dropdownId && item.dropdownId !== 'uygulamalar'
                  ? PUBLIC_DROPDOWN_MENUS[item.dropdownId]
                  : undefined;
              return (
                <div key={item.key} className="space-y-1">
                  {item.dropdownOnly ? (
                    <div className="px-3 pt-2.5 pb-1 text-xs font-semibold uppercase tracking-wide text-sky-400">
                      {item.label}
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (item.id) {
                          navigateTo(item.id, item.id === 'games' ? 'submit' : undefined);
                        }
                      }}
                      className={`w-full text-left px-3 py-2.5 rounded-lg text-sm font-medium ${
                        item.id && activeTab === item.id
                          ? 'bg-blue-950/70 text-sky-400 font-semibold'
                          : 'text-slate-300 hover:bg-slate-800'
                      }`}
                    >
                      {item.label}
                    </button>
                  )}
                  {item.dropdownId === 'uygulamalar' ? (
                    <div className="pl-4 space-y-1.5">
                      {UYGULAMALAR_DROPDOWN_ACTIONS.map((action) => (
                        <button
                          key={action.id}
                          type="button"
                          onClick={() =>
                            handleUygulamaAction(action.targetTab, action.subView)
                          }
                          className={`w-full flex items-start justify-between gap-2 px-3 py-2 rounded-md text-xs text-left bg-[#0B1120] border ${
                            activeTab === action.targetTab
                              ? 'border-sky-500 text-sky-300'
                              : 'border-slate-800 text-slate-200'
                          }`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            <span className="block font-semibold leading-snug">
                              {action.label}
                            </span>
                            <span className="block text-[11px] text-slate-400 leading-snug">
                              {action.description}
                            </span>
                          </div>
                          <ArrowRight
                            className="w-3.5 h-3.5 text-sky-400 shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                        </button>
                      ))}
                    </div>
                  ) : (
                    dropdownLinks && (
                      <div className="pl-4 space-y-1">
                        {dropdownLinks.map((sub) => (
                          <a
                            key={sub.id}
                            href={sub.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => setMobileMenuOpen(false)}
                            className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-md text-xs text-slate-300 bg-[#0B1120] border border-slate-800"
                          >
                            <span className="truncate">{sub.label}</span>
                            <ExternalLink className="w-3 h-3 text-sky-400 shrink-0" aria-hidden="true" />
                          </a>
                        ))}
                      </div>
                    )
                  )}
                </div>
              );
            })}
          </nav>
        )}
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10">
        {!dbUser && !authModalOpen && (authError || (isSigningIn && signInTakingLong)) && (
          <div
            role="alert"
            className={`mb-6 p-4 rounded-xl border text-xs sm:text-sm space-y-3 ${
              authError
                ? 'bg-rose-950/60 border-rose-700/70 text-rose-200'
                : 'bg-[#111A2E] border-sky-700/70 text-slate-200'
            }`}
          >
            <p>
              {authError ||
                'Google Mail giriş penceresi bekleniyor... Açılır pencere görünmüyorsa veya tarayıcı engellediyse aşağıdaki alternatif yöntemlerle giriş yapabilirsiniz.'}
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              {isSigningIn ? (
                <button
                  type="button"
                  onClick={cancelSignIn}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Bağlantıyı İptal Et</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => handleSignIn('dashboard')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Google ile Tekrar Dene</span>
                </button>
              )}

              {!isInsideIframe && (
                <button
                  type="button"
                  onClick={() => handleRedirectSignIn()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-sky-600 hover:bg-sky-700 text-white text-xs font-semibold rounded-lg"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Aynı Sekmede Google ile Giriş</span>
                </button>
              )}

              {typeof window !== 'undefined' && (
                <a
                  href={window.location.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1120] hover:bg-slate-800 border border-slate-600 text-sky-300 text-xs font-semibold rounded-lg"
                >
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Yeni Sekmede Aç ve Giriş Yap</span>
                </a>
              )}

              {Boolean(fbUser && !dbUser) && (
                <>
                  <button
                    type="button"
                    onClick={hydrateAuthenticatedSession}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-semibold rounded-lg"
                  >
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Oturumu Tekrar Doğrula</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleSignOut}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg"
                  >
                    <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Farklı Hesap Seç</span>
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        {!authReady || (fbUser && dataLoading && !dbUser && !authModalOpen) ? (
          <div className="py-24 flex flex-col items-center justify-center gap-3 text-slate-300">
            <Loader2 className="w-7 h-7 animate-spin text-sky-400" aria-hidden="true" />
            <p className="text-sm">Reis B Studio platformu hazırlanıyor...</p>
          </div>
        ) : !dbUser ? (
          <LoginPortal
            activePage={activePublicSection}
            onSelectPage={navigatePublicPage}
            onSignIn={(targetTab, subView) => handleSignIn(targetTab, subView)}
            isSigningIn={isSigningIn}
            publicCounts={publicCounts}
            publicAnnouncements={publicAnnouncements}
            publicShowcase={publicShowcase}
            siteCms={siteCms}
          />
        ) : needsStudentOnboarding ? (
          <StudentOnboardingModal
            user={dbUser}
            classes={classes}
            onSaved={async (profile) => {
              setStudentProfile(profile);
              await loadDashboard();
            }}
          />
        ) : (
          <div className="space-y-6">
            {dashboardError && (
              <div
                role="alert"
                className="p-4 bg-rose-950/60 border border-rose-700/70 text-rose-200 text-sm rounded-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <span>{dashboardError}</span>
                <button
                  type="button"
                  onClick={loadDashboard}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-800 hover:bg-rose-700 text-white text-xs font-semibold rounded-lg self-start sm:self-auto"
                >
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Yeniden Dene</span>
                </button>
              </div>
            )}

            {activeTab === 'admin' && dbUser.role === 'teacher' && (
              <TeacherAdminPanel
                teacherUnlockToken={teacherUnlockToken}
                onTeacherUnlocked={(token) => setTeacherUnlockToken(token)}
                onTeacherLocked={() => setTeacherUnlockToken(null)}
                onGamesChanged={loadDashboard}
                onDashboardChanged={loadDashboard}
              />
            )}

            {activeTab === 'dashboard' && (
              <StudentDashboard
                user={dbUser}
                studentProfile={studentProfile}
                dashboard={dashboard}
                onNavigate={(tab) => navigateTo(tab, tab === 'games' ? 'submit' : undefined)}
                onDashboardRefresh={loadDashboard}
                onStudentProfileUpdated={setStudentProfile}
              />
            )}

            {activeTab === 'profile' && (
              <StudentProfileView
                user={dbUser}
                studentProfile={studentProfile}
                badges={dashboard.badges}
                recentLogs={dashboard.recentLogs}
                onNavigate={(tab) => navigateTo(tab)}
                onSaved={async (profile) => {
                  setStudentProfile(profile);
                  await loadDashboard();
                }}
              />
            )}

            {activeTab === 'games' && (
              <GameSubmissionWorkspace
                games={dashboard.games}
                userRole={dbUser.role}
                userFullName={dbUser.fullName}
                studentProfile={studentProfile}
                teacherUnlockToken={teacherUnlockToken}
                onOpenAdminUnlock={() => navigateTo('admin')}
                initialSubView={gamesSubView}
                onGameAdded={(game) => {
                  setDashboard((prev) => ({ ...prev, games: [game, ...prev.games] }));
                  loadPublicOverview();
                }}
                onGameUpdated={(updated) => {
                  setDashboard((prev) => ({
                    ...prev,
                    games: prev.games.map((g) => (g.id === updated.id ? updated : g)),
                  }));
                  loadPublicOverview();
                }}
                onGameDeleted={(id) => {
                  setDashboard((prev) => ({
                    ...prev,
                    games: prev.games.filter((g) => g.id !== id),
                  }));
                  loadPublicOverview();
                }}
              />
            )}

            {activeTab === 'projects' && (
              <TeknofestAssistantWorkspace
                projects={dashboard.projects}
                studentProfile={studentProfile}
                userFullName={dbUser.fullName}
                onProjectSaved={(proj) => {
                  setDashboard((prev) => ({ ...prev, projects: [proj, ...prev.projects] }));
                  loadPublicOverview();
                }}
                onProjectDeleted={(id) => {
                  setDashboard((prev) => ({
                    ...prev,
                    projects: prev.projects.filter((p) => p.id !== id),
                  }));
                  loadPublicOverview();
                }}
              />
            )}

            {activeTab === 'exam-prep' && <ExamPrepWorkspace studyPdfs={dashboard.studyPdfs} />}

            {activeTab === 'tyt-ayt' && (
              <TytAytWorkspace
                exams={dashboard.exams}
                studentProfile={studentProfile}
                onExamAdded={(ex) => {
                  setDashboard((prev) => ({ ...prev, exams: [...prev.exams, ex] }));
                  loadPublicOverview();
                }}
                onExamUpdated={(updated) => {
                  setDashboard((prev) => ({
                    ...prev,
                    exams: prev.exams.map((e) => (e.id === updated.id ? updated : e)),
                  }));
                  loadPublicOverview();
                }}
                onExamDeleted={(id) => {
                  setDashboard((prev) => ({
                    ...prev,
                    exams: prev.exams.filter((e) => e.id !== id),
                  }));
                  loadPublicOverview();
                }}
              />
            )}

            {activeTab === 'portal-projeler' && (
              <ProjelerShowcaseSection
                publicCounts={publicCounts}
                publicShowcase={publicShowcase}
                onOpenGames={() => navigateTo('games', 'submit')}
                onOpenProjects={() => navigateTo('projects')}
              />
            )}

            {activeTab === 'dergilerimiz' && <DergilerimizSection />}

            {activeTab === 'kaynaklarimiz' && <KaynaklarimizSection />}
          </div>
        )}
      </main>

      <footer className="bg-[#111A2E] border-t border-slate-800 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-4 text-xs text-slate-400">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="w-8 h-8 rounded-lg bg-white p-0.5 border border-slate-700 flex items-center justify-center shrink-0 overflow-hidden">
                <img
                  src={RB_LOGO_URL}
                  alt="Reis B Studio Logo"
                  className="w-full h-full object-contain"
                />
              </span>
              <p>
                Reis B Studio · Reis Bedir Bilişim Teknolojileri Öğretmeni · &quot;Yapay Zeka ile Daha
                Hızlı, Daha Akıllı Web Uygulamalar.&quot;
              </p>
            </div>
            <p>Siirt / Kurtalan · Bilişim, Oyun Tasarımı ve TEKNOFEST/TÜBİTAK Danışmanlığı</p>
          </div>
          <div className="pt-3 border-t border-slate-800/80 flex flex-wrap items-center gap-x-4 gap-y-1.5">
            <span className="font-semibold text-slate-300">Kaynakça:</span>
            {OFFICIAL_BIBLIOGRAPHY_SOURCES.map((src) => (
              <a
                key={src.id}
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="text-sky-400 hover:underline"
              >
                {src.title}
              </a>
            ))}
          </div>
        </div>
      </footer>
      <AuthModal
        isOpen={authModalOpen}
        initialMode={authModalMode}
        onClose={() => {
          setAuthModalOpen(false);
          setAuthError(null);
          setIsPopupBlockedError(false);
          if (isSigningIn) cancelSignIn();
        }}
        onClearGoogleError={() => {
          setAuthError(null);
          setIsPopupBlockedError(false);
        }}
        onDirectSessionSuccess={handleDirectSessionSuccess}
        onGoogleSignIn={handleGoogleSignInInModal}
        onGoogleRedirectSignIn={handleRedirectSignIn}
        isGoogleBusy={isSigningIn}
        googleError={authModalOpen ? authError : null}
        isPopupBlockedError={authModalOpen && isPopupBlockedError}
        isInsideIframe={isInsideIframe}
      />
    </div>
  );
}
