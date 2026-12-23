import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCode2,
  FolderKanban,
  Gamepad2,
  Link2,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  GameSubmission,
  StudentRecord,
  TeacherReviewStatus,
  UserRole,
} from '../types/portal.ts';
import {
  normalizeSubmissionUrl,
  validateGameSubmission,
} from '../utils/gameGrouping.ts';
import {
  buildClassCategoryFilterOptions,
  groupGamesByClassCategory,
  normalizeSectionForGrade,
  parseClassCategory,
  SECTION_LETTER_OPTIONS,
} from '../utils/classCategorization.ts';
import { SandboxedGamePreviewModal } from './SandboxedGamePreviewModal.tsx';

interface GameSubmissionWorkspaceProps {
  games: GameSubmission[];
  userRole: UserRole;
  userFullName?: string;
  studentProfile: StudentRecord | null;
  teacherUnlockToken?: string | null;
  onOpenAdminUnlock?: () => void;
  onGameAdded: (game: GameSubmission) => void;
  onGameUpdated: (game: GameSubmission) => void;
  onGameDeleted: (id: string) => void;
  initialSubView?: 'submit' | 'teacher';
}

const GRADE_OPTIONS = [
  '5. Sınıf',
  '6. Sınıf',
  '7. Sınıf',
  '8. Sınıf',
  '9. Sınıf',
  '10. Sınıf',
  '11. Sınıf',
  '12. Sınıf',
];

const BRANCH_OPTIONS = [
  'Bilişim Teknolojileri',
  'Yapay Zeka ve Veri',
  'Sayısal',
  'Eşit Ağırlık',
  'Yabancı Dil (İngilizce)',
  'Ortaokul Genel',
];

const ENGINE_OPTIONS = [
  'Scratch (.sb3)',
  'Python / Pygame',
  'Web / HTML5',
  'GDevelop',
  'Unity',
  'Godot',
  'Diğer',
];

const STATUS_OPTIONS: TeacherReviewStatus[] = [
  'Beklemede',
  'İncelendi',
  'Seçildi',
  'Geliştirilmeli',
];

