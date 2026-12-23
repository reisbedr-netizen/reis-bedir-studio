import React, { useEffect, useMemo, useState } from 'react';
import { APIProvider, AdvancedMarker, Map as GoogleMap } from '@vis.gl/react-google-maps';
import {
  ArrowRight,
  Award,
  Bell,
  BookOpen,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Cpu,
  ExternalLink,
  FolderOpen,
  Gamepad2,
  LineChart,
  Mail,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  AnnouncementItem,
  PublicPageId,
  SiteCmsSettings,
  WorkspaceTab,
} from '../types/portal.ts';
import {
  RB_LOGO_URL,
  TEKNOLOJIK_OGRETMENLER_BASE_URL,
} from '../utils/sourceFeeds.ts';
import { ConsultationCalendarCard } from './ConsultationCalendarCard.tsx';
import {
  DergilerimizSection,
  KaynaklarimizSection,
  ProjelerShowcaseSection,
  type PublicProjectShowcase,
} from './PortalShowcaseViews.tsx';

export type { PublicProjectShowcase };

interface LoginPortalProps {
  activePage: PublicPageId;
  onSelectPage: (page: PublicPageId) => void;
  onSignIn: (targetTab?: WorkspaceTab, subView?: 'submit' | 'teacher') => Promise<void>;
  isSigningIn: boolean;
  publicCounts: {
    classCount: number;
    studentCount: number;
    gameCount: number;
    projectCount: number;
    examCount: number;
  };
  publicAnnouncements: AnnouncementItem[];
  publicShowcase: PublicProjectShowcase;
  siteCms: SiteCmsSettings;
}

const HERO_IMAGES = [
  '/assets/aistudio/BANNER_ccb54a6f.jpg',
  '/assets/aistudio/pexels-cottonbro-8059125_e911cc5d.jpg',
  '/assets/aistudio/2_f7dd42a0.jpg',
  '/assets/aistudio/1_f0a09c84.jpg',
  '/assets/aistudio/3_67d8df7c.jpg',
];

const SIIRT_KURTALAN_CENTER = { lat: 37.9267, lng: 41.7031 };

