import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BarChart3,
  Loader2,
  PlusCircle,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { ExamField, ExamResult, ExamType, StudentRecord } from '../types/portal.ts';
import {
  calculateNet,
  clampQuestionCounts,
  computeExamSummary,
  getSubjectTemplates,
} from '../utils/examCalculations.ts';

interface TytAytWorkspaceProps {
  exams: ExamResult[];
  studentProfile: StudentRecord | null;
  onExamAdded: (exam: ExamResult) => void;
  onExamUpdated: (exam: ExamResult) => void;
  onExamDeleted: (id: string) => void;
}

export const TytAytWorkspace: React.FC<TytAytWorkspaceProps> = ({
  exams,
  studentProfile,
  onExamAdded,
  onExamUpdated,
  onExamDeleted,
}) => {
  const [studentName, setStudentName] = useState(
    studentProfile
      ? `${studentProfile.firstName} ${studentProfile.lastName} (${studentProfile.grade}-${studentProfile.section})`
      : '',
  );
  const [examName, setExamName] = useState('');
  const [examDate, setExamDate] = useState(new Date().toISOString().slice(0, 10));
  const [examType, setExamType] = useState<ExamType>('TYT');
  const [field, setField] = useState<ExamField>('Sayısal');

  const [subjectInputs, setSubjectInputs] = useState<
    Array<{ name: string; maxQuestions: number; correct: number; wrong: number }>
  >(() =>
    getSubjectTemplates('TYT', 'Sayısal').map((s) => ({
      ...s,
      correct: 0,
      wrong: 0,
    })),
  );

  const [selectedExamId, setSelectedExamId] = useState<string | null>(
    exams[exams.length - 1]?.id ?? null,
  );
  const [formError, setFormError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const syncedProfileIdRef = useRef<number | null>(null);

  useEffect(() => {
    if (!studentProfile || syncedProfileIdRef.current === studentProfile.id) return;
    syncedProfileIdRef.current = studentProfile.id;
    setStudentName(
      (prev) =>
        prev ||
        `${studentProfile.firstName} ${studentProfile.lastName} (${studentProfile.grade}-${studentProfile.section})`,
    );
  }, [studentProfile]);

  useEffect(() => {
    const templates = getSubjectTemplates(examType, field);
    setSubjectInputs(
      templates.map((t) => ({
        name: t.name,
        maxQuestions: t.maxQuestions,
        correct: 0,
        wrong: 0,
      })),
    );
  }, [examType, field]);

  useEffect(() => {
    if (!selectedExamId && exams.length > 0) {
      setSelectedExamId(exams[exams.length - 1].id);
    }
  }, [exams, selectedExamId]);

  const liveSummary = useMemo(
    () => computeExamSummary(examType, subjectInputs),
    [examType, subjectInputs],
  );

  const selectedExam = useMemo(
    () => exams.find((e) => e.id === selectedExamId) ?? exams[exams.length - 1] ?? null,
    [exams, selectedExamId],
  );

  const handleCountChange = (idx: number, key: 'correct' | 'wrong', rawVal: string) => {
    const parsed = parseInt(rawVal || '0', 10);
    setSubjectInputs((prev) =>
      prev.map((row, i) => {
        if (i !== idx) return row;
        const nextCorrect = key === 'correct' ? parsed : row.correct;
        const nextWrong = key === 'wrong' ? parsed : row.wrong;
        const clamped = clampQuestionCounts(nextCorrect, nextWrong, row.maxQuestions);
        return {
          ...row,
          correct: clamped.correct,
          wrong: clamped.wrong,
        };
      }),
    );
  };

  const handleSaveExam = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!studentName.trim() || !examName.trim()) {
      setFormError('Lütfen öğrenci adı ve deneme adını girin.');
      return;
    }

    setIsSaving(true);
    try {
      const res = await authFetch('/api/exams', {
        method: 'POST',
        body: JSON.stringify({
          studentName: studentName.trim(),
          examName: examName.trim(),
          examDate,
          examType,
          field,
          subjects: subjectInputs,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setFormError(data.error || 'Deneme kaydedilemedi.');
        return;
      }
      const created = data.exam as ExamResult;
      onExamAdded(created);
      setSelectedExamId(created.id);
      setExamName('');
    } catch {
      setFormError('Sunucu bağlantısı sağlanamadı.');
    } finally {
      setIsSaving(false);
    }
  };

  const handleRunAiAnalysis = async () => {
    if (!selectedExam) return;
    setActionError(null);
    setIsAnalyzing(true);
    try {
      const res = await authFetch('/api/ai/exam-analysis', {
        method: 'POST',
        body: JSON.stringify({ examId: selectedExam.id }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.exam) {
        setActionError(data.error || 'Yapay zeka analizi şu anda üretilemedi.');
        return;
      }
      onExamUpdated(data.exam as ExamResult);
    } catch {
      setActionError('Analiz istenirken sunucuya bağlanılamadı.');
    } finally {
      setIsAnalyzing(false);
    }
  };

  const handleDeleteExam = async (id: string) => {
    setActionError(null);
    setDeletingId(id);
    try {
      const res = await authFetch(`/api/exams/${id}`, { method: 'DELETE' });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setActionError(data.error || 'Deneme kaydı silinemedi.');
        return;
      }
      onExamDeleted(id);
      if (selectedExamId === id) {
        setSelectedExamId(null);
      }
    } catch {
      setActionError('Silme işlemi sırasında sunucuya bağlanılamadı.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6">
        <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
          TYT · AYT · YDT (Yabancı Dil) Deneme Takibi
        </p>
        <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
          TYT &amp; AYT Deneme Sonuç Analizi
        </h1>
        <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
          Doğru ve yanlış sayılarını gir; sistem ÖSYM 4 yanlış 1 doğru kuralıyla netlerini
          hesaplasın, ders bazlı grafiklerini çizsin ve sana özel haftalık çalışma analizi üretsin.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <form
          onSubmit={handleSaveExam}
          className="lg:col-span-5 bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5"
        >
          <h2 className="text-base font-bold text-white border-b border-slate-800 pb-3">
            Yeni Deneme Sonucu Ekle
          </h2>

          {formError && (
            <div role="alert" className="p-3 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs rounded-lg">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="exam-student" className="block text-xs font-medium text-slate-300 mb-1">
                Öğrenci Adı Soyadı
              </label>
              <input
                id="exam-student"
                type="text"
                value={studentName}
                onChange={(e) => setStudentName(e.target.value)}
                placeholder="Örn. Selin Demir (12-A)"
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>
            <div>
              <label htmlFor="exam-date" className="block text-xs font-medium text-slate-300 mb-1">
                Deneme Tarihi
              </label>
              <input
                id="exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg font-mono text-white"
              />
            </div>
          </div>

          <div>
            <label htmlFor="exam-name" className="block text-xs font-medium text-slate-300 mb-1">
              Deneme Adı / Yayını
            </label>
            <input
              id="exam-name"
              type="text"
              value={examName}
              onChange={(e) => setExamName(e.target.value)}
              placeholder="Örn. Kurumsal TYT Deneme - 3"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="exam-type" className="block text-xs font-medium text-slate-300 mb-1">
                Sınav Türü
              </label>
              <select
                id="exam-type"
                value={examType}
                onChange={(e) => setExamType(e.target.value as ExamType)}
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              >
                <option value="TYT">TYT (120 Soru)</option>
                <option value="AYT">AYT / YDT (80 Soru)</option>
              </select>
            </div>
            <div>
              <label htmlFor="exam-field" className="block text-xs font-medium text-slate-300 mb-1">
                Alan / Puan Türü
              </label>
              <select
                id="exam-field"
                value={field}
                onChange={(e) => setField(e.target.value as ExamField)}
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              >
                <option value="Sayısal">Sayısal</option>
                <option value="Eşit Ağırlık">Eşit Ağırlık</option>
                <option value="Sözel">Sözel</option>
                <option value="Yabancı Dil">Yabancı Dil (YDT)</option>
              </select>
            </div>
          </div>

          <div className="border border-slate-800 rounded-lg overflow-hidden">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-[#0B1120] border-b border-slate-800 text-slate-400 font-semibold">
                  <th className="py-2 px-3">Ders (Soru)</th>
                  <th className="py-2 px-2 text-center">Doğru</th>
                  <th className="py-2 px-2 text-center">Yanlış</th>
                  <th className="py-2 px-3 text-right">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {subjectInputs.map((row, idx) => {
                  const net = calculateNet(row.correct, row.wrong, row.maxQuestions);
                  return (
                    <tr key={row.name}>
                      <td className="py-2.5 px-3 font-medium text-white">
                        {row.name}{' '}
                        <span className="text-slate-500 font-mono">({row.maxQuestions})</span>
                      </td>
                      <td className="py-2 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={row.maxQuestions}
                          aria-label={`${row.name} doğru sayısı`}
                          value={row.correct}
                          onChange={(e) => handleCountChange(idx, 'correct', e.target.value)}
                          className="w-14 px-2 py-1 text-center font-mono bg-[#0B1120] border border-slate-700 rounded text-white"
                        />
                      </td>
                      <td className="py-2 px-2 text-center">
                        <input
                          type="number"
                          min={0}
                          max={row.maxQuestions}
                          aria-label={`${row.name} yanlış sayısı`}
                          value={row.wrong}
                          onChange={(e) => handleCountChange(idx, 'wrong', e.target.value)}
                          className="w-14 px-2 py-1 text-center font-mono bg-[#0B1120] border border-slate-700 rounded text-white"
                        />
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-sky-400 tabular-nums">
                        {net.toFixed(2)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="p-3.5 bg-[#0B1120] border border-slate-800 rounded-lg flex items-center justify-between text-sm">
            <div>
              <p className="text-xs text-slate-400">Anlık Toplam Net</p>
              <p className="font-mono font-bold text-white text-lg tabular-nums">
                {liveSummary.totalNet.toFixed(2)} / {liveSummary.maxTotalQuestions}
              </p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-400">Tahmini Puan</p>
              <p className="font-mono font-bold text-sky-400 text-lg tabular-nums">
                {liveSummary.estimatedScore.toFixed(2)}
              </p>
            </div>
          </div>

          <button
            type="submit"
            disabled={isSaving}
            className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-lg"
          >
            <PlusCircle className="w-4 h-4" aria-hidden="true" />
            <span>{isSaving ? 'Kaydediliyor...' : 'Deneme Sonucunu Kaydet'}</span>
          </button>
        </form>

        <div className="lg:col-span-7 space-y-6">
          {actionError && (
            <div
              role="alert"
              className="p-3.5 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs font-medium rounded-xl flex items-center justify-between gap-2"
            >
              <span className="flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>{actionError}</span>
              </span>
              <button
                type="button"
                aria-label="Hata mesajını kapat"
                onClick={() => setActionError(null)}
                className="p-1 text-rose-300 hover:text-white"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          )}

          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-white">
              Kayıtlı Denemeler ({exams.length})
            </h2>

            {exams.length === 0 ? (
              <p className="text-sm text-slate-400 py-4">
                Henüz kayıtlı deneme sonucu yok. Soldaki formdan ilk denemeni ekleyebilirsin.
              </p>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                {exams.map((ex) => {
                  const isActive = selectedExam?.id === ex.id;
                  return (
                    <div
                      key={ex.id}
                      className={`p-3.5 rounded-lg border flex items-start justify-between gap-2 transition-colors ${
                        isActive
                          ? 'bg-blue-950/60 border-blue-500'
                          : 'bg-[#0B1120] border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setSelectedExamId(ex.id)}
                        className="text-left flex-1"
                      >
                        <p className="text-xs font-medium text-slate-400 font-mono">
                          {ex.examType} · {ex.field} · {ex.examDate}
                        </p>
                        <p className="text-sm font-bold text-white mt-0.5">{ex.examName}</p>
                        <p className="text-xs font-mono text-sky-400 font-semibold mt-1 tabular-nums">
                          {ex.totalNet.toFixed(2)} Net · {ex.estimatedScore.toFixed(1)} Puan
                        </p>
                      </button>
                      <button
                        type="button"
                        disabled={deletingId === ex.id}
                        aria-label={`${ex.examName} denemesini sil`}
                        onClick={() => handleDeleteExam(ex.id)}
                        className="p-1 text-slate-500 hover:text-rose-400 disabled:opacity-40"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {selectedExam && (
            <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
                <div>
                  <p className="text-xs font-semibold text-sky-400">
                    {selectedExam.studentName} · {selectedExam.examType} ({selectedExam.field})
                  </p>
                  <h2 className="text-xl font-bold text-white mt-0.5">
                    {selectedExam.examName}
                  </h2>
                </div>
                <div className="flex items-center gap-4 text-right font-mono tabular-nums">
                  <div>
                    <p className="text-xs text-slate-400">Toplam Net</p>
                    <p className="text-xl font-bold text-white">
                      {selectedExam.totalNet.toFixed(2)}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-slate-400">Başarı</p>
                    <p className="text-xl font-bold text-sky-400">
                      %{selectedExam.accuracyPercent}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <BarChart3 className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>Ders Bazlı Net Performansı</span>
                </h3>
                <div className="space-y-3">
                  {selectedExam.subjects.map((sub) => {
                    const pct =
                      sub.maxQuestions > 0
                        ? Math.max(0, Math.min(100, (sub.net / sub.maxQuestions) * 100))
                        : 0;
                    return (
                      <div key={sub.name} className="space-y-1">
                        <div className="flex items-center justify-between text-xs">
                          <span className="font-semibold text-slate-200">{sub.name}</span>
                          <span className="font-mono text-slate-400 tabular-nums">
                            {sub.correct}D · {sub.wrong}Y ·{' '}
                            <strong className="text-white">
                              {sub.net.toFixed(2)} / {sub.maxQuestions} Net
                            </strong>
                          </span>
                        </div>
                        <div className="h-2.5 bg-[#0B1120] rounded-full overflow-hidden">
                          <div
                            className="h-full bg-blue-600 rounded-full transition-all"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {exams.length >= 2 && (
                <div className="border-t border-slate-800 pt-5 space-y-3">
                  <h3 className="text-sm font-bold text-white">Deneme Net Gelişim Grafiği</h3>
                  <div className="w-full overflow-x-auto">
                    <svg
                      viewBox="0 0 560 150"
                      className="w-full max-w-full h-36 bg-[#0B1120] border border-slate-800 rounded-lg"
                      role="img"
                      aria-label="Deneme net gelişim çizgi grafiği"
                    >
                      {(() => {
                        const recent = exams.slice(-6);
                        const maxNet = Math.max(
                          ...recent.map((r) => r.maxTotalQuestions),
                          120,
                        );
                        const points = recent.map((item, idx) => {
                          const x =
                            recent.length === 1
                              ? 280
                              : 48 + (idx * (560 - 96)) / (recent.length - 1);
                          const y = 120 - (Math.max(0, item.totalNet) / maxNet) * 90;
                          return { x, y, item };
                        });
                        const polyline = points.map((p) => `${p.x},${p.y}`).join(' ');
                        return (
                          <>
                            <polyline
                              fill="none"
                              stroke="#38BDF8"
                              strokeWidth="2.5"
                              points={polyline}
                            />
                            {points.map((p, idx) => (
                              <g key={idx}>
                                <circle cx={p.x} cy={p.y} r="4.5" fill="#38BDF8" />
                                <text
                                  x={p.x}
                                  y={p.y - 10}
                                  textAnchor="middle"
                                  fontSize="10"
                                  fontWeight="600"
                                  fill="#F8FAFC"
                                >
                                  {p.item.totalNet.toFixed(1)}
                                </text>
                                <text
                                  x={p.x}
                                  y={138}
                                  textAnchor="middle"
                                  fontSize="9"
                                  fill="#94A3B8"
                                >
                                  {p.item.examName.slice(0, 14)}
                                </text>
                              </g>
                            ))}
                          </>
                        );
                      })()}
                    </svg>
                  </div>
                </div>
              )}

              <div className="border-t border-slate-800 pt-5 space-y-3">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-white">Kişisel Çalışma Koçu Analizi</h3>
                    <p className="text-xs text-slate-400">
                      Net dağılımına göre öncelikli konu ve haftalık çalışma planı üretir.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleRunAiAnalysis}
                    disabled={isAnalyzing}
                    className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
                  >
                    {isAnalyzing ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                        <span>Analiz Ediliyor...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {selectedExam.aiAnalysis ? 'Analizi Güncelle' : 'Yapay Zeka Analizi Al'}
                        </span>
                      </>
                    )}
                  </button>
                </div>

                {selectedExam.aiAnalysis && (
                  <div className="p-4 bg-[#0B1120] border border-slate-800 rounded-lg text-sm text-slate-200 leading-relaxed whitespace-pre-line">
                    {selectedExam.aiAnalysis}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
