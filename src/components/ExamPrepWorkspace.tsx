import React, { useRef, useState } from 'react';
import {
  BookOpen,
  CheckCircle2,
  Cpu,
  Download,
  ExternalLink,
  FileText,
  FileUp,
  HelpCircle,
  Loader2,
  Sparkles,
  X,
  XCircle,
} from 'lucide-react';
import { CURRICULUM_TOPICS, type CurriculumTopic } from '../data/curriculumData.ts';
import { authFetch } from '../lib/firebase.ts';
import type { StudyOutput, StudyPdfItem } from '../types/portal.ts';

interface ExamPrepWorkspaceProps {
  studyPdfs: StudyPdfItem[];
}

export const ExamPrepWorkspace: React.FC<ExamPrepWorkspaceProps> = ({ studyPdfs }) => {
  const [courseFilter, setCourseFilter] = useState<
    'Tümü' | 'Bilişim Teknolojileri ve Yazılım' | 'Yapay Zeka Uygulamaları'
  >('Tümü');
  const [selectedTopic, setSelectedTopic] = useState<CurriculumTopic>(CURRICULUM_TOPICS[0]);
  const [focusPrompt, setFocusPrompt] = useState('');
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const pdfInputRef = useRef<HTMLInputElement | null>(null);

  const [isGenerating, setIsGenerating] = useState(false);
  const [studyingPdfId, setStudyingPdfId] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [studyOutput, setStudyOutput] = useState<StudyOutput | null>(null);

  const [selectedAnswers, setSelectedAnswers] = useState<Record<number, number>>({});
  const [showResults, setShowResults] = useState(false);

  const visibleTopics = CURRICULUM_TOPICS.filter((t) =>
    courseFilter === 'Tümü' ? true : t.course === courseFilter,
  );

  const visiblePdfs = studyPdfs.filter((p) =>
    courseFilter === 'Tümü' ? true : p.course === courseFilter,
  );

  const handleGenerateFromTopic = async () => {
    setErrorMsg(null);
    setIsGenerating(true);
    setStudyingPdfId(null);
    setSelectedAnswers({});
    setShowResults(false);
    try {
      const res = await authFetch('/api/ai/study-topic', {
        method: 'POST',
        body: JSON.stringify({
          course: selectedTopic.course,
          topic: `${selectedTopic.unit} - ${selectedTopic.title}`,
          focusPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Sınav çalışması üretilemedi.');
        return;
      }
      setStudyOutput(data.study as StudyOutput);
    } catch {
      setErrorMsg('Sunucuya bağlanılamadı.');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleStudyTeacherPdf = async (pdf: StudyPdfItem) => {
    setErrorMsg(null);
    setIsGenerating(true);
    setStudyingPdfId(pdf.id);
    setSelectedAnswers({});
    setShowResults(false);
    try {
      const res = await authFetch(`/api/study-pdfs/${pdf.id}/study`, {
        method: 'POST',
        body: JSON.stringify({
          focusPrompt: focusPrompt.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Öğretmen PDF kaynağından test üretilemedi.');
        return;
      }
      setStudyOutput(data.study as StudyOutput);
    } catch {
      setErrorMsg('PDF incelenirken sunucuya bağlanılamadı.');
    } finally {
      setIsGenerating(false);
      setStudyingPdfId(null);
    }
  };

  const MAX_PDF_BYTES = 15 * 1024 * 1024;

  const isValidPdfFile = (file: File) => {
    return file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf');
  };

  const handleSelectPdf = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] ?? null;
    setErrorMsg(null);
    if (!file) {
      setPdfFile(null);
      return;
    }
    if (!isValidPdfFile(file)) {
      setPdfFile(null);
      setErrorMsg('Lütfen yalnızca .pdf uzantılı bir ders kitabı dosyası seçin.');
      e.target.value = '';
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setPdfFile(null);
      setErrorMsg('Seçilen PDF dosyası 15 MB sınırını aşıyor.');
      e.target.value = '';
      return;
    }
    setPdfFile(file);
  };

  const handleClearPdf = () => {
    setPdfFile(null);
    setErrorMsg(null);
    if (pdfInputRef.current) {
      pdfInputRef.current.value = '';
    }
  };

  const handleAnalyzePdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pdfFile) {
      setErrorMsg('Lütfen önce ders kitabı PDF dosyasını seçin.');
      return;
    }
    if (!isValidPdfFile(pdfFile) || pdfFile.size > MAX_PDF_BYTES) {
      setErrorMsg('Geçerli ve 15 MB altında bir PDF dosyası seçin.');
      return;
    }
    setErrorMsg(null);
    setIsGenerating(true);
    setStudyingPdfId(null);
    setSelectedAnswers({});
    setShowResults(false);
    try {
      const formData = new FormData();
      formData.append('pdf', pdfFile);
      formData.append('course', selectedTopic.course);
      formData.append('topic', focusPrompt.trim() || pdfFile.name);
      formData.append('focusPrompt', focusPrompt.trim());

      const res = await authFetch('/api/ai/pdf-study', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'PDF analizi başarısız oldu.');
        return;
      }
      setStudyOutput(data.study as StudyOutput);
    } catch {
      setErrorMsg('PDF yüklenirken sunucu hatası oluştu.');
    } finally {
      setIsGenerating(false);
    }
  };

  const answeredCount = Object.keys(selectedAnswers).length;
  const correctCount = studyOutput
    ? studyOutput.questions.reduce(
        (acc, q, idx) => (selectedAnswers[idx] === q.correctIndex ? acc + 1 : acc),
        0,
      )
    : 0;

  return (
    <div className="space-y-8">
      <div className="border-b border-slate-800 pb-6 flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
            Sadece Bilişim Hazırlık · Yazılım &amp; Yapay Zekâ Uygulamaları
          </p>
          <h1 className="text-2xl sm:text-3xl font-bold text-white mt-1">
            Sadece Bilişim Hazırlık ve Sınav Öncesi Çalışma Platformu
          </h1>
          <p className="text-sm text-slate-400 mt-1.5 max-w-2xl">
            Bilişim Teknolojileri ve Yazılım ile Yapay Zekâ Uygulamaları derslerine özel sınav
            hazırlık alanı. Öğretmeninizin paylaştığı PDF kaynaklarından veya kendi ders kitabı
            PDF&apos;inizden özet çıkarıp test çözün.
          </p>
        </div>

        <div className="inline-flex items-center p-1 bg-[#111A2E] border border-slate-800 rounded-xl self-start shrink-0">
          {(['Tümü', 'Bilişim Teknolojileri ve Yazılım', 'Yapay Zeka Uygulamaları'] as const).map(
            (filter) => (
              <button
                key={filter}
                type="button"
                onClick={() => setCourseFilter(filter)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  courseFilter === filter
                    ? 'bg-blue-600 text-white'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {filter === 'Tümü'
                  ? 'Tüm Dersler'
                  : filter === 'Bilişim Teknolojileri ve Yazılım'
                    ? 'Bilişim ve Yazılım'
                    : 'Yapay Zekâ'}
              </button>
            ),
          )}
        </div>
      </div>

      {/* Öğretmenin Yüklediği Sınav Hazırlık PDF'leri */}
      <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <FileText className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Öğretmenin Yüklediği Sınav Hazırlık PDF&apos;leri ({visiblePdfs.length})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Reis Bedir tarafından paylaşılan ders notları ve sınav öncesi çalışma PDF&apos;leri.
            </p>
          </div>
          {focusPrompt.trim() && (
            <span className="text-[11px] font-mono text-sky-300 bg-blue-950/60 border border-blue-700/60 px-2.5 py-1 rounded-md">
              Odak filtresi aktif: {focusPrompt.trim()}
            </span>
          )}
        </div>

        {visiblePdfs.length === 0 ? (
          <div className="p-5 bg-[#0B1120] border border-slate-800 rounded-xl text-xs text-slate-400">
            Bu ders filtresi için öğretmen tarafından henüz eklenmiş bir sınav hazırlık PDF&apos;i
            bulunmuyor. Aşağıdaki müfredat ünitelerinden veya kendi PDF dosyanızdan çalışmaya devam
            edebilirsiniz.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {visiblePdfs.map((pdf) => {
              const sizeLabel =
                pdf.fileSize >= 1024 * 1024
                  ? `${(pdf.fileSize / (1024 * 1024)).toFixed(1)} MB`
                  : `${Math.max(1, Math.round(pdf.fileSize / 1024))} KB`;
              const isThisStudying = isGenerating && studyingPdfId === pdf.id;

              return (
                <article
                  key={pdf.id}
                  className="p-4 bg-[#0B1120] border border-slate-800 rounded-xl flex flex-col justify-between gap-4"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-sky-400">
                      <span className="truncate">{pdf.course}</span>
                      {pdf.unitTag && (
                        <span className="font-mono text-slate-300 shrink-0">{pdf.unitTag}</span>
                      )}
                    </div>
                    <h3 className="text-sm font-bold text-white leading-snug">{pdf.title}</h3>
                    {pdf.description && (
                      <p className="text-xs text-slate-400 leading-relaxed">{pdf.description}</p>
                    )}
                    <p className="text-[11px] font-mono text-slate-500 truncate pt-1">
                      {pdf.fileName} · {sizeLabel}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800">
                    <a
                      href={pdf.fileUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold rounded-lg"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>İncele / İndir</span>
                    </a>
                    <button
                      type="button"
                      disabled={isGenerating}
                      onClick={() => handleStudyTeacherPdf(pdf)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg whitespace-nowrap"
                    >
                      {isThisStudying ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                          <span>Üretiliyor...</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>Bu PDF&apos;den Özet &amp; Test Üret</span>
                        </>
                      )}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-5 space-y-6">
          <div className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-3">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-sky-400" aria-hidden="true" />
              <span>Bilişim &amp; Yapay Zekâ Müfredat Üniteleri</span>
            </h2>
            <div className="space-y-2">
              {visibleTopics.map((topic) => {
                const active = selectedTopic.id === topic.id;
                return (
                  <button
                    key={topic.id}
                    type="button"
                    onClick={() => setSelectedTopic(topic)}
                    className={`w-full text-left p-3.5 rounded-lg border transition-colors ${
                      active
                        ? 'bg-blue-950/60 border-blue-500'
                        : 'bg-[#0B1120] border-slate-800 hover:border-slate-700'
                    }`}
                  >
                    <p className="text-xs font-medium text-sky-400">
                      {topic.course} · {topic.unit}
                    </p>
                    <p className="text-sm font-bold text-white mt-0.5">{topic.title}</p>
                  </button>
                );
              })}
            </div>
          </div>

          <form
            onSubmit={handleAnalyzePdf}
            className="bg-[#111A2E] border border-slate-800 rounded-xl p-5 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <FileUp className="w-4 h-4 text-sky-400" aria-hidden="true" />
                <span>Kendi Ders Kitabı PDF&apos;ini Yükle</span>
              </h2>
            </div>
            <p className="text-xs text-slate-400 leading-relaxed">
              Elinizdeki ders kitabı veya not PDF dosyasını yükleyip çalışmak istediğiniz üniteyi
              yazın; sistem doğrudan kitaptan sınav özeti ve soru üretsin.
            </p>

            <div>
              <label htmlFor="study-pdf" className="block text-xs font-medium text-slate-300 mb-1">
                PDF Dosyası (En fazla 15 MB)
              </label>
              <input
                ref={pdfInputRef}
                id="study-pdf"
                type="file"
                accept=".pdf,application/pdf"
                onChange={handleSelectPdf}
                className="w-full text-xs text-slate-300 file:mr-3 file:py-2 file:px-3 file:rounded-md file:border-0 file:font-semibold file:bg-blue-600 file:text-white bg-[#0B1120] border border-slate-700 rounded-lg p-1.5"
              />
              {pdfFile && (
                <div className="mt-2 flex items-center justify-between gap-2 text-xs text-slate-300 bg-[#0B1120] px-2.5 py-1.5 rounded border border-slate-800">
                  <span className="truncate font-mono">
                    {pdfFile.name} ({Math.max(1, Math.round(pdfFile.size / 1024))} KB)
                  </span>
                  <button
                    type="button"
                    onClick={handleClearPdf}
                    className="inline-flex items-center gap-1 text-slate-400 hover:text-rose-300 shrink-0"
                  >
                    <X className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>PDF Seçimini Temizle</span>
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="study-focus" className="block text-xs font-medium text-slate-300 mb-1">
                Odak Konu veya Özel İstek (İsteğe Bağlı)
              </label>
              <input
                id="study-focus"
                type="text"
                value={focusPrompt}
                onChange={(e) => setFocusPrompt(e.target.value)}
                placeholder="Örn. 2. ünite makine öğrenmesi türleri, kod çıktısı soruları"
                className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
            </div>

            <button
              type="submit"
              disabled={isGenerating || !pdfFile}
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg transition-colors"
            >
              {isGenerating && !studyingPdfId ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>PDF İnceleniyor...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" aria-hidden="true" />
                  <span>PDF Kitaptan Özet ve Test Üret</span>
                </>
              )}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-6">
          <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-semibold text-sky-400">
                  {selectedTopic.course} · {selectedTopic.unit}
                </p>
                <h2 className="text-xl font-bold text-white mt-1">{selectedTopic.title}</h2>
              </div>
              <button
                type="button"
                onClick={handleGenerateFromTopic}
                disabled={isGenerating}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg whitespace-nowrap shrink-0"
              >
                {isGenerating && !studyingPdfId && !pdfFile ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    <span>Hazırlanıyor...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    <span>Bu Konudan 5 Soruluk Test Üret</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-sm text-slate-300 leading-relaxed">{selectedTopic.summary}</p>

            <div className="space-y-2">
              <h3 className="text-xs font-bold text-white">Sınav Kazanımları</h3>
              <ul className="space-y-1.5 text-sm text-slate-300 list-disc pl-5">
                {selectedTopic.objectives.map((obj, idx) => (
                  <li key={idx}>{obj}</li>
                ))}
              </ul>
            </div>

            {selectedTopic.sampleCode && (
              <div className="space-y-1.5">
                <h3 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <Cpu className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
                  <span>Örnek Python Kod Yapısı</span>
                </h3>
                <pre className="p-4 bg-[#0B1120] border border-slate-800 text-sky-200 text-xs font-mono rounded-lg overflow-x-auto leading-relaxed">
                  {selectedTopic.sampleCode}
                </pre>
              </div>
            )}
          </section>

          {errorMsg && (
            <div
              role="alert"
              className="p-4 bg-rose-950/60 border border-rose-700 text-rose-200 text-sm rounded-xl"
            >
              {errorMsg}
            </div>
          )}

          {studyOutput && (
            <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-6">
              <div className="border-b border-slate-800 pb-4 flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold text-sky-400">
                    Etkileşimli Bilişim Sınav Hazırlık Seti
                  </p>
                  <h3 className="text-lg font-bold text-white mt-0.5">{studyOutput.topicTitle}</h3>
                </div>
                {showResults && (
                  <p className="text-sm font-mono font-bold text-emerald-400 tabular-nums">
                    Sonuç: {correctCount} / {studyOutput.questions.length} Doğru
                  </p>
                )}
              </div>

              <div className="space-y-2">
                <h4 className="text-sm font-bold text-white">Özet Çalışma Notları</h4>
                <ul className="space-y-1.5 text-sm text-slate-300 list-disc pl-5">
                  {studyOutput.summaryPoints.map((pt, i) => (
                    <li key={i}>{pt}</li>
                  ))}
                </ul>
              </div>

              <div className="space-y-2 border-t border-slate-800 pt-4">
                <h4 className="text-sm font-bold text-white">Anahtar Kavramlar</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {studyOutput.keyTerms.map((item, i) => (
                    <div key={i} className="p-3 bg-[#0B1120] border border-slate-800 rounded-lg">
                      <p className="text-xs font-bold text-sky-400">{item.term}</p>
                      <p className="text-xs text-slate-300 mt-1">{item.definition}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-5 border-t border-slate-800 pt-5">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <HelpCircle className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>Konu Pekiştirme Testi</span>
                </h4>

                {studyOutput.questions.map((q, qIdx) => {
                  const chosen = selectedAnswers[qIdx];
                  return (
                    <div
                      key={qIdx}
                      className="p-4 bg-[#0B1120] border border-slate-800 rounded-lg space-y-3"
                    >
                      <p className="text-sm font-semibold text-white">
                        {qIdx + 1}. {q.question}
                      </p>
                      <div className="space-y-2">
                        {q.options.map((opt, optIdx) => {
                          const isSelected = chosen === optIdx;
                          const isCorrect = q.correctIndex === optIdx;
                          let styleClass =
                            'bg-[#111A2E] border-slate-700 text-slate-200 hover:border-slate-500';
                          if (showResults) {
                            if (isCorrect) {
                              styleClass =
                                'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-semibold';
                            } else if (isSelected && !isCorrect) {
                              styleClass = 'bg-rose-950/60 border-rose-500 text-rose-200';
                            }
                          } else if (isSelected) {
                            styleClass =
                              'bg-blue-950/70 border-blue-500 text-sky-200 font-semibold';
                          }

                          return (
                            <button
                              key={optIdx}
                              type="button"
                              disabled={showResults}
                              onClick={() =>
                                setSelectedAnswers((prev) => ({ ...prev, [qIdx]: optIdx }))
                              }
                              className={`w-full text-left px-3.5 py-2.5 text-sm border rounded-lg flex items-center justify-between gap-2 transition-colors ${styleClass}`}
                            >
                              <span>
                                {String.fromCharCode(65 + optIdx)}) {opt}
                              </span>
                              {showResults && isCorrect && (
                                <CheckCircle2
                                  className="w-4 h-4 text-emerald-400 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                              {showResults && isSelected && !isCorrect && (
                                <XCircle
                                  className="w-4 h-4 text-rose-400 shrink-0"
                                  aria-hidden="true"
                                />
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {showResults && (
                        <p className="text-xs text-slate-300 bg-[#111A2E] p-3 rounded-md border border-slate-800">
                          <span className="font-semibold text-sky-400">Çözüm Açıklaması:</span>{' '}
                          {q.explanation}
                        </p>
                      )}
                    </div>
                  );
                })}

                <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => setShowResults(true)}
                      disabled={showResults || answeredCount === 0}
                      className="px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-sm font-semibold rounded-lg"
                    >
                      Cevapları Kontrol Et
                    </button>
                    <span className="text-xs font-mono text-slate-400 tabular-nums">
                      {answeredCount} / {studyOutput.questions.length} soru işaretlendi
                    </span>
                  </div>
                  {showResults && (
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedAnswers({});
                        setShowResults(false);
                      }}
                      className="px-4 py-2 text-sm font-medium text-slate-300 hover:text-white"
                    >
                      Testi Sıfırla
                    </button>
                  )}
                </div>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