function VisualHeroShowcase({
  heroTitle,
  brandSlogan,
  heroSubtitle,
  welcomeTitle,
  welcomeParagraphs,
}: {
  heroTitle: string;
  brandSlogan: string;
  heroSubtitle: string;
  welcomeTitle: string;
  welcomeParagraphs: string[];
}) {
  const slides = useMemo(() => {
    const firstParagraph =
      welcomeParagraphs[0] ||
      'Hazırladığınız proje ödevlerini, TÜBİTAK projelerinizi, geliştirdiğiniz yazılım ve uygulamaları artık bu platform üzerinden bizimle paylaşabilirsiniz.';
    const secondParagraph =
      welcomeParagraphs[1] ||
      'Amacımız; fikirlerinizi görünür kılmak, projelerinizi geliştirmek, yeni fikirler üretmenize destek olmak ve başarılı çalışmalarınızı hayata geçirmek.';
    const thirdParagraph =
      welcomeParagraphs[2] ||
      'Unutmayın, her büyük proje küçük bir fikirle başlar. Fikirlerinizi bizimle paylaşmaktan çekinmeyin!';

    return [
      {
        src: HERO_IMAGES[0],
        eyebrow: 'Reis B Studio · Yapay Zekâ ve Bilişim Ekosistemi',
        heading: heroTitle,
        body: `"${brandSlogan}"`,
        isPrimary: true,
      },
      {
        src: HERO_IMAGES[1],
        eyebrow: 'Reis B Studio Hakkında',
        heading: welcomeTitle || 'Değerli Öğrencilerimiz,',
        body: heroSubtitle,
        isPrimary: false,
      },
      {
        src: HERO_IMAGES[2],
        eyebrow: 'Reis B Studio Hakkında · Paylaşım',
        heading: 'Projelerinizi Bizimle Paylaşın',
        body: firstParagraph,
        isPrimary: false,
      },
      {
        src: HERO_IMAGES[3],
        eyebrow: 'Reis B Studio Hakkında · Amacımız',
        heading: 'Fikirlerinizi Görünür Kılıyoruz',
        body: secondParagraph,
        isPrimary: false,
      },
      {
        src: HERO_IMAGES[4],
        eyebrow: 'Reis B Studio Hakkında · Başlangıç',
        heading: 'Her Büyük Proje Küçük Bir Fikirle Başlar',
        body: thirdParagraph,
        isPrimary: false,
      },
    ];
  }, [heroTitle, brandSlogan, heroSubtitle, welcomeTitle, welcomeParagraphs]);

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || paused) return;

    const timer = window.setInterval(() => {
      setIndex((prev) => (prev + 1) % slides.length);
    }, 5000);

    return () => window.clearInterval(timer);
  }, [paused, slides.length]);

  const current = slides[index] ?? slides[0];

  return (
    <section
      aria-labelledby="hero-heading"
      className="relative w-full min-h-[430px] sm:min-h-[510px] lg:min-h-[560px] rounded-2xl overflow-hidden border border-slate-800 bg-[#0F172A]"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      aria-roledescription="carousel"
      aria-label="Reis B Studio Teknoloji Galerisi"
    >
      <img
        key={current.src}
        src={current.src}
        alt={current.heading}
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover absolute inset-0 transition-opacity duration-500"
      />
      <div className="absolute inset-0 bg-gradient-to-t from-[#0B1120] via-[#0B1120]/65 to-[#0B1120]/25" />
      <div className="absolute inset-0 bg-gradient-to-r from-[#0B1120]/90 via-[#0B1120]/45 to-transparent" />

      {/* Top Overlay Bar: RB Monogram Lockup & Slide Controls */}
      <div className="absolute inset-x-0 top-0 p-5 sm:p-8 flex items-center justify-between gap-4 z-10">
        <div className="inline-flex items-center gap-3 px-3.5 py-2 rounded-xl bg-[#0B1120]/75 backdrop-blur-md border border-slate-700/80">
          <div className="w-9 h-9 rounded-lg bg-white p-0.5 flex items-center justify-center shrink-0 overflow-hidden">
            <img
              src={RB_LOGO_URL}
              alt="Reis B Studio RB Monogram"
              className="w-full h-full object-contain"
            />
          </div>
          <div className="leading-tight">
            <p className="text-xs font-bold text-white">Reis B Studio</p>
            <p className="text-[11px] font-medium text-sky-400">Siirt / Kurtalan</p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev - 1 + slides.length) % slides.length)}
            aria-label="Önceki slayt"
            className="p-2.5 rounded-xl bg-[#0B1120]/80 hover:bg-[#0B1120] text-white border border-slate-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => setIndex((prev) => (prev + 1) % slides.length)}
            aria-label="Sonraki slayt"
            className="p-2.5 rounded-xl bg-[#0B1120]/80 hover:bg-[#0B1120] text-white border border-slate-700 transition-colors"
          >
            <ChevronRight className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>
      </div>

      {/* Bottom Overlay: Fixed Slide 1 Hero, Rotating Reis B Studio Hakkında Info on Slides 2-5 */}
      <div className="absolute inset-x-0 bottom-0 p-6 sm:p-10 lg:p-12 z-10 flex flex-col gap-5">
        <div className="max-w-3xl space-y-3">
          <p className="text-xs sm:text-sm font-semibold tracking-wider uppercase text-sky-400">
            {current.eyebrow} · {index + 1} / {slides.length}
          </p>
          <h1
            id="hero-heading"
            className={`font-bold text-white leading-[1.1] tracking-tight font-display ${
              current.isPrimary
                ? 'text-4xl sm:text-5xl lg:text-6xl'
                : 'text-3xl sm:text-4xl lg:text-5xl'
            }`}
          >
            {current.heading}
          </h1>
          <p className="text-sm sm:text-base lg:text-lg text-slate-200 font-medium max-w-2xl leading-relaxed">
            {current.body}
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          {slides.map((slide, idx) => (
            <button
              key={slide.src}
              type="button"
              aria-label={`Slayt ${idx + 1}: ${slide.heading}`}
              onClick={() => setIndex(idx)}
              className={`h-2.5 rounded-full transition-all ${
                idx === index ? 'w-9 bg-sky-400' : 'w-3 bg-slate-500/80 hover:bg-slate-300'
              }`}
            />
          ))}
        </div>
      </div>
    </section>
  );
}

