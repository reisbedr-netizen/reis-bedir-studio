import React from 'react';
import {
  Award,
  BookOpen,
  ExternalLink,
  FolderOpen,
  Gamepad2,
  Sparkles,
} from 'lucide-react';
import {
  DERGILERIMIZ_DROPDOWN_LINKS,
  KAYNAKLARIMIZ_DROPDOWN_LINKS,
  PROJELER_DROPDOWN_LINKS,
  TUBITAK_2204A_SUMMARY,
  TUBITAK_4006_SUMMARY,
} from '../utils/sourceFeeds.ts';

export interface PublicProjectShowcase {
  games: Array<{
    id: string;
    title: string;
    engine: string;
    gradeLabel: string;
    status: string;
    score: number | null;
    summary: string;
  }>;
  projects: Array<{
    id: string;
    title: string;
    institution: string;
    gradeLevel: string;
    score: number | null;
    summary: string;
  }>;
}

interface ProjelerShowcaseProps {
  publicCounts: {
    classCount: number;
    studentCount: number;
    gameCount: number;
    projectCount: number;
    examCount: number;
  };
  publicShowcase: PublicProjectShowcase;
  isSigningIn?: boolean;
  onOpenGames: () => void;
  onOpenProjects: () => void;
}

export const ProjelerShowcaseSection: React.FC<ProjelerShowcaseProps> = ({
  publicCounts,
  publicShowcase,
  isSigningIn = false,
  onOpenGames,
  onOpenProjects,
}) => (
  <section aria-labelledby="projeler-heading" className="space-y-8">
    <div className="border-b border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
      <div>
        <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
          Projeler &amp; Canlı Platform İstatistikleri
        </p>
        <h1
          id="projeler-heading"
          className="text-2xl sm:text-3xl font-bold text-white mt-1 font-display"
        >
          Oyun Teslimleri ve TEKNOFEST / TÜBİTAK Projeleri
        </h1>
        <p className="text-xs text-slate-400 mt-1">
          Öğrenci gizliliği nedeniyle isim ve soyisim bilgileri gizlenmiştir; yalnızca projeler sergilenir.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={onOpenGames}
          disabled={isSigningIn}
          className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
        >
          <Gamepad2 className="w-4 h-4" aria-hidden="true" />
          <span>Oyununu Gönder</span>
        </button>
        <button
          type="button"
          onClick={onOpenProjects}
          disabled={isSigningIn}
          className="inline-flex items-center gap-2 px-4 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-60 text-sky-300 text-xs font-semibold rounded-lg"
        >
          <Sparkles className="w-4 h-4" aria-hidden="true" />
          <span>AI Proje Taslağı Üret</span>
        </button>
      </div>
    </div>

    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-4">
      {[
        { label: 'Aktif Sınıf / Şube', value: publicCounts.classCount, sub: 'Kayıtlı şube' },
        { label: 'Kayıtlı Öğrenci', value: publicCounts.studentCount, sub: 'Mail onaylı profil' },
        {
          label: 'Oyun Tasarımı Teslimi',
          value: publicCounts.gameCount,
          sub: '1. Öncelikli havuz',
        },
        {
          label: 'TÜBİTAK & TEKNOFEST',
          value: publicCounts.projectCount,
          sub: 'AI proje taslakları',
        },
        { label: 'TYT / AYT Denemesi', value: publicCounts.examCount, sub: 'Net & puan analizi' },
      ].map((kpi) => (
        <div key={kpi.label} className="bg-[#111A2E] border border-slate-800 rounded-xl p-4">
          <p className="text-xs text-slate-400">{kpi.label}</p>
          <p className="text-2xl font-bold text-white mt-1 tabular-nums">{kpi.value}</p>
          <p className="text-xs text-slate-500 mt-0.5">{kpi.sub}</p>
        </div>
      ))}
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Gamepad2 className="w-5 h-5 text-sky-400" aria-hidden="true" />
            <span>Öne Çıkan Öğrenci Oyunları</span>
          </h2>
          <span className="text-[11px] font-mono text-sky-400">İsimsiz Vitrin</span>
        </div>
        <div className="space-y-3">
          {publicShowcase.games.length === 0 ? (
            <p className="text-xs text-slate-400 p-4 bg-[#0B1120] border border-slate-800 rounded-xl">
              Henüz öğrenci oyunu yüklenmedi. Mail hesabınla giriş yaparak sınıfına ait ilk
              oyunu gönderebilirsin.
            </p>
          ) : (
            publicShowcase.games.map((g) => (
              <div
                key={g.id}
                className="p-4 bg-[#0B1120] border border-slate-800 rounded-xl space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-white">{g.title}</p>
                  <div className="flex items-center gap-2 text-[11px] font-mono">
                    {g.score !== null && (
                      <span className="text-emerald-400 font-semibold">{g.score}/100 Puan</span>
                    )}
                    <span className="text-sky-400">{g.status}</span>
                  </div>
                </div>
                <p className="text-[11px] font-mono text-slate-400">
                  {g.gradeLabel} · Motor: {g.engine}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">{g.summary}</p>
              </div>
            ))
          )}
        </div>
      </div>

      <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Award className="w-5 h-5 text-amber-400" aria-hidden="true" />
            <span>Yapay Zekâ Destekli TEKNOFEST / TÜBİTAK Taslakları</span>
          </h2>
          <span className="text-[11px] font-mono text-amber-400">AI Üretim &amp; Puanlama</span>
        </div>
        <div className="space-y-3">
          {publicShowcase.projects.length === 0 ? (
            <p className="text-xs text-slate-400 p-4 bg-[#0B1120] border border-slate-800 rounded-xl">
              Henüz kaydedilmiş yarışma projesi taslağı bulunmuyor.
            </p>
          ) : (
            publicShowcase.projects.map((p) => (
              <div
                key={p.id}
                className="p-4 bg-[#0B1120] border border-slate-800 rounded-xl space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-bold text-white">{p.title}</p>
                  {p.score !== null && (
                    <span className="text-[11px] font-mono text-emerald-400 font-semibold shrink-0">
                      {p.score}/100 Puan
                    </span>
                  )}
                </div>
                <p className="text-[11px] font-mono text-slate-400">
                  {p.institution} · {p.gradeLevel}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">{p.summary}</p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>

    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <p className="text-[11px] font-mono text-sky-400">TÜBİTAK BİDEB · Resmi Yarışma</p>
            <h2 className="text-base font-bold text-white mt-0.5">
              {TUBITAK_2204A_SUMMARY.title}
            </h2>
          </div>
          <a
            href={TUBITAK_2204A_SUMMARY.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1120] border border-slate-700 hover:border-sky-500 text-sky-300 text-xs font-semibold rounded-lg shrink-0"
          >
            <span>Resmi Sayfa</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
        <ul className="space-y-2 text-xs text-slate-300 list-disc pl-4">
          {TUBITAK_2204A_SUMMARY.highlights.map((item) => (
            <li key={item} className="leading-relaxed">
              {item}
            </li>
          ))}
        </ul>
      </div>

      <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-3">
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <p className="text-[11px] font-mono text-amber-400">TÜBİTAK 4006 · Resmi Kılavuz</p>
            <h2 className="text-base font-bold text-white mt-0.5">
              {TUBITAK_4006_SUMMARY.title}
            </h2>
          </div>
          <a
            href={TUBITAK_4006_SUMMARY.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#0B1120] border border-slate-700 hover:border-amber-400 text-amber-300 text-xs font-semibold rounded-lg shrink-0"
          >
            <span>PDF Kılavuz</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </a>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          {TUBITAK_4006_SUMMARY.subProjectTypes.map((sub) => (
            <div
              key={sub.name}
              className="p-3 bg-[#0B1120] border border-slate-800 rounded-xl space-y-1"
            >
              <p className="text-xs font-bold text-white">{sub.name}</p>
              <p className="text-[11px] text-slate-400 leading-relaxed">{sub.summary}</p>
            </div>
          ))}
        </div>
        <ul className="space-y-1 text-xs text-slate-300 list-disc pl-4 pt-1">
          {TUBITAK_4006_SUMMARY.highlights.map((h) => (
            <li key={h}>{h}</li>
          ))}
        </ul>
      </div>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {PROJELER_DROPDOWN_LINKS.map((item) => (
        <a
          key={item.id}
          href={item.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-2xl p-6 flex items-start justify-between gap-4 transition-colors"
        >
          <div className="space-y-1.5">
            {item.badge && (
              <span className="inline-block text-[11px] font-mono text-sky-400">{item.badge}</span>
            )}
            <h2 className="text-base font-bold text-white group-hover:text-sky-300 transition-colors">
              {item.label}
            </h2>
            <p className="text-xs text-slate-400 leading-relaxed">{item.description}</p>
          </div>
          <ExternalLink className="w-4 h-4 text-sky-400 shrink-0 mt-1" aria-hidden="true" />
        </a>
      ))}
    </div>
  </section>
);

export const DergilerimizSection: React.FC = () => (
  <section aria-labelledby="dergilerimiz-heading" className="space-y-6">
    <div className="border-b border-slate-800 pb-4">
      <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
        Dergilerimiz · Dijital Yayın Arşivi
      </p>
      <h1
        id="dergilerimiz-heading"
        className="text-2xl sm:text-3xl font-bold text-white mt-1 font-display"
      >
        Okul ve Bilişim Dergilerimiz
      </h1>
      <p className="text-xs sm:text-sm text-slate-400 mt-1">
        Yayınlarımızı çevrimiçi okumak için aşağıdaki dergi kartlarına tıklayın.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
      {DERGILERIMIZ_DROPDOWN_LINKS.map((mag) => (
        <a
          key={mag.id}
          href={mag.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-2xl p-6 flex flex-col justify-between gap-4 transition-colors"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-11 h-11 rounded-xl bg-blue-950/80 border border-blue-800/70 flex items-center justify-center text-sky-400">
                <BookOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              {mag.badge && <span className="text-xs font-mono text-sky-400">{mag.badge}</span>}
            </div>
            <h2 className="text-xl font-bold text-white group-hover:text-sky-300 transition-colors">
              {mag.label}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">{mag.description}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
            <span>Dergiyi Aç</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </a>
      ))}
    </div>
  </section>
);

export const KaynaklarimizSection: React.FC = () => (
  <section aria-labelledby="kaynaklarimiz-heading" className="space-y-6">
    <div className="border-b border-slate-800 pb-4">
      <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
        Kaynaklarımız · Yapay Zekâ &amp; Web 2.0 Araçları
      </p>
      <h1
        id="kaynaklarimiz-heading"
        className="text-2xl sm:text-3xl font-bold text-white mt-1 font-display"
      >
        Eğitim Kaynaklarımız ve Dijital Araç Rehberleri
      </h1>
      <p className="text-xs sm:text-sm text-slate-400 mt-1">
        Öğretmenler ve öğrenciler için seçilmiş yapay zekâ kitapçıkları, arşivler ve Web 2.0
        araçları.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
      {KAYNAKLARIMIZ_DROPDOWN_LINKS.map((resItem) => (
        <a
          key={resItem.id}
          href={resItem.url}
          target="_blank"
          rel="noopener noreferrer"
          className="group bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-2xl p-6 flex flex-col justify-between gap-4 transition-colors"
        >
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-blue-950/80 border border-blue-800/70 flex items-center justify-center text-sky-400">
                <FolderOpen className="w-5 h-5" aria-hidden="true" />
              </div>
              {resItem.badge && (
                <span className="text-xs font-mono text-sky-400">{resItem.badge}</span>
              )}
            </div>
            <h2 className="text-lg font-bold text-white group-hover:text-sky-300 transition-colors">
              {resItem.label}
            </h2>
            <p className="text-sm text-slate-400 leading-relaxed">{resItem.description}</p>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
            <span>Kaynağa Git</span>
            <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
          </span>
        </a>
      ))}
    </div>
  </section>
);
