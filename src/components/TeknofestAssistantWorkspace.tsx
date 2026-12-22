import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  BookmarkCheck,
  Calendar,
  Download,
  ExternalLink,
  FileText,
  Lightbulb,
  Loader2,
  MessageSquare,
  Printer,
  Send,
  Trash2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { StudentRecord, TeknofestAiOutput, TeknofestProjectDraft } from '../types/portal.ts';
import {
  buildClassCategoryFilterOptions,
  formatProjectGradeSectionLabel,
  groupProjectsByGradeAndClass,
  normalizeSectionForGrade,
  parseClassCategory,
  SECTION_LETTER_OPTIONS,
  STANDARD_GRADE_OPTIONS,
} from '../utils/classCategorization.ts';
import {
  OFFICIAL_BIBLIOGRAPHY_SOURCES,
  TUBITAK_2204A_SUMMARY,
  TUBITAK_4006_SUMMARY,
} from '../utils/sourceFeeds.ts';

interface TeknofestAssistantWorkspaceProps {
  projects: TeknofestProjectDraft[];
  studentProfile: StudentRecord | null;
  userFullName?: string;
  onProjectSaved: (project: TeknofestProjectDraft) => void;
  onProjectDeleted: (id: string) => void;
}

export const TeknofestAssistantWorkspace: React.FC<TeknofestAssistantWorkspaceProps> = ({
  projects,
  studentProfile,
  userFullName,
  onProjectSaved,
  onProjectDeleted,
}) => {
  const [studentName, setStudentName] = useState(
    studentProfile
      ? `${studentProfile.firstName} ${studentProfile.lastName}`
      : (userFullName ?? ''),
  );
  const [projGrade, setProjGrade] = useState(studentProfile?.grade ?? '10. Sınıf');
  const [projSection, setProjSection] = useState(
    studentProfile
      ? normalizeSectionForGrade(studentProfile.grade, studentProfile.section)
      : 'A',
  );
  const [projBranch, setProjBranch] = useState(
    studentProfile?.branch ?? 'Bilişim Teknolojileri',
  );
  const gradeSection = formatProjectGradeSectionLabel(projGrade, projSection, projBranch);
  const [gradeLevel, setGradeLevel] = useState('Lise');
  const [targetInstitution, setTargetInstitution] = useState('TEKNOFEST ve TÜBİTAK 2204-A');
  const [idea, setIdea] = useState('');
  const [purpose, setPurpose] = useState('');
  const [targetAudience, setTargetAudience] = useState('');
  const [problem, setProblem] = useState('');
  const [technology, setTechnology] = useState('');
  const [draftClassFilter, setDraftClassFilter] = useState('Tümü');

  const [isGenerating, setIsGenerating] = useState(false);
  const [isSavingDraft, setIsSavingDraft] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [generatedOutput, setGeneratedOutput] = useState<TeknofestAiOutput | null>(
    projects[0]?.aiResult ?? null,
  );
  const [selectedDraftId, setSelectedDraftId] = useState<string | null>(projects[0]?.id ?? null);
  const [saveFeedback, setSaveFeedback] = useState<string | null>(null);
  const syncedProfileIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!studentProfile || syncedProfileIdRef.current === studentProfile.id) return;
    syncedProfileIdRef.current = studentProfile.id;
    setStudentName((prev) => prev || `${studentProfile.firstName} ${studentProfile.lastName}`);
    setProjGrade(studentProfile.grade);
    setProjSection(normalizeSectionForGrade(studentProfile.grade, studentProfile.section));
    setProjBranch(studentProfile.branch);
  }, [studentProfile]);

  const activeDraft = selectedDraftId
    ? projects.find((p) => p.id === selectedDraftId) ?? null
    : null;

  const projectClassOptions = useMemo(
    () =>
      buildClassCategoryFilterOptions({
        classCodesFromItems: projects.map(
          (p) => parseClassCategory(undefined, p.gradeSection).classCode,
        ),
      }),
    [projects],
  );

  const groupedDraftFolders = useMemo(() => {
    const filtered =
      draftClassFilter === 'Tümü'
        ? projects
        : projects.filter(
            (p) => parseClassCategory(undefined, p.gradeSection).classCode === draftClassFilter,
          );
    return groupProjectsByGradeAndClass(filtered);
  }, [projects, draftClassFilter]);

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSaveFeedback(null);

    if (!idea.trim() || !purpose.trim() || !targetAudience.trim()) {
      setErrorMsg('Lütfen proje fikri, amacı ve hedef kitlesi alanlarını doldurun.');
      return;
    }

    setIsGenerating(true);
    try {
      const res = await authFetch('/api/ai/project-assistant', {
        method: 'POST',
        body: JSON.stringify({
          idea,
          purpose,
          targetAudience,
          problem,
          technology,
          gradeLevel,
          targetInstitution,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Proje taslağı oluşturulurken bir hata oluştu.');
        return;
      }
      setGeneratedOutput(data.aiResult as TeknofestAiOutput);
      setSelectedDraftId(null);
    } catch {
      setErrorMsg('Sunucuyla bağlantı kurulamadı.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSaveDraft = async () => {
    if (!generatedOutput || isSavingDraft) return;
    setSaveFeedback(null);
    setErrorMsg(null);
    setIsSavingDraft(true);

    try {
      const res = await authFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          studentName: studentName.trim() || 'Öğrenci Ekibi',
          gradeSection: gradeSection.trim() || 'Lise',
          gradeLevel,
          targetInstitution,
          idea: idea.trim() || generatedOutput.projectTitle,
          purpose: purpose.trim() || generatedOutput.problemStatement,
          targetAudience: targetAudience.trim() || 'Öğrenciler',
          problem: problem.trim() || generatedOutput.problemStatement,
          technology: technology.trim() || generatedOutput.techStack.join(', '),
          aiResult: generatedOutput,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Proje taslağı kaydedilemedi.');
        return;
      }
      onProjectSaved(data.project as TeknofestProjectDraft);
      setSelectedDraftId(data.project.id);
      setSaveFeedback('Proje taslağı ve rapor şablonu veritabanı arşivine kaydedildi.');
    } catch {
      setErrorMsg('Taslak kaydedilirken sunucuyla bağlantı kurulamadı.');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleDirectSubmitProject = async () => {
    if (isSavingDraft || isGenerating) return;
    setSaveFeedback(null);
    setErrorMsg(null);

    if (!idea.trim() || !purpose.trim()) {
      setErrorMsg('Doğrudan göndermek için en azından Proje Fikri ve Amacı alanlarını doldurun.');
      return;
    }

    setIsSavingDraft(true);
    try {
      const res = await authFetch('/api/projects', {
        method: 'POST',
        body: JSON.stringify({
          studentName: studentName.trim() || userFullName || 'Öğrenci Ekibi',
          gradeSection: gradeSection.trim() || 'Lise',
          gradeLevel,
          targetInstitution,
          idea: idea.trim(),
          purpose: purpose.trim(),
          targetAudience: targetAudience.trim() || 'Öğrenciler ve okul topluluğu',
          problem: problem.trim() || purpose.trim(),
          technology: technology.trim() || 'Yazılım / Web / Donanım',
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Proje öğretmen paneline gönderilemedi.');
        return;
      }
      const saved = data.project as TeknofestProjectDraft;
      onProjectSaved(saved);
      setGeneratedOutput(saved.aiResult);
      setSelectedDraftId(saved.id);
      setSaveFeedback('Projeniz doğrudan öğretmen değerlendirme paneline gönderildi.');
    } catch {
      setErrorMsg('Proje gönderilirken sunucuyla bağlantı kurulamadı.');
    } finally {
      setIsSavingDraft(false);
    }
  };

  const handleDeleteDraft = async (id: string) => {
    setErrorMsg(null);
    setDeletingId(id);
    try {
      const res = await authFetch(`/api/projects/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrorMsg(data.error || 'Proje taslağı silinemedi.');
        return;
      }
      onProjectDeleted(id);
      if (selectedDraftId === id) {
        setSelectedDraftId(null);
      }
    } catch {
      setErrorMsg('Taslak silinirken sunucuyla bağlantı kurulamadı.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleDownloadTemplate = () => {
    if (!generatedOutput) return;
    const lines: string[] = [
      `PROJE BAŞLIĞI: ${generatedOutput.projectTitle}`,
      `ÖĞRENCİ / EKİP: ${studentName || 'Belirtilmedi'} (${gradeSection})`,
      '',
      '=== ÖNERİLEN YARIŞMA KATEGORİLERİ ===',
      ...generatedOutput.recommendedCategories.map(
        (c) => `- ${c.competition} | ${c.category} (${c.level}): ${c.matchReason}`,
      ),
      '',
      '=== ÖZGÜN DEĞER ===',
      generatedOutput.originality,
      '',
      '=== PROBLEM TANIMI ===',
      generatedOutput.problemStatement,
      '',
      '=== YÖNTEM ===',
      generatedOutput.methodology,
      '',
      '=== TEKNOLOJİ YIĞINI ===',
      generatedOutput.techStack.join(', '),
      '',
      '=== İŞ-ZAMAN ÇİZELGESİ ===',
      ...generatedOutput.timeline.map((t) => `- ${t.phase} (${t.duration}): ${t.deliverable}`),
      '',
      '=== ÖN DEĞERLENDİRME RAPORU ŞABLONU ===',
      ...generatedOutput.reportTemplate.flatMap((sec) => [
        `\n## ${sec.sectionTitle}`,
        `[Yazım Rehberi]: ${sec.guidance}`,
        sec.draftContent,
      ]),
    ];

    const blob = new Blob([lines.join('\n')], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'teknofest-tubitak-rapor-taslagi.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleLoadDraft = (draft: TeknofestProjectDraft) => {
    setSelectedDraftId(draft.id);
    setStudentName(draft.studentName);
    const parsed = parseClassCategory(undefined, draft.gradeSection);
    if (parsed.gradeNumber >= 5 && parsed.gradeNumber <= 12) {
      setProjGrade(parsed.grade);
      setProjSection(parsed.section);
    }
    const branchPart = draft.gradeSection.split('·')[1]?.trim();
    if (branchPart) {
      setProjBranch(branchPart);
    }
    setGradeLevel(draft.gradeLevel);
    setTargetInstitution(draft.targetInstitution);
    setIdea(draft.idea);
    setPurpose(draft.purpose);
    setTargetAudience(draft.targetAudience);
    setProblem(draft.problem);
    setTechnology(draft.technology);
    setGeneratedOutput(draft.aiResult);
    setSaveFeedback(null);
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
          Güncel Yarışma Araştırması · Taslak ve Ön Değerlendirme Raporu
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
          TEKNOFEST &amp; TÜBİTAK Proje Asistanı
        </h1>
        <p className="text-sm text-slate-400 mt-1.5 max-w-3xl">
          Proje fikrini, amacını ve hedef kitleni gir; sistem güncel TEKNOFEST, TÜBİTAK 2204-A ve
          TÜBİTAK 4006 Bilim Fuarı kılavuzlarını inceleyerek en uygun yarışma kategorilerini
          önersin ve jüri formatına uygun rapor şablonunu oluştursun.
        </p>
      </div>

      {/* TÜBİTAK 2204-A & 4006 Bilim Fuarları Resmi Rehberleri */}
      <section aria-label="TÜBİTAK Resmi Yarışma ve Kılavuz Rehberi" className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-sky-400">TÜBİTAK BİDEB · Resmi Yarışma</p>
              <h2 className="text-sm font-bold text-white mt-0.5">{TUBITAK_2204A_SUMMARY.title}</h2>
            </div>
            <a
              href={TUBITAK_2204A_SUMMARY.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0B1120] border border-slate-700 hover:border-sky-500 text-sky-300 text-xs font-semibold rounded-lg shrink-0"
            >
              <span>Şartnameyi Aç</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
          <ul className="space-y-1.5 text-xs text-slate-300 list-disc pl-4">
            {TUBITAK_2204A_SUMMARY.highlights.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
          <div className="flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-mono text-amber-400">TÜBİTAK 4006 · Resmi Kılavuz (PDF)</p>
              <h2 className="text-sm font-bold text-white mt-0.5">{TUBITAK_4006_SUMMARY.title}</h2>
            </div>
            <a
              href={TUBITAK_4006_SUMMARY.url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 px-2.5 py-1 bg-[#0B1120] border border-slate-700 hover:border-amber-400 text-amber-300 text-xs font-semibold rounded-lg shrink-0"
            >
              <span>Kılavuzu İndir</span>
              <ExternalLink className="w-3 h-3" aria-hidden="true" />
            </a>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {TUBITAK_4006_SUMMARY.subProjectTypes.map((sub) => (
              <div key={sub.name} className="p-2.5 bg-[#0B1120] border border-slate-800 rounded-lg">
                <p className="text-xs font-bold text-white">{sub.name}</p>
                <p className="text-[11px] text-slate-400 mt-0.5 leading-snug">{sub.summary}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-6">
          <form
            onSubmit={handleGenerate}
            className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h2 className="text-base font-bold text-white">Proje Bilgilerini Gir</h2>
              <Lightbulb className="w-5 h-5 text-amber-400" aria-hidden="true" />
            </div>

            {errorMsg && (
              <div role="alert" className="p-3 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs rounded-lg">
                {errorMsg}
              </div>
            )}

            <div className="space-y-3">
              <div>
                <label htmlFor="proj-student" className="block text-xs font-medium text-slate-300 mb-1">
                  Öğrenci / Ekip Adı
                </label>
                <input
                  id="proj-student"
                  type="text"
                  value={studentName}
                  onChange={(e) => setStudentName(e.target.value)}
                  placeholder="Örn. Ayşe Çelik"
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="proj-grade" className="block text-xs font-medium text-slate-300 mb-1">
                    Sınıf
                  </label>
                  <select
                    id="proj-grade"
                    value={projGrade}
                    onChange={(e) => {
                      const next = e.target.value;
                      setProjGrade(next);
                      const num = parseInt(next, 10);
                      if (num >= 5 && num <= 8) setGradeLevel('Ortaokul');
                      else if (num >= 9) setGradeLevel('Lise');
                    }}
                    className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    {STANDARD_GRADE_OPTIONS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="proj-section" className="block text-xs font-medium text-slate-300 mb-1">
                    Şube ({parseClassCategory(projGrade, projSection).classCode})
                  </label>
                  <select
                    id="proj-section"
                    value={projSection}
                    onChange={(e) => setProjSection(e.target.value)}
                    className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                  >
                    {SECTION_LETTER_OPTIONS.map((sec) => (
                      <option key={sec} value={sec}>
                        {sec} Şubesi
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="proj-level" className="block text-xs font-medium text-slate-300 mb-1">
                  Öğrenim Düzeyi
                </label>
                <select
                  id="proj-level"
                  value={gradeLevel}
                  onChange={(e) => setGradeLevel(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  <option value="Ortaokul">Ortaokul (TÜBİTAK 2204-B / TEKNOFEST)</option>
                  <option value="Lise">Lise (TÜBİTAK 2204-A / TEKNOFEST)</option>
                </select>
              </div>
              <div>
                <label htmlFor="proj-inst" className="block text-xs font-medium text-slate-300 mb-1">
                  Hedef Yarışma
                </label>
                <select
                  id="proj-inst"
                  value={targetInstitution}
                  onChange={(e) => setTargetInstitution(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
                >
                  <option value="TEKNOFEST ve TÜBİTAK 2204-A">TEKNOFEST ve TÜBİTAK 2204</option>
                  <option value="Yalnızca TEKNOFEST">TEKNOFEST</option>
                  <option value="TÜBİTAK 2204-A / 2204-B">TÜBİTAK 2204-A / 2204-B</option>
                  <option value="TÜBİTAK 4006 Bilim Fuarı">TÜBİTAK 4006 Bilim Fuarı</option>
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="proj-idea" className="block text-xs font-medium text-slate-300 mb-1">
                Proje Fikri *
              </label>
              <textarea
                id="proj-idea"
                rows={3}
                value={idea}
                onChange={(e) => setIdea(e.target.value)}
                placeholder="Örn. Okul koridorlarındaki geri dönüşüm kutularına atılan atıkları kamerayla ayırt edip sesli yönlendirme yapan akıllı sistem..."
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div>
              <label htmlFor="proj-purpose" className="block text-xs font-medium text-slate-300 mb-1">
                Projenin Amacı *
              </label>
              <textarea
                id="proj-purpose"
                rows={2}
                value={purpose}
                onChange={(e) => setPurpose(e.target.value)}
                placeholder="Örn. Yanlış kutuya atılan atık oranını düşürmek ve geri dönüşüm bilinci kazandırmak..."
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div>
              <label htmlFor="proj-audience" className="block text-xs font-medium text-slate-300 mb-1">
                Hedef Kitle *
              </label>
              <input
                id="proj-audience"
                type="text"
                value={targetAudience}
                onChange={(e) => setTargetAudience(e.target.value)}
                placeholder="Örn. Lise öğrencileri, öğretmenler ve okul idaresi"
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div>
              <label htmlFor="proj-problem" className="block text-xs font-medium text-slate-300 mb-1">
                Çözdüğü Problem (İsteğe Bağlı)
              </label>
              <input
                id="proj-problem"
                type="text"
                value={problem}
                onChange={(e) => setProblem(e.target.value)}
                placeholder="Örn. Elektronik atıklar ile plastikler aynı kutuya atılıyor"
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div>
              <label htmlFor="proj-tech" className="block text-xs font-medium text-slate-300 mb-1">
                Planlanan Teknolojiler (İsteğe Bağlı)
              </label>
              <input
                id="proj-tech"
                type="text"
                value={technology}
                onChange={(e) => setTechnology(e.target.value)}
                placeholder="Örn. Python, OpenCV, Arduino, Sensörler..."
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <div className="space-y-2.5">
              <button
                type="submit"
                disabled={isGenerating || isSavingDraft}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg transition-colors"
              >
                {isGenerating ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Yarışma Kategorileri Araştırılıyor...</span>
                  </>
                ) : (
                  <>
                    <Award className="w-4 h-4" aria-hidden="true" />
                    <span>Kategori Öner ve Rapor Şablonu Üret</span>
                  </>
                )}
              </button>

              <button
                type="button"
                disabled={isGenerating || isSavingDraft}
                onClick={handleDirectSubmitProject}
                className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 bg-emerald-700 hover:bg-emerald-600 disabled:opacity-60 text-white text-xs sm:text-sm font-semibold rounded-lg transition-colors"
              >
                <Send className="w-4 h-4" aria-hidden="true" />
                <span>{isSavingDraft ? 'Gönderiliyor...' : 'Öğretmene Doğrudan Gönder (AI Olmadan)'}</span>
              </button>
            </div>
          </form>

          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">
                Sınıflara Göre Proje Taslakları ({projects.length})
              </h3>
              {draftClassFilter !== 'Tümü' && (
                <button
                  type="button"
                  onClick={() => setDraftClassFilter('Tümü')}
                  className="text-[11px] font-semibold text-sky-400 hover:underline"
                >
                  Tümünü Göster
                </button>
              )}
            </div>

            <div className="flex flex-wrap gap-1.5" role="group" aria-label="Taslak sınıf filtreleri">
              <button
                type="button"
                onClick={() => setDraftClassFilter('Tümü')}
                className={`px-2 py-1 text-[11px] font-semibold rounded-md border ${
                  draftClassFilter === 'Tümü'
                    ? 'bg-blue-600 border-blue-500 text-white'
                    : 'bg-[#0B1120] border-slate-700 text-slate-300'
                }`}
              >
                Tümü ({projects.length})
              </button>
              {projectClassOptions.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() =>
                    setDraftClassFilter((prev) => (prev === opt.code ? 'Tümü' : opt.code))
                  }
                  className={`px-2 py-1 text-[11px] font-semibold rounded-md border ${
                    draftClassFilter === opt.code
                      ? 'bg-blue-600 border-blue-500 text-white'
                      : opt.count > 0
                        ? 'bg-[#0B1120] border-sky-700/60 text-sky-300'
                        : 'bg-[#0B1120] border-slate-800 text-slate-500'
                  }`}
                >
                  {opt.code}
                  {opt.count > 0 ? ` (${opt.count})` : ''}
                </button>
              ))}
            </div>

            {groupedDraftFolders.length === 0 ? (
              <p className="text-xs text-slate-400">Bu kategoride kayıtlı proje taslağı yok.</p>
            ) : (
              <div className="space-y-4">
                {groupedDraftFolders.map((gradeFolder) => (
                  <div key={gradeFolder.grade} className="space-y-2">
                    <div className="flex items-center justify-between border-b border-slate-800 pb-1">
                      <span className="text-xs font-bold text-sky-400">{gradeFolder.grade}</span>
                      <span className="text-[11px] font-mono text-slate-400">
                        {gradeFolder.totalProjects} Proje
                      </span>
                    </div>
                    <div className="space-y-2.5">
                      {gradeFolder.classes.map((clsBucket) => (
                        <div
                          key={clsBucket.classCode}
                          className="p-2.5 bg-[#0B1120] border border-slate-800 rounded-lg space-y-1.5"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-[11px] font-bold text-white">
                              {clsBucket.label}
                            </span>
                            <span className="text-[11px] font-mono text-slate-400">
                              {clsBucket.projects.length}
                            </span>
                          </div>
                          <ul className="divide-y divide-slate-800/80">
                            {clsBucket.projects.map((draft) => (
                              <li key={draft.id} className="py-1.5 flex items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => handleLoadDraft(draft)}
                                  className={`text-left flex-1 rounded-md p-1.5 transition-colors ${
                                    selectedDraftId === draft.id
                                      ? 'bg-blue-950/60'
                                      : 'hover:bg-[#111A2E]'
                                  }`}
                                >
                                  <p className="text-xs font-semibold text-white line-clamp-1">
                                    {draft.aiResult.projectTitle}
                                  </p>
                                  <p className="text-[11px] text-slate-400 mt-0.5">
                                    {draft.studentName} · {clsBucket.classCode}
                                  </p>
                                </button>
                                <button
                                  type="button"
                                  disabled={deletingId === draft.id}
                                  aria-label={`${draft.aiResult.projectTitle} taslağını sil`}
                                  onClick={() => handleDeleteDraft(draft.id)}
                                  className="p-1.5 text-slate-500 hover:text-rose-400 disabled:opacity-40"
                                >
                                  <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <div className="lg:col-span-7 space-y-6">
          {!generatedOutput ? (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-12 text-center space-y-3">
              <FileText className="w-9 h-9 text-slate-500 mx-auto" aria-hidden="true" />
              <h2 className="text-lg font-bold text-white">
                Proje Taslağı ve Rapor Şablonu Burada Hazırlanacak
              </h2>
              <p className="text-sm text-slate-400 max-w-md mx-auto">
                Soldaki forma proje fikrini, amacını ve hedef kitleni yazıp başlattığında TEKNOFEST
                ve TÜBİTAK jürilerinin değerlendirdiği başlıklar otomatik oluşur.
              </p>
            </div>
          ) : (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 sm:p-8 space-y-7">
              <div className="flex flex-col gap-4 border-b border-slate-800 pb-5">
                <div>
                  <p className="text-xs font-semibold text-sky-400">
                    Önerilen Resmi Proje Taslağı
                  </p>
                  <h2 className="text-xl sm:text-2xl font-bold text-white mt-1">
                    {generatedOutput.projectTitle}
                  </h2>
                </div>

                <div className="flex flex-wrap items-center gap-2 no-print">
                  <button
                    type="button"
                    disabled={isSavingDraft}
                    onClick={handleSaveDraft}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    <BookmarkCheck className="w-4 h-4" aria-hidden="true" />
                    <span>{isSavingDraft ? 'Kaydediliyor...' : 'Taslağı Kaydet'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleDownloadTemplate}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Download className="w-4 h-4" aria-hidden="true" />
                    <span>Raporu İndir (.txt)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    <Printer className="w-4 h-4" aria-hidden="true" />
                    <span>Yazdır</span>
                  </button>
                </div>
              </div>

              {saveFeedback && (
                <div className="p-3 bg-emerald-950/60 border border-emerald-700 text-emerald-200 text-xs font-medium rounded-lg">
                  {saveFeedback}
                </div>
              )}

              {(activeDraft?.teacherFeedback ||
                (activeDraft?.teacherScore !== null &&
                  activeDraft?.teacherScore !== undefined)) && (
                <div className="p-4 bg-sky-950/40 border border-sky-700/60 rounded-xl space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-bold text-sky-300 flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4" aria-hidden="true" />
                      <span>Reis Bedir Öğretmen Değerlendirmesi</span>
                    </p>
                    {activeDraft?.teacherScore !== null &&
                      activeDraft?.teacherScore !== undefined && (
                        <span className="text-xs font-mono font-bold text-emerald-300 bg-emerald-950/70 border border-emerald-700/70 px-2.5 py-0.5 rounded-md">
                          Puan: {activeDraft.teacherScore} / 100
                        </span>
                      )}
                  </div>
                  {activeDraft?.teacherFeedback && (
                    <p className="text-sm text-slate-100 leading-relaxed whitespace-pre-line">
                      {activeDraft.teacherFeedback}
                    </p>
                  )}
                </div>
              )}

              <section className="space-y-3">
                <h3 className="text-sm font-bold text-white">Uygun Yarışma Kategorileri</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {generatedOutput.recommendedCategories.map((cat, idx) => (
                    <div
                      key={idx}
                      className="p-4 bg-[#0B1120] border border-slate-800 rounded-lg space-y-1.5"
                    >
                      <p className="text-xs font-semibold text-sky-400">
                        {cat.competition} · {cat.level}
                      </p>
                      <p className="text-sm font-bold text-white">{cat.category}</p>
                      <p className="text-xs text-slate-400 leading-relaxed">{cat.matchReason}</p>
                    </div>
                  ))}
                </div>
              </section>

              <section className="grid grid-cols-1 gap-5 border-t border-slate-800 pt-5">
                <div>
                  <h3 className="text-sm font-bold text-white">Özgün Değer ve Yenilik</h3>
                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                    {generatedOutput.originality}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Problem Tanımı</h3>
                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed">
                    {generatedOutput.problemStatement}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">Yöntem ve Teknik Yaklaşım</h3>
                  <p className="text-sm text-slate-300 mt-1.5 leading-relaxed whitespace-pre-line">
                    {generatedOutput.methodology}
                  </p>
                </div>
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Önerilen Teknolojiler ve Araçlar
                  </h3>
                  <p className="text-sm text-sky-300 mt-1.5 font-mono">
                    {generatedOutput.techStack.join(' · ')}
                  </p>
                </div>
              </section>

              {generatedOutput.timeline.length > 0 && (
                <section className="space-y-3 border-t border-slate-800 pt-5">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <Calendar className="w-4 h-4 text-sky-400" aria-hidden="true" />
                    <span>Proje İş-Zaman Çizelgesi</span>
                  </h3>
                  <div className="overflow-x-auto border border-slate-800 rounded-lg">
                    <table className="w-full text-left border-collapse text-sm">
                      <thead>
                        <tr className="bg-[#0B1120] border-b border-slate-800 text-xs font-semibold text-slate-400">
                          <th className="py-2.5 px-4">Aşama</th>
                          <th className="py-2.5 px-4">Süre</th>
                          <th className="py-2.5 px-4">Beklenen Çıktı</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800">
                        {generatedOutput.timeline.map((row, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 px-4 font-medium text-white">{row.phase}</td>
                            <td className="py-2.5 px-4 font-mono text-xs text-slate-400 whitespace-nowrap">
                              {row.duration}
                            </td>
                            <td className="py-2.5 px-4 text-slate-300">{row.deliverable}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              )}

              <section className="space-y-4 border-t border-slate-800 pt-5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Ön Değerlendirme Raporu Şablonu
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Aşağıdaki bölümleri kopyalayıp veya indirerek resmi başvuru formuna uyarlayabilirsiniz.
                  </p>
                </div>
                <div className="space-y-4">
                  {generatedOutput.reportTemplate.map((sec, idx) => (
                    <div key={idx} className="p-4 bg-[#0B1120] border border-slate-800 rounded-lg space-y-2">
                      <h4 className="text-sm font-bold text-white">{sec.sectionTitle}</h4>
                      <p className="text-xs text-sky-400 font-medium">
                        Yazım İpucu: {sec.guidance}
                      </p>
                      <p className="text-sm text-slate-300 leading-relaxed whitespace-pre-line">
                        {sec.draftContent}
                      </p>
                    </div>
                  ))}
                </div>
              </section>

              {generatedOutput.sources && generatedOutput.sources.length > 0 && (
                <section className="border-t border-slate-800 pt-4 space-y-2">
                  <h3 className="text-xs font-semibold text-slate-400">
                    Araştırılan Güncel Yarışma Kaynakları
                  </h3>
                  <ul className="flex flex-wrap gap-x-4 gap-y-1.5 text-xs">
                    {generatedOutput.sources.map((src, idx) => (
                      <li key={idx}>
                        <a
                          href={src.uri}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-sky-400 hover:underline"
                        >
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          <span>{src.title}</span>
                        </a>
                      </li>
                    ))}
                  </ul>
                </section>
              )}
            </div>
          )}
        </div>
      </div>
      <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-2.5">
        <h3 className="text-xs font-bold text-slate-300 uppercase tracking-wide">
          Resmi Yarışma ve Kılavuz Kaynakçası
        </h3>
        <ul className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          {OFFICIAL_BIBLIOGRAPHY_SOURCES.map((src) => (
            <li key={src.id} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg space-y-1">
              <p className="font-semibold text-white">{src.title}</p>
              <a
                href={src.url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-sky-400 hover:underline break-all"
              >
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                <span>{src.organization}</span>
              </a>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