export const GameSubmissionWorkspace: React.FC<GameSubmissionWorkspaceProps> = ({
  games,
  userRole,
  userFullName,
  studentProfile,
  teacherUnlockToken,
  onOpenAdminUnlock,
  onGameAdded,
  onGameUpdated,
  onGameDeleted,
  initialSubView = 'submit',
}) => {
  const [activeSubView, setActiveSubView] = useState<'submit' | 'teacher'>(initialSubView);

  const fallbackParts = (userFullName ?? '').trim().split(/\s+/).filter(Boolean);
  const fallbackFirst = fallbackParts[0] ?? '';
  const fallbackLast = fallbackParts.slice(1).join(' ') || (fallbackParts.length === 1 ? 'Öğrenci' : '');

  // Submission Form State (pre-filled from studentProfile when available)
  const [firstName, setFirstName] = useState(studentProfile?.firstName ?? fallbackFirst);
  const [lastName, setLastName] = useState(studentProfile?.lastName ?? fallbackLast);
  const [grade, setGrade] = useState(studentProfile?.grade ?? '10. Sınıf');
  const [section, setSection] = useState(studentProfile?.section ?? 'A');
  const [branch, setBranch] = useState(studentProfile?.branch ?? 'Bilişim Teknolojileri');
  const [gameTitle, setGameTitle] = useState('');
  const [engine, setEngine] = useState('Scratch (.sb3)');
  const [description, setDescription] = useState('');
  const [submissionType, setSubmissionType] = useState<'url' | 'file'>('url');
  const [gameUrl, setGameUrl] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [formErrors, setFormErrors] = useState<Record<string, string>>({});
  const [submitBanner, setSubmitBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Class Lists Filter & Preview State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterGrade, setFilterGrade] = useState('Tümü');
  const [filterClassCode, setFilterClassCode] = useState('Tümü');
  const [filterBranch, setFilterBranch] = useState('Tümü');
  const [editingNoteId, setEditingNoteId] = useState<string | null>(null);
  const [noteDraft, setNoteDraft] = useState('');
  const [scoreDraft, setScoreDraft] = useState('');
  const [savingId, setSavingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [listBanner, setListBanner] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null,
  );
  const [previewGame, setPreviewGame] = useState<GameSubmission | null>(null);
  const syncedProfileIdRef = useRef<number | null>(null);

  const MAX_GAME_FILE_BYTES = 25 * 1024 * 1024;

  useEffect(() => {
    setActiveSubView(initialSubView);
  }, [initialSubView]);

  useEffect(() => {
    if (!studentProfile || syncedProfileIdRef.current === studentProfile.id) return;
    syncedProfileIdRef.current = studentProfile.id;
    setFirstName((prev) => prev || studentProfile.firstName);
    setLastName((prev) => prev || studentProfile.lastName);
    setGrade(studentProfile.grade);
    setSection(studentProfile.section);
    setBranch(studentProfile.branch);
  }, [studentProfile]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitBanner(null);

    const cleanSection = normalizeSectionForGrade(grade, section);

    const errors = validateGameSubmission({
      firstName,
      lastName,
      grade,
      section: cleanSection,
      branch,
      gameTitle,
      engine,
      description,
      submissionType,
      gameUrl,
      hasFile: Boolean(selectedFile),
    });

    if (submissionType === 'file' && selectedFile && selectedFile.size > MAX_GAME_FILE_BYTES) {
      setFormErrors({ file: 'Oyun dosyası en fazla 25 MB olabilir.' });
      return;
    }

    if (Object.keys(errors).length > 0) {
      setFormErrors(errors);
      return;
    }

    setFormErrors({});
    setIsSubmitting(true);

    try {
      const formData = new FormData();
      formData.append('firstName', firstName.trim());
      formData.append('lastName', lastName.trim());
      formData.append('grade', grade);
      formData.append('section', cleanSection);
      formData.append('branch', branch);
      formData.append('gameTitle', gameTitle.trim());
      formData.append('engine', engine);
      formData.append('description', description.trim());
      formData.append('submissionType', submissionType);
      if (submissionType === 'url') {
        formData.append('gameUrl', normalizeSubmissionUrl(gameUrl));
      } else if (selectedFile) {
        formData.append('gameFile', selectedFile);
      }

      const res = await authFetch('/api/games', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.fieldErrors) {
          setFormErrors(data.fieldErrors);
        }
        setSubmitBanner({
          type: 'error',
          text: data.error || 'Oyun yüklenirken bir hata oluştu.',
        });
        return;
      }

      onGameAdded(data.game as GameSubmission);
      setSubmitBanner({
        type: 'success',
        text: `"${data.game.gameTitle}" oyununuz ${data.game.grade} - ${data.game.section} Şubesi (${data.game.branch}) listesine başarıyla eklendi.`,
      });

      setGameTitle('');
      setDescription('');
      setGameUrl('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch {
      setSubmitBanner({
        type: 'error',
        text: 'Sunucuya bağlanılamadı. Lütfen tekrar deneyin.',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleStatusChange = async (game: GameSubmission, nextStatus: TeacherReviewStatus) => {
    if (userRole !== 'teacher') return;
    if (!teacherUnlockToken) {
      setListBanner({
        type: 'error',
        text: 'Puanlama ve durum değişikliği için önce Yönetici Paneli şifresini girmelisiniz.',
      });
      return;
    }
    setListBanner(null);
    setSavingId(game.id);
    try {
      const res = await authFetch(`/api/games/${game.id}`, {
        method: 'PATCH',
        headers: { 'X-Teacher-Unlock': teacherUnlockToken },
        body: JSON.stringify({ teacherStatus: nextStatus }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setListBanner({
          type: 'error',
          text: data.error || 'Oyun inceleme durumu güncellenemedi.',
        });
        return;
      }
      onGameUpdated(data.game as GameSubmission);
      setListBanner({
        type: 'success',
        text: `"${game.gameTitle}" durumu "${nextStatus}" olarak güncellendi.`,
      });
    } catch {
      setListBanner({ type: 'error', text: 'Sunucu bağlantısı sağlanamadı.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleSaveNote = async (gameId: string) => {
    if (userRole !== 'teacher') return;
    if (!teacherUnlockToken) {
      setListBanner({
        type: 'error',
        text: 'Not ve puan kaydetmek için önce Yönetici Paneli şifresini girmelisiniz.',
      });
      return;
    }
    setListBanner(null);
    let parsedScore: number | null | undefined = undefined;
    if (scoreDraft.trim() !== '') {
      const num = Number(scoreDraft);
      if (!Number.isFinite(num) || num < 0 || num > 100) {
        setListBanner({ type: 'error', text: 'Puan 0 ile 100 arasında bir sayı olmalıdır.' });
        return;
      }
      parsedScore = Math.round(num);
    } else {
      parsedScore = null;
    }

    setSavingId(gameId);
    try {
      const res = await authFetch(`/api/games/${gameId}`, {
        method: 'PATCH',
        headers: { 'X-Teacher-Unlock': teacherUnlockToken },
        body: JSON.stringify({ teacherNote: noteDraft.trim(), teacherScore: parsedScore }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setListBanner({
          type: 'error',
          text: data.error || 'Öğretmen notu kaydedilemedi.',
        });
        return;
      }
      onGameUpdated(data.game as GameSubmission);
      setEditingNoteId(null);
      setListBanner({ type: 'success', text: 'Öğretmen değerlendirmesi ve puanı kaydedildi.' });
    } catch {
      setListBanner({ type: 'error', text: 'Sunucu bağlantısı sağlanamadı.' });
    } finally {
      setSavingId(null);
    }
  };

  const handleDelete = async (gameId: string) => {
    setListBanner(null);
    setDeletingId(gameId);
    try {
      const res = await authFetch(`/api/games/${gameId}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setListBanner({
          type: 'error',
          text: data.error || 'Oyun kaydı silinemedi.',
        });
        return;
      }
      onGameDeleted(gameId);
      setListBanner({ type: 'success', text: 'Oyun kaydı listeden silindi.' });
    } catch {
      setListBanner({ type: 'error', text: 'Silme işlemi sırasında sunucuya bağlanılamadı.' });
    } finally {
      setDeletingId(null);
    }
  };

  const classCategoryOptions = useMemo(
    () =>
      buildClassCategoryFilterOptions({
        classCodesFromItems: games.map((g) => parseClassCategory(g.grade, g.section).classCode),
      }),
    [games],
  );

  const visibleClassCategories = useMemo(
    () =>
      filterGrade === 'Tümü'
        ? classCategoryOptions
        : classCategoryOptions.filter((opt) => opt.grade === filterGrade),
    [classCategoryOptions, filterGrade],
  );

  const filteredGames = useMemo(() => {
    const q = searchQuery.trim().toLocaleLowerCase('tr-TR');
    return games.filter((g) => {
      const parsed = parseClassCategory(g.grade, g.section);
      if (filterGrade !== 'Tümü' && parsed.grade !== filterGrade) return false;
      if (filterClassCode !== 'Tümü' && parsed.classCode !== filterClassCode) return false;
      if (filterBranch !== 'Tümü' && g.branch !== filterBranch) return false;
      if (!q) return true;
      const hay = `${g.firstName} ${g.lastName} ${g.gameTitle} ${parsed.classCode} ${g.section} ${g.engine}`.toLocaleLowerCase(
        'tr-TR',
      );
      return hay.includes(q);
    });
  }, [games, filterGrade, filterClassCode, filterBranch, searchQuery]);

  const groupedLists = useMemo(() => groupGamesByClassCategory(filteredGames), [filteredGames]);
  const allClassSummary = useMemo(() => groupGamesByClassCategory(games), [games]);

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-slate-800 pb-6">
        <div>
          <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
            Öğrenci Teslimi · Sınıf ve Şube Bazlı Oyun Havuzu
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Öğrenci Oyun Tasarımı Teslim Platformu
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            Öğrenciler oyun dosyalarını veya bağlantısını ad, soyad, sınıf ve şube bilgileriyle
            gönderir. Aynı sınıf ve şubedeki tüm öğrenci çalışmaları (9-A, 10-A, 10-B...) tek
            kategoride toplanır.
          </p>
        </div>

        <div
          role="tablist"
          aria-label="Oyun Platformu Görünümü"
          className="inline-flex items-center p-1 bg-[#111A2E] border border-slate-800 rounded-xl self-start max-w-full overflow-x-auto shrink-0"
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'submit'}
            onClick={() => setActiveSubView('submit')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeSubView === 'submit'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Upload className="w-4 h-4" aria-hidden="true" />
            <span>Oyun Yükle</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeSubView === 'teacher'}
            onClick={() => setActiveSubView('teacher')}
            className={`inline-flex items-center gap-2 px-3 sm:px-4 py-2 text-xs sm:text-sm font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
              activeSubView === 'teacher'
                ? 'bg-blue-600 text-white'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FolderKanban className="w-4 h-4" aria-hidden="true" />
            <span>
              {userRole === 'teacher'
                ? `Sınıf Listeleri (${games.length})`
                : `Teslimlerim (${games.length})`}
            </span>
          </button>
        </div>
      </div>

      {activeSubView === 'submit' ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="lg:col-span-8 bg-[#111A2E] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-6"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">Oyun Teslim Formu</h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Kimlik ve sınıf/şube alanları öğretmenin listeyi doğru gruplaması için gereklidir.
                </p>
              </div>
              <Gamepad2 className="w-5 h-5 text-sky-400 shrink-0" aria-hidden="true" />
            </div>

            {submitBanner && (
              <div
                role="alert"
                className={`p-4 rounded-lg border text-sm font-medium flex items-start gap-3 ${
                  submitBanner.type === 'success'
                    ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                    : 'bg-rose-950/60 border-rose-700 text-rose-200'
                }`}
              >
                <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
                <div className="flex-1 space-y-2">
                  <p>{submitBanner.text}</p>
                  {submitBanner.type === 'success' && (
                    <button
                      type="button"
                      onClick={() => setActiveSubView('teacher')}
                      className="text-xs font-semibold underline text-emerald-200 hover:text-white"
                    >
                      {userRole === 'teacher'
                        ? 'Sınıf Listelerinde Görüntüle'
                        : 'Teslimlerimde Görüntüle'}
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="game-firstName" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Öğrenci Adı
                </label>
                <input
                  id="game-firstName"
                  type="text"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  placeholder="Örn. Ahmet"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                {formErrors.firstName && (
                  <p className="text-xs text-rose-400 mt-1">{formErrors.firstName}</p>
                )}
              </div>

              <div>
                <label htmlFor="game-lastName" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Öğrenci Soyadı
                </label>
                <input
                  id="game-lastName"
                  type="text"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  placeholder="Örn. Yılmaz"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                {formErrors.lastName && (
                  <p className="text-xs text-rose-400 mt-1">{formErrors.lastName}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="game-grade" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Sınıf
                </label>
                <select
                  id="game-grade"
                  value={grade}
                  onChange={(e) => setGrade(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>
                {formErrors.grade && (
                  <p className="text-xs text-rose-400 mt-1">{formErrors.grade}</p>
                )}
              </div>

              <div>
                <label htmlFor="game-section" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Şube
                </label>
                <input
                  id="game-section"
                  type="text"
                  list="game-section-list"
                  maxLength={5}
                  value={section}
                  onChange={(e) => setSection(e.target.value.toUpperCase())}
                  placeholder="A, B, C..."
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg uppercase text-white"
                />
                <datalist id="game-section-list">
                  {SECTION_LETTER_OPTIONS.map((letter) => (
                    <option key={letter} value={letter} />
                  ))}
                </datalist>
                {formErrors.section && (
                  <p className="text-xs text-rose-400 mt-1">{formErrors.section}</p>
                )}
              </div>

              <div>
                <label htmlFor="game-branch" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Branş / Alan
                </label>
                <select
                  id="game-branch"
                  value={branch}
                  onChange={(e) => setBranch(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {BRANCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
                {formErrors.branch && (
                  <p className="text-xs text-rose-400 mt-1">{formErrors.branch}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-800">
              <div>
                <label htmlFor="game-title" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Oyun Adı
                </label>
                <input
                  id="game-title"
                  type="text"
                  value={gameTitle}
                  onChange={(e) => setGameTitle(e.target.value)}
                  placeholder="Örn. EkoKurtarıcı 2D"
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
                {formErrors.gameTitle && (
                  <p className="text-xs text-rose-400 mt-1">{formErrors.gameTitle}</p>
                )}
              </div>

              <div>
                <label htmlFor="game-engine" className="block text-sm font-medium text-slate-300 mb-1.5">
                  Geliştirme Ortamı / Motor
                </label>
                <select
                  id="game-engine"
                  value={engine}
                  onChange={(e) => setEngine(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  {ENGINE_OPTIONS.map((eng) => (
                    <option key={eng} value={eng}>
                      {eng}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="game-desc" className="block text-sm font-medium text-slate-300 mb-1.5">
                Oyun Açıklaması ve Oynanış Notu
              </label>
              <textarea
                id="game-desc"
                rows={3}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Oyunun amacı, kontrol tuşları ve nasıl oynandığını kısaca açıklayın..."
                className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
              {formErrors.description && (
                <p className="text-xs text-rose-400 mt-1">{formErrors.description}</p>
              )}
            </div>

            <div className="space-y-3 pt-2 border-t border-slate-800">
              <span className="block text-sm font-medium text-slate-300">Teslim Yöntemi</span>
              <div className="grid grid-cols-2 gap-3">
                <button
                  type="button"
                  onClick={() => setSubmissionType('url')}
                  className={`flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors ${
                    submissionType === 'url'
                      ? 'bg-blue-950/60 border-blue-500 text-sky-300'
                      : 'bg-[#0B1120] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <Link2 className="w-4 h-4" aria-hidden="true" />
                  <span>Oyun Bağlantısı (URL)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSubmissionType('file')}
                  className={`flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold rounded-lg border transition-colors ${
                    submissionType === 'file'
                      ? 'bg-blue-950/60 border-blue-500 text-sky-300'
                      : 'bg-[#0B1120] border-slate-700 text-slate-300 hover:bg-slate-800'
                  }`}
                >
                  <FileCode2 className="w-4 h-4" aria-hidden="true" />
                  <span>Oyun Dosyası Yükle</span>
                </button>
              </div>

              {submissionType === 'url' ? (
                <div>
                  <label htmlFor="game-url" className="block text-xs font-medium text-slate-400 mb-1.5">
                    Scratch, itch.io, GitHub veya Web Oyun Bağlantısı
                  </label>
                  <input
                    id="game-url"
                    type="text"
                    inputMode="url"
                    value={gameUrl}
                    onChange={(e) => setGameUrl(e.target.value)}
                    placeholder="https://scratch.mit.edu/projects/... (veya alan adı)"
                    className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  />
                  {formErrors.gameUrl && (
                    <p className="text-xs text-rose-400 mt-1">{formErrors.gameUrl}</p>
                  )}
                </div>
              ) : (
                <div>
                  <label htmlFor="game-file" className="block text-xs font-medium text-slate-400 mb-1.5">
                    Oyun Dosyası (.sb3, .zip, .html, .py — en fazla 25 MB)
                  </label>
                  <input
                    ref={fileInputRef}
                    id="game-file"
                    type="file"
                    accept=".sb3,.zip,.html,.htm,.py,.json,.rar,.7z,.pdf,.txt"
                    onChange={(e) => {
                      const file = e.target.files?.[0] ?? null;
                      if (file && file.size > MAX_GAME_FILE_BYTES) {
                        setSelectedFile(null);
                        setFormErrors((prev) => ({
                          ...prev,
                          file: 'Seçilen dosya 25 MB sınırını aşıyor.',
                        }));
                        e.target.value = '';
                      } else {
                        setSelectedFile(file);
                        setFormErrors((prev) => {
                          const next = { ...prev };
                          delete next.file;
                          return next;
                        });
                      }
                    }}
                    className="w-full text-sm text-slate-300 file:mr-4 file:py-2 file:px-4 file:rounded-lg file:border-0 file:text-sm file:font-semibold file:bg-blue-600 file:text-white hover:file:bg-blue-700 bg-[#0B1120] border border-slate-700 rounded-lg p-2"
                  />
                  {selectedFile && (
                    <p className="text-xs text-slate-300 mt-1.5 font-mono">
                      Seçilen dosya: {selectedFile.name} ({Math.round(selectedFile.size / 1024)} KB)
                    </p>
                  )}
                  {formErrors.file && (
                    <p className="text-xs text-rose-400 mt-1">{formErrors.file}</p>
                  )}
                </div>
              )}
            </div>

            <div className="pt-2 flex items-center justify-end">
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                <Upload className="w-4 h-4" aria-hidden="true" />
                <span>{isSubmitting ? 'Gönderiliyor...' : 'Oyunu Öğretmene Gönder'}</span>
              </button>
            </div>
          </form>

          <aside className="lg:col-span-4 bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5">
            <div>
              <h3 className="text-base font-bold text-white">
                Otomatik Sınıf ve Şube Sıralaması
              </h3>
              <p className="text-sm text-slate-400 mt-1.5 leading-relaxed">
                Gönderdiğiniz oyun seçtiğiniz sınıf, şube ve branşa göre doğrudan ilgili listeye
                eklenir ve hesabınıza +30 akademik puan kazandırır.
              </p>
            </div>

            <div className="border-t border-slate-800 pt-4 space-y-2">
              <p className="text-xs font-medium text-slate-400">Şu Anki Hedef Sınıf Kategorisi</p>
              <p className="text-sm font-semibold text-sky-400">
                {parseClassCategory(grade, section).classCode} Sınıfı · {branch}
              </p>
            </div>

            <div className="border-t border-slate-800 pt-4 space-y-2.5">
              <p className="text-xs font-medium text-slate-400">
                {userRole === 'teacher' ? 'Kayıtlı Sınıf Listeleri' : 'Teslim Özetim'}
              </p>
              {allClassSummary.length === 0 ? (
                <p className="text-xs text-slate-500">
                  {userRole === 'teacher'
                    ? 'Henüz sınıf teslimi bulunmuyor.'
                    : 'Henüz teslim ettiğiniz oyun bulunmuyor.'}
                </p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {allClassSummary.slice(0, 8).map((group) => (
                    <li
                      key={group.key}
                      className="flex items-center justify-between py-1.5 border-b border-slate-800 last:border-0"
                    >
                      <span className="text-slate-300 truncate pr-2">{group.classCode} Sınıfı</span>
                      <span className="font-mono text-xs font-semibold text-sky-400 tabular-nums">
                        {group.submissions.length} oyun
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </aside>
        </div>
      ) : (
        <div className="space-y-6">
          {userRole === 'teacher' && !teacherUnlockToken && (
            <div className="p-4 rounded-xl border border-amber-600/60 bg-amber-950/30 text-amber-100 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <span>
                Öğrenci oyunlarına puan ve durum kaydetmek için Öğretmen Paneli şifresi ile
                oturumun kilidini açmanız gerekir.
              </span>
              {onOpenAdminUnlock && (
                <button
                  type="button"
                  onClick={onOpenAdminUnlock}
                  className="px-3.5 py-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-semibold rounded-lg whitespace-nowrap shrink-0"
                >
                  Öğretmen Panelinden Kilidi Aç
                </button>
              )}
            </div>
          )}

          {listBanner && (
            <div
              role="alert"
              className={`p-3.5 rounded-xl border text-xs font-medium flex items-center justify-between gap-3 ${
                listBanner.type === 'success'
                  ? 'bg-emerald-950/60 border-emerald-700 text-emerald-200'
                  : 'bg-rose-950/60 border-rose-700 text-rose-200'
              }`}
            >
              <span className="flex items-center gap-2">
                {listBanner.type === 'success' ? (
                  <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                ) : (
                  <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                )}
                <span>{listBanner.text}</span>
              </span>
              <button
                type="button"
                aria-label="Bildirimi kapat"
                onClick={() => setListBanner(null)}
                className="p-1 text-slate-400 hover:text-white"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-col md:flex-row gap-3 items-stretch md:items-center justify-between">
              <div className="relative flex-1">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  aria-label="Öğrenci veya oyun adı ara"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Öğrenci adı, soyadı, 10-A, oyun adı veya motor ara..."
                  className="w-full pl-10 pr-4 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>

              <div className="flex flex-wrap items-center gap-3">
                <select
                  aria-label="Sınıf filtrele"
                  value={filterGrade}
                  onChange={(e) => {
                    const nextGrade = e.target.value;
                    setFilterGrade(nextGrade);
                    setFilterClassCode('Tümü');
                  }}
                  className="px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  <option value="Tümü">Tüm Sınıflar</option>
                  {GRADE_OPTIONS.map((g) => (
                    <option key={g} value={g}>
                      {g}
                    </option>
                  ))}
                </select>

                <select
                  aria-label="Branş filtrele"
                  value={filterBranch}
                  onChange={(e) => setFilterBranch(e.target.value)}
                  className="px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  <option value="Tümü">Tüm Branşlar</option>
                  {BRANCH_OPTIONS.map((b) => (
                    <option key={b} value={b}>
                      {b}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-3 space-y-2">
              <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wide">
                Sınıf ve Şube Kategorileri
              </p>
              <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Sınıf ve Şube Kategorileri">
                <button
                  type="button"
                  onClick={() => setFilterClassCode('Tümü')}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                    filterClassCode === 'Tümü'
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : 'bg-[#0B1120] border-slate-700 text-slate-300 hover:border-slate-500'
                  }`}
                >
                  Tümü ({games.length})
                </button>
                {visibleClassCategories.map((cat) => (
                  <button
                    key={cat.code}
                    type="button"
                    onClick={() =>
                      setFilterClassCode((prev) => (prev === cat.code ? 'Tümü' : cat.code))
                    }
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md border transition-colors ${
                      filterClassCode === cat.code
                        ? 'bg-blue-600 border-blue-500 text-white'
                        : cat.count > 0
                          ? 'bg-[#0B1120] border-sky-700/60 text-sky-300 hover:border-sky-500'
                          : 'bg-[#0B1120] border-slate-800 text-slate-500 hover:text-slate-300'
                    }`}
                  >
                    {cat.code}
                    {cat.count > 0 ? ` (${cat.count})` : ''}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {groupedLists.length === 0 ? (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-12 text-center space-y-3">
              <Users className="w-8 h-8 text-slate-500 mx-auto" aria-hidden="true" />
              <h2 className="text-base font-bold text-white">
                Seçili kriterlere uygun oyun teslimi bulunamadı
              </h2>
              <button
                type="button"
                onClick={() => {
                  setSearchQuery('');
                  setFilterGrade('Tümü');
                  setFilterClassCode('Tümü');
                  setFilterBranch('Tümü');
                }}
                className="px-4 py-2 text-sm font-semibold bg-slate-800 hover:bg-slate-700 text-white rounded-lg"
              >
                Filtreleri Temizle
              </button>
            </div>
          ) : (
            <div className="space-y-8" data-testid="teacher-class-groups">
              {groupedLists.map((group) => (
                <section
                  key={group.key}
                  className="bg-[#111A2E] border border-slate-800 rounded-xl overflow-hidden"
                >
                  <div className="px-6 py-4 bg-[#0B1120] border-b border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                    <div>
                      <h2 className="text-base font-bold text-white">{group.label}</h2>
                      <p className="text-xs text-slate-400 mt-0.5">
                        {group.classCode} sınıfı öğrenci oyun teslimleri
                        {group.branches.length > 0 ? ` · Alanlar: ${group.branches.join(', ')}` : ''}
                      </p>
                    </div>
                    <span className="text-xs font-mono font-semibold text-sky-400 tabular-nums">
                      {group.submissions.length} Öğrenci Oyunu
                    </span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-800 text-xs font-semibold text-slate-400">
                          <th className="py-3 px-6">Öğrenci</th>
                          <th className="py-3 px-4">Oyun Adı ve Açıklama</th>
                          <th className="py-3 px-4">Motor / Tarih</th>
                          <th className="py-3 px-4">Dosya / Bağlantı</th>
                          <th className="py-3 px-4">Değerlendirme</th>
                          <th className="py-3 px-6 text-right">İşlem</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800 text-sm">
                        {group.submissions.map((item) => {
                          const canDelete =
                            userRole === 'teacher' ||
                            (studentProfile && item.studentId === studentProfile.id);

                          return (
                            <tr key={item.id} className="hover:bg-[#162038]/50 align-top">
                              <td className="py-4 px-6 whitespace-nowrap">
                                <p className="font-semibold text-white">
                                  {item.firstName} {item.lastName}
                                </p>
                                <p className="text-xs text-slate-400 mt-0.5">
                                  {group.classCode} · {item.branch}
                                </p>
                              </td>
                              <td className="py-4 px-4 max-w-md">
                                <p className="font-semibold text-white">{item.gameTitle}</p>
                                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                                  {item.description}
                                </p>
                                {userRole === 'teacher' && editingNoteId === item.id ? (
                                  <div className="mt-2 flex flex-wrap items-center gap-2">
                                    <input
                                      type="text"
                                      aria-label={`${item.firstName} için öğretmen notu`}
                                      value={noteDraft}
                                      onChange={(e) => setNoteDraft(e.target.value)}
                                      placeholder="Geri bildirim notu..."
                                      className="flex-1 min-w-[160px] px-2.5 py-1.5 text-xs bg-[#0B1120] border border-slate-700 rounded-md text-white"
                                    />
                                    <input
                                      type="number"
                                      min={0}
                                      max={100}
                                      aria-label={`${item.firstName} için puan`}
                                      value={scoreDraft}
                                      onChange={(e) => setScoreDraft(e.target.value)}
                                      placeholder="Puan (0-100)"
                                      className="w-24 px-2 py-1.5 text-xs font-mono bg-[#0B1120] border border-slate-700 rounded-md text-white"
                                    />
                                    <button
                                      type="button"
                                      onClick={() => handleSaveNote(item.id)}
                                      disabled={savingId === item.id}
                                      className="px-2.5 py-1.5 text-xs font-semibold bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-md"
                                    >
                                      {savingId === item.id ? 'Kaydediliyor...' : 'Kaydet'}
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => setEditingNoteId(null)}
                                      className="px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                                    >
                                      İptal
                                    </button>
                                  </div>
                                ) : (
                                  <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-400">
                                    {item.teacherNote ? (
                                      <span className="text-sky-400 font-medium">
                                        Not: {item.teacherNote}
                                      </span>
                                    ) : (
                                      <span>Henüz öğretmen notu eklenmedi</span>
                                    )}
                                    {item.teacherScore !== null && item.teacherScore !== undefined && (
                                      <span className="font-mono text-emerald-400 font-semibold">
                                        · Puan: {item.teacherScore}/100
                                      </span>
                                    )}
                                    {userRole === 'teacher' && (
                                      <>
                                        <span aria-hidden="true">·</span>
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setEditingNoteId(item.id);
                                            setNoteDraft(item.teacherNote ?? '');
                                            setScoreDraft(
                                              item.teacherScore !== null &&
                                                item.teacherScore !== undefined
                                                ? String(item.teacherScore)
                                                : '',
                                            );
                                          }}
                                          className="text-sky-400 font-medium hover:underline whitespace-nowrap shrink-0"
                                        >
                                          Not / Puan Düzenle
                                        </button>
                                      </>
                                    )}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap">
                                <p className="text-slate-200 font-medium">{item.engine}</p>
                                <p className="text-xs text-slate-400 font-mono tabular-nums mt-0.5">
                                  {new Date(item.createdAt).toLocaleDateString('tr-TR')}
                                </p>
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap space-y-1.5">
                                <button
                                  type="button"
                                  onClick={() => setPreviewGame(item)}
                                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:underline block"
                                >
                                  <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                                  <span>İzole Önizle</span>
                                </button>
                                {item.submissionType === 'url' && item.gameUrl ? (
                                  <a
                                    href={item.gameUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                                  >
                                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                                    <span>Bağlantıyı Aç</span>
                                  </a>
                                ) : item.fileUrl ? (
                                  <a
                                    href={item.fileUrl}
                                    download={item.fileName}
                                    className="inline-flex items-center gap-1 text-xs text-slate-400 hover:text-white"
                                  >
                                    <Download className="w-3 h-3" aria-hidden="true" />
                                    <span>{item.fileName || 'Dosyayı İndir'}</span>
                                  </a>
                                ) : null}
                              </td>
                              <td className="py-4 px-4 whitespace-nowrap">
                                {userRole === 'teacher' ? (
                                  <select
                                    aria-label={`${item.gameTitle} inceleme durumu`}
                                    value={item.teacherStatus}
                                    disabled={savingId === item.id}
                                    onChange={(e) =>
                                      handleStatusChange(item, e.target.value as TeacherReviewStatus)
                                    }
                                    className="px-2.5 py-1.5 text-xs font-semibold bg-[#0B1120] border border-slate-700 rounded-md text-white"
                                  >
                                    {STATUS_OPTIONS.map((st) => (
                                      <option key={st} value={st}>
                                        {st}
                                      </option>
                                    ))}
                                  </select>
                                ) : (
                                  <div className="text-xs">
                                    <span className="font-semibold text-sky-400">
                                      {item.teacherStatus}
                                    </span>
                                    {item.teacherScore !== null &&
                                      item.teacherScore !== undefined && (
                                        <p className="font-mono text-slate-400 mt-0.5">
                                          Puan: {item.teacherScore}/100
                                        </p>
                                      )}
                                  </div>
                                )}
                              </td>
                              <td className="py-4 px-6 text-right whitespace-nowrap">
                                {canDelete && (
                                  <button
                                    type="button"
                                    disabled={deletingId === item.id}
                                    aria-label={`${item.gameTitle} kaydını sil`}
                                    onClick={() => handleDelete(item.id)}
                                    className="p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-40 rounded-md transition-colors"
                                  >
                                    <Trash2 className="w-4 h-4" aria-hidden="true" />
                                  </button>
                                )}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>
      )}

      <SandboxedGamePreviewModal game={previewGame} onClose={() => setPreviewGame(null)} />
    </div>
  );
};