export const LoginPortal: React.FC<LoginPortalProps> = ({
  activePage,
  onSelectPage,
  onSignIn,
  isSigningIn,
  publicCounts,
  publicAnnouncements,
  publicShowcase,
  siteCms,
}) => {
  const [announcementCategoryFilter, setAnnouncementCategoryFilter] = useState<string>('Tümü');

  const mapsApiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY as string | undefined;

  const welcomeParagraphs = useMemo(() => {
    return (siteCms.welcomeBody || '')
      .split(/\n{2,}/)
      .map((p) => p.trim())
      .filter(Boolean);
  }, [siteCms.welcomeBody]);

  const availableAnnouncementCategories = useMemo(() => {
    const cats = Array.from(
      new Set(publicAnnouncements.map((a) => a.category || 'Teknolojik Duyuru')),
    );
    return cats.length > 1 ? ['Tümü', ...cats] : [];
  }, [publicAnnouncements]);

  const filteredAnnouncements = useMemo(() => {
    if (announcementCategoryFilter === 'Tümü' || availableAnnouncementCategories.length === 0) {
      return publicAnnouncements;
    }
    return publicAnnouncements.filter(
      (a) => (a.category || 'Teknolojik Duyuru') === announcementCategoryFilter,
    );
  }, [publicAnnouncements, announcementCategoryFilter, availableAnnouncementCategories]);

  const renderAnnouncementCard = (ann: AnnouncementItem) => {
    const cardBody = (
      <>
        {ann.imageUrl && (
          <div className="h-44 w-full bg-[#162038] overflow-hidden border-b border-slate-800">
            <img
              src={ann.imageUrl}
              alt={ann.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            />
          </div>
        )}
        <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
              <span className="text-sky-400">
                {ann.weekLabel || ann.category || 'Teknolojik Duyuru'}
              </span>
              {ann.priority === 'Önemli' && (
                <span className="text-amber-400 font-semibold">Önemli</span>
              )}
            </div>
            <h3 className="text-sm font-bold text-white group-hover:text-sky-300 transition-colors">
              {ann.title}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed">{ann.content}</p>
          </div>
          <div className="pt-2 border-t border-slate-800/80 flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-500">
            <span>{new Date(ann.createdAt).toLocaleDateString('tr-TR')}</span>
            {ann.sourceUrl && (
              <span className="inline-flex items-center gap-1 text-sky-400 font-sans font-semibold">
                <span>Kaynak: {ann.sourceName || 'Teknolojik Öğretmenler'}</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </span>
            )}
          </div>
        </div>
      </>
    );

    if (ann.sourceUrl) {
      return (
        <a
          key={ann.id}
          href={ann.sourceUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="group bg-[#0B1120] border border-slate-800 hover:border-sky-500/70 rounded-xl overflow-hidden flex flex-col transition-colors"
        >
          {cardBody}
        </a>
      );
    }

    return (
      <article
        key={ann.id}
        className="bg-[#0B1120] border border-slate-800 rounded-xl overflow-hidden flex flex-col"
      >
        {cardBody}
      </article>
    );
  };

  return (
    <div className="space-y-10">
      {/* SAYFA 1: ANA SAYFA */}
      {activePage === 'ana-sayfa' && (
        <div className="space-y-10">

          {/* Visual-first Full-Width Photo Showcase Hero */}
          <VisualHeroShowcase
            heroTitle={siteCms.heroTitle}
            brandSlogan={siteCms.brandSlogan}
            heroSubtitle={siteCms.heroSubtitle}
            welcomeTitle={siteCms.welcomeTitle}
            welcomeParagraphs={welcomeParagraphs}
          />

          {/* Conversion-Oriented Quick Actions & Corporate Page Shortcuts */}
          <section aria-label="Hızlı Erişim ve Platform Özellikleri" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <button
              type="button"
              onClick={() => onSignIn('games', 'submit')}
              disabled={isSigningIn}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-sky-800/70 rounded-xl p-5 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between text-sky-400">
                <Gamepad2 className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-mono">1. Öncelik</span>
              </div>
              <h2 className="text-sm font-bold text-white">Oyun Tasarımı Teslimi</h2>
              <p className="text-xs text-slate-400">
                Oyun dosyanı veya bağlantını gönder, sınıf ve şube bazında öğretmen puanı al.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectPage('projeler')}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 rounded-xl p-5 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between text-emerald-400">
                <Award className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-mono">{publicCounts.projectCount} Proje</span>
              </div>
              <h2 className="text-sm font-bold text-white">Yapay Zekâ Proje Üretimi</h2>
              <p className="text-xs text-slate-400">
                TEKNOFEST ve TÜBİTAK projelerin için kategori, yöntem ve ön rapor taslağı incele.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectPage('duyurular')}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 rounded-xl p-5 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between text-amber-400">
                <Bell className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-mono">{publicAnnouncements.length} Duyuru</span>
              </div>
              <h2 className="text-sm font-bold text-white">Haftalık Teknolojik Duyurular</h2>
              <p className="text-xs text-slate-400">
                Öğretmen panelinden fotoğraflı olarak yayınlanan güncel bilişim ve sınav duyuruları.
              </p>
            </button>

            <button
              type="button"
              onClick={() => onSelectPage('iletisim')}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 rounded-xl p-5 space-y-2 transition-colors"
            >
              <div className="flex items-center justify-between text-sky-400">
                <CalendarDays className="w-5 h-5" aria-hidden="true" />
                <span className="text-[11px] font-mono">Takvim &amp; Harita</span>
              </div>
              <h2 className="text-sm font-bold text-white">Randevu Takvimi &amp; İletişim</h2>
              <p className="text-xs text-slate-400">
                Uygun gün ve saat seçerek doğrudan mesaj/randevu oluştur, Siirt / Kurtalan konumunu gör.
              </p>
            </button>
          </section>

          {/* Direct First-Open Access: Projeler · Dergilerimiz · Kaynaklarımız */}
          <section
            aria-label="Projeler, Dergilerimiz ve Kaynaklarımız"
            className="grid grid-cols-1 md:grid-cols-3 gap-4"
          >
            <button
              type="button"
              onClick={() => onSelectPage('projeler')}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-xl p-5 flex flex-col justify-between gap-3 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-sky-400">
                  <Award className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[11px] font-mono">Rehber &amp; Projeler</span>
                </div>
                <h2 className="text-sm font-bold text-white">Projeler &amp; Yapay Zekâ Rotası</h2>
                <p className="text-xs text-slate-400">
                  Eğitimciler için Yapay Zeka Kullanım Rehberi, Türkiye Öğretmen Grubu ve yarışma örnekleri.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400">
                <span>Projeleri İncele</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectPage('dergilerimiz')}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-xl p-5 flex flex-col justify-between gap-3 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-amber-400">
                  <BookOpen className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[11px] font-mono">1. &amp; 2. Sayı</span>
                </div>
                <h2 className="text-sm font-bold text-white">Dergilerimiz</h2>
                <p className="text-xs text-slate-400">
                  1. Dergimiz ve 2. Dergimiz sayılarını giriş yapmadan çevrimiçi okuyun.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400">
                <span>Dergilere Git</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>

            <button
              type="button"
              onClick={() => onSelectPage('kaynaklarimiz')}
              className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-500/70 rounded-xl p-5 flex flex-col justify-between gap-3 transition-colors"
            >
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-emerald-400">
                  <FolderOpen className="w-5 h-5" aria-hidden="true" />
                  <span className="text-[11px] font-mono">4 Rehber &amp; Arşiv</span>
                </div>
                <h2 className="text-sm font-bold text-white">Kaynaklarımız</h2>
                <p className="text-xs text-slate-400">
                  60 AI Aracı Kitapçığı, En İyi 100 Ücretsiz Araç, Büyük Yapay Zekâ Arşivi ve Web 2.0 Rehberi.
                </p>
              </div>
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-sky-400">
                <span>Kaynakları Aç</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </span>
            </button>
          </section>

          {/* Home Preview of Latest Weekly Announcements */}
          {publicAnnouncements.length > 0 && (
            <section className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h2 className="text-lg font-bold text-white flex items-center gap-2">
                  <Bell className="w-5 h-5 text-amber-400" aria-hidden="true" />
                  <span>Son Teknolojik Duyurular</span>
                </h2>
                <button
                  type="button"
                  onClick={() => onSelectPage('duyurular')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300"
                >
                  <span>Tüm Duyuruları Gör</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {publicAnnouncements.slice(0, 3).map(renderAnnouncementCard)}
              </div>
            </section>
          )}

          {/* Welcome Message & Platform Intro placed cleanly below visual showcase */}
          <section className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-5 space-y-2">
              <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
                Reis B Studio Hakkında
              </p>
              <h2 className="text-xl sm:text-2xl font-bold text-white font-display">
                {siteCms.welcomeTitle}
              </h2>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                {siteCms.heroSubtitle}
              </p>
            </div>
            <div className="lg:col-span-7 p-4 sm:p-5 bg-[#0B1120] border border-slate-800 border-l-4 border-l-sky-400 rounded-xl space-y-2 text-xs sm:text-sm text-slate-300 leading-relaxed">
              {welcomeParagraphs.map((paragraph, idx) => (
                <p
                  key={idx}
                  className={idx === welcomeParagraphs.length - 1 ? 'font-medium text-sky-300' : ''}
                >
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        </div>
      )}

      {/* SAYFA 2: DUYURULAR */}
      {activePage === 'duyurular' && (
        <section aria-labelledby="duyurular-heading" className="space-y-6">
          <div className="border-b border-slate-800 pb-4 flex flex-col sm:flex-row sm:items-end justify-between gap-3">
            <div>
              <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
                Duyurular · Haftalık Teknoloji &amp; Sınav Bülteni
              </p>
              <h1
                id="duyurular-heading"
                className="text-2xl sm:text-3xl font-bold text-white mt-1 font-display"
              >
                Haftalık Teknolojik Duyurular
              </h1>
              <p className="text-xs sm:text-sm text-slate-400 mt-1">
                <a
                  href={`${TEKNOLOJIK_OGRETMENLER_BASE_URL}/`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sky-400 hover:underline font-semibold"
                >
                  Teknolojik Öğretmenler
                </a>{' '}
                kaynağından güncel haberler — detay için kartların üzerine tıklayın.
              </p>
            </div>
          </div>

          {availableAnnouncementCategories.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {availableAnnouncementCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setAnnouncementCategoryFilter(cat)}
                  className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    announcementCategoryFilter === cat
                      ? 'bg-blue-600 text-white'
                      : 'bg-[#111A2E] border border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}

          {filteredAnnouncements.length === 0 ? (
            <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-8 text-center text-sm text-slate-400">
              Henüz duyuru bulunmuyor.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredAnnouncements.map(renderAnnouncementCard)}
            </div>
          )}
        </section>
      )}

      {/* SAYFA 3: PROJELER */}
      {activePage === 'projeler' && (
        <ProjelerShowcaseSection
          publicCounts={publicCounts}
          publicShowcase={publicShowcase}
          isSigningIn={isSigningIn}
          onOpenGames={() => onSignIn('games', 'submit')}
          onOpenProjects={() => onSignIn('projects')}
        />
      )}

      {/* SAYFA 3B: DERGİLERİMİZ */}
      {activePage === 'dergilerimiz' && <DergilerimizSection />}

      {/* SAYFA 3C: KAYNAKLARIMIZ */}
      {activePage === 'kaynaklarimiz' && <KaynaklarimizSection />}

      {/* SAYFA 4: UYGULAMALAR */}
      {activePage === 'uygulamalar' && (
        <section aria-labelledby="uygulamalar-heading" className="space-y-8">
          <div className="border-b border-slate-800 pb-4">
            <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
              Uygulamalar · Etkileşimli Eğitim ve Yönetim Modülleri
            </p>
            <h1
              id="uygulamalar-heading"
              className="text-2xl sm:text-3xl font-bold text-white mt-1 font-display"
            >
              Öğrenci Eğitim Modülleri (Öncelik Sırasına Göre)
            </h1>
          </div>

          {/* Prioritized Module Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                icon: Gamepad2,
                tab: 'games' as WorkspaceTab,
                subView: 'submit' as const,
                tag: '1. Öncelik · Puanlamalı',
                title: 'Oyun ve Uygulama Tasarımı Teslim',
                desc: 'Öğrenciler oyun ve uygulama dosyalarını veya bağlantılarını gönderir; öğretmen sınıf ve şube bazlı kontrol edip puan verir.',
              },
              {
                icon: BookOpen,
                tab: 'exam-prep' as WorkspaceTab,
                tag: 'Bilişim & Yapay Zekâ',
                title: 'Sadece Bilişim Hazırlık',
                desc: 'Öğretmenin yüklediği sınav öncesi PDF dokümanlarını incele, yapay zekâ konu özeti ve çoktan seçmeli testlerle hazırlan.',
              },
              {
                icon: Award,
                tab: 'projects' as WorkspaceTab,
                tag: 'Yarışma Danışmanlığı',
                title: 'TÜBİTAK ve Teknofest Proje Teslim',
                desc: 'Proje fikrinden kategori önerisi, yöntem ve resmi ön değerlendirme rapor taslağı üretimi ve öğretmen değerlendirmesi.',
              },
              {
                icon: LineChart,
                tab: 'tyt-ayt' as WorkspaceTab,
                tag: 'Deneme Takibi',
                title: 'TYT / AYT Net Analizi',
                desc: '4 yanlış 1 doğru kuralıyla otomatik net hesabı, geçmiş deneme grafikleri ve yapay zekâ destekli konu önerileri.',
              },
            ].map((mod) => {
              const Icon = mod.icon;
              return (
                <button
                  key={mod.title}
                  type="button"
                  onClick={() => onSignIn(mod.tab, mod.subView)}
                  disabled={isSigningIn}
                  className="text-left bg-[#111A2E] hover:bg-[#162038] border border-slate-800 hover:border-sky-600/70 rounded-xl p-5 flex flex-col justify-between gap-4 transition-colors disabled:opacity-60"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2">
                      <div className="w-10 h-10 rounded-lg bg-blue-950/80 border border-blue-800/70 flex items-center justify-center text-sky-400">
                        <Icon className="w-5 h-5" aria-hidden="true" />
                      </div>
                      <span className="text-[11px] font-semibold text-sky-300 font-mono">
                        {mod.tag}
                      </span>
                    </div>
                    <h2 className="text-base font-bold text-white">{mod.title}</h2>
                    <p className="text-sm text-slate-400 leading-relaxed">{mod.desc}</p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400">
                    <span>Mail ile Giriş Yap ve Aç</span>
                    <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </span>
                </button>
              );
            })}
          </div>

          {/* Direct Student Messaging, Teacher Scoring Panel & Calendar Integration Cards */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <MessageSquare className="w-5 h-5 text-emerald-400" aria-hidden="true" />
                <h2 className="text-base font-bold text-white">Öğrenci Mesaj Atma Entegresi</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Mail hesabıyla giriş yapan öğrenciler Dashboard içerisindeki doğrudan mesaj kutusunu
                  kullanarak öğretmenine soru ve ödev bildirimi gönderebilir.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSignIn('dashboard')}
                disabled={isSigningIn}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400 hover:text-emerald-300"
              >
                <span>Mesaj Kutusunu Aç</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <ShieldCheck className="w-5 h-5 text-sky-400" aria-hidden="true" />
                <h2 className="text-base font-bold text-white">
                  Öğretmen Değerlendirme &amp; İçerik Paneli
                </h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Şifreli Öğretmen Paneli üzerinden oyunlara ve projelere 0–100 puan verilir, PDF ve
                  duyurular yönetilir, SEO ve WordPress akışı düzenlenir.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSignIn('admin')}
                disabled={isSigningIn}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-sky-400 hover:text-sky-300"
              >
                <span>Öğretmen Girişini Aç</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <CalendarDays className="w-5 h-5 text-amber-400" aria-hidden="true" />
                <h2 className="text-base font-bold text-white">Takvim &amp; Randevu Akışı</h2>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Giriş yapmadan bile İletişim sayfasındaki takvimden uygun gün ve saat dilimini
                  seçip danışmanlık randevusu oluşturabilirsiniz.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onSelectPage('iletisim')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400 hover:text-amber-300"
              >
                <span>Takvimi ve Haritayı Aç</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </section>
      )}

      {/* SAYFA 5: İLETİŞİM (Takvim & Randevu Formu + Siirt / Kurtalan Google Harita) */}
      {activePage === 'iletisim' && (
        <section aria-labelledby="iletisim-heading" className="space-y-8">
          <div className="border-b border-slate-800 pb-4">
            <p className="text-xs font-semibold text-sky-400 uppercase tracking-wide">
              İletişim · Takvim, Randevu Akışı &amp; Konum
            </p>
            <h1
              id="iletisim-heading"
              className="text-2xl sm:text-3xl font-bold text-white mt-1 font-display"
            >
              Siirt / Kurtalan · Randevu Takvimi ve Doğrudan İletişim
            </h1>
          </div>

          {/* Interactive Calendar & Direct Message / Appointment Form */}
          <ConsultationCalendarCard />

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            <div className="lg:col-span-5 bg-[#111A2E] border border-slate-800 rounded-2xl p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-white">Doğrulanmış Konum</p>
                    <p className="text-sm text-slate-300">Siirt / Kurtalan, Türkiye</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Mail className="w-5 h-5 text-sky-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-white">Öğretmen İletişim E-postası</p>
                    <p className="text-sm font-mono text-sky-300">reisbedr@gmail.com</p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <MessageSquare
                    className="w-5 h-5 text-emerald-400 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-bold text-white">Öğrenci Mesaj Atma Entegresi</p>
                    <p className="text-xs text-slate-300 leading-relaxed mt-0.5">
                      Kayıtlı öğrenciler mail hesaplarıyla giriş yaparak Dashboard üzerindeki
                      mesajlaşma kutusundan öğretmenine doğrudan mesaj iletebilir.
                    </p>
                  </div>
                </div>

                <div className="flex items-start gap-3">
                  <Cpu className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <p className="text-sm font-bold text-white">Marka Sloganı</p>
                    <p className="text-xs text-slate-300 italic mt-0.5">
                      &quot;{siteCms.brandSlogan}&quot;
                    </p>
                  </div>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onSignIn('dashboard')}
                disabled={isSigningIn}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
              >
                <Sparkles className="w-4 h-4" aria-hidden="true" />
                <span>Öğrenci Hesabıyla Giriş Yap ve Mesaj At</span>
              </button>
            </div>

            <div className="lg:col-span-7 bg-[#111A2E] border border-slate-800 rounded-2xl overflow-hidden flex flex-col">
              <div className="px-5 py-3 border-b border-slate-800 flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-semibold text-white flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-sky-400" aria-hidden="true" />
                  <span>Google Haritalar Konum Alanı — Siirt / Kurtalan</span>
                </span>
                <div className="flex items-center gap-3">
                  <span className="font-mono text-slate-400">37.9267° N, 41.7031° E</span>
                  <a
                    href="https://www.google.com/maps/search/?api=1&query=37.9267,41.7031"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-sky-400 hover:text-sky-300 font-semibold"
                  >
                    <span>Haritada Aç</span>
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                </div>
              </div>

              <div className="w-full" style={{ height: '340px' }}>
                {mapsApiKey ? (
                  <APIProvider apiKey={mapsApiKey} language="tr" region="TR">
                    <GoogleMap
                      defaultCenter={SIIRT_KURTALAN_CENTER}
                      defaultZoom={14}
                      mapId="DEMO_MAP_ID"
                      internalUsageAttributionIds={['gmp_mcp_codeassist_v1_aistudio']}
                      style={{ width: '100%', height: '340px' }}
                      gestureHandling="cooperative"
                    >
                      <AdvancedMarker
                        position={SIIRT_KURTALAN_CENTER}
                        title="Reis B Studio · Siirt / Kurtalan"
                      />
                    </GoogleMap>
                  </APIProvider>
                ) : (
                  <div className="w-full h-full flex flex-col items-center justify-center bg-[#0B1120] p-6 text-center space-y-2">
                    <MapPin className="w-8 h-8 text-sky-400" aria-hidden="true" />
                    <p className="text-sm font-bold text-white">Siirt / Kurtalan Konumu</p>
                    <p className="text-xs text-slate-400 max-w-md">
                      Etkileşimli Google Haritasını görüntülemek için{' '}
                      <code className="text-sky-300">VITE_GOOGLE_MAPS_API_KEY</code> ortam
                      değişkeninin tanımlı olması gerekir.
                    </p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </section>
      )}
    </div>
  );
};
