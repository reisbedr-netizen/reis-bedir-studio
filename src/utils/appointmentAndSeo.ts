import type { PublicPageId, SiteCmsSettings } from '../types/portal.ts';

export const DEFAULT_SITE_CMS_SETTINGS: SiteCmsSettings = {
  seoTitle: 'Reis B Studio — Yapay Zeka Destekli Uygulama Platformu | Siirt / Kurtalan',
  seoDescription:
    'Reis B Studio, öğrenciler için fikir, uygulama ve danışma platformu. Siirt / Kurtalan merkezli oyun teslimi, bilişim hazırlık, TEKNOFEST ve randevu takvimi.',
  seoKeywords:
    'Reis Bedir, Reis B Studio, Siirt Kurtalan, Bilişim Teknolojileri, Oyun Tasarımı, TEKNOFEST, TÜBİTAK, Yapay Zeka',
  heroTitle: 'Yapay Zeka Destekli Uygulama Platformu',
  heroSubtitle:
    'Reis B Studio, öğrenciler için fikir, uygulama ve danışma platformu. Yapay zeka destekli süreçlerle daha kısa sürede daha etkileyici dijital deneyimler ve kolay kullanılabilir sistemleri oluşturur.',
  brandSlogan: 'Yapay Zeka ile Daha Hızlı, Daha Akıllı Web Uygulamalar.',
  welcomeTitle: 'Değerli Öğrencilerimiz,',
  welcomeBody:
    'Hazırladığınız proje ödevlerini, TÜBİTAK projelerinizi, geliştirdiğiniz yazılım ve uygulamaları artık bu platform üzerinden bizimle paylaşabilirsiniz.\n\nAmacımız; fikirlerinizi görünür kılmak, projelerinizi geliştirmek, yeni fikirler üretmenize destek olmak ve başarılı çalışmalarınızı hayata geçirmek.\n\nUnutmayın, her büyük proje küçük bir fikirle başlar. Fikirlerinizi bizimle paylaşmaktan çekinmeyin!',
  wordpressUrl: 'https://www.teknolojikogretmenler.com',
};

export const APPOINTMENT_TIME_SLOTS = [
  '09:30',
  '10:30',
  '11:30',
  '13:30',
  '14:30',
  '15:30',
  '16:30',
] as const;

export const APPOINTMENT_TOPICS = [
  'Oyun Tasarımı & Teslim İncelemesi',
  'TEKNOFEST / TÜBİTAK Proje Danışmanlığı',
  'Sadece Bilişim Hazırlık Desteği',
  'Web / Yapay Zekâ Uygulama Görüşmesi',
  'Genel Öğrenci & Veli İletişimi',
] as const;

export const PUBLIC_PAGE_META: Record<
  PublicPageId,
  { label: string; titleSuffix: string; description: string }
> = {
  'ana-sayfa': {
    label: 'Ana Sayfa',
    titleSuffix: 'Ana Sayfa',
    description:
      'Reis B Studio, öğrenciler için fikir, uygulama ve danışma platformu. Siirt / Kurtalan merkezli yapay zekâ destekli eğitim ve proje ekosistemi.',
  },
  duyurular: {
    label: 'Duyurular',
    titleSuffix: 'Haftalık Teknolojik Duyurular',
    description:
      'Siirt / Kurtalan Reis B Studio haftalık teknolojik duyurular, oyun teslim takvimi, yarışma ve sınav bilgilendirmeleri.',
  },
  projeler: {
    label: 'Projeler',
    titleSuffix: 'Oyun Teslimleri ve TEKNOFEST / TÜBİTAK Projeleri',
    description:
      'Öğrenci oyun tasarımı teslimleri, sınıf ve şube bazlı projeler ile yapay zekâ destekli TEKNOFEST ve TÜBİTAK proje taslakları.',
  },
  dergilerimiz: {
    label: 'Dergilerimiz',
    titleSuffix: 'Okul ve Bilişim Dergilerimiz',
    description:
      'Reis B Studio dijital bilişim ve yapay zekâ dergileri arşivi: 1. Dergimiz ve 2. Dergimiz dijital yayınları.',
  },
  kaynaklarimiz: {
    label: 'Kaynaklarımız',
    titleSuffix: 'Yapay Zekâ ve Web 2.0 Eğitim Kaynaklarımız',
    description:
      'Öğretmenler ve öğrenciler için 60 Yapay Zeka Aracı ve Kitapçık, En İyi Ücretsiz 100 Yapay Zeka Aracı, Büyük Yapay Zeka Arşivi ve Web 2.0 Araçları Rehberi.',
  },
  uygulamalar: {
    label: 'Uygulama Teslim',
    titleSuffix: 'Eğitim Uygulamaları ve Modüller',
    description:
      'Oyun Tasarımı Teslimi, Sadece Bilişim Hazırlık PDF testleri, TEKNOFEST Proje Asistanı ve TYT/AYT Net Analizi modülleri.',
  },
  iletisim: {
    label: 'İletişim',
    titleSuffix: 'İletişim, Randevu Takvimi ve Siirt / Kurtalan Haritası',
    description:
      'Reis Bedir Bilişim Teknolojileri Öğretmeni ile takvim üzerinden randevu alın, mesaj gönderin ve Siirt / Kurtalan konumunu görüntüleyin.',
  },
};

export function buildPageSeoMetadata(
  pageId: PublicPageId,
  cms: SiteCmsSettings,
): { title: string; description: string; keywords: string } {
  if (pageId === 'ana-sayfa') {
    return {
      title: cms.seoTitle || DEFAULT_SITE_CMS_SETTINGS.seoTitle,
      description: cms.seoDescription || DEFAULT_SITE_CMS_SETTINGS.seoDescription,
      keywords: cms.seoKeywords || DEFAULT_SITE_CMS_SETTINGS.seoKeywords,
    };
  }
  const page = PUBLIC_PAGE_META[pageId];
  return {
    title: `${page.titleSuffix} | Reis B Studio — Siirt / Kurtalan`,
    description: page.description,
    keywords: cms.seoKeywords || DEFAULT_SITE_CMS_SETTINGS.seoKeywords,
  };
}

export function isValidIsoDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function isValidAppointmentSlot(slot: string): boolean {
  return (APPOINTMENT_TIME_SLOTS as readonly string[]).includes(slot.trim());
}

export function getUpcomingCalendarDays(
  fromDateIso: string,
  count = 14,
): Array<{ isoDate: string; dayNumber: string; weekdayShort: string; monthShort: string; isWeekend: boolean }> {
  const base = isValidIsoDate(fromDateIso) ? new Date(`${fromDateIso}T12:00:00Z`) : new Date();
  const weekdayFmt = new Intl.DateTimeFormat('tr-TR', { weekday: 'short', timeZone: 'UTC' });
  const monthFmt = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' });

  const days: Array<{
    isoDate: string;
    dayNumber: string;
    weekdayShort: string;
    monthShort: string;
    isWeekend: boolean;
  }> = [];

  for (let i = 0; i < count; i += 1) {
    const dt = new Date(base.getTime() + i * 86400000);
    const isoDate = dt.toISOString().slice(0, 10);
    const dow = dt.getUTCDay();
    days.push({
      isoDate,
      dayNumber: String(dt.getUTCDate()),
      weekdayShort: weekdayFmt.format(dt),
      monthShort: monthFmt.format(dt),
      isWeekend: dow === 0 || dow === 6,
    });
  }
  return days;
}

export function validateAppointmentInput(input: {
  fullName?: string;
  email?: string;
  topic?: string;
  appointmentDate?: string;
  appointmentSlot?: string;
  message?: string;
}): string | null {
  if (!input.fullName || input.fullName.trim().length < 2) {
    return 'Lütfen ad ve soyadınızı girin.';
  }
  if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    return 'Lütfen geçerli bir e-posta adresi girin.';
  }
  if (!input.topic || !input.topic.trim()) {
    return 'Lütfen görüşme veya mesaj konusunu seçin.';
  }
  if (!input.appointmentDate || !isValidIsoDate(input.appointmentDate.trim())) {
    return 'Lütfen takvimden geçerli bir tarih seçin.';
  }
  if (!input.appointmentSlot || !isValidAppointmentSlot(input.appointmentSlot)) {
    return 'Lütfen geçerli bir saat dilimi seçin.';
  }
  if (!input.message || input.message.trim().length < 5) {
    return 'Lütfen en az 5 karakterlik bir mesaj veya randevu notu yazın.';
  }
  return null;
}

export function validateSafeWordPressUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return 'Geçerli bir WordPress site adresi (https://...) girin.';
  }
  if (parsed.protocol !== 'https:') {
    return 'Güvenlik nedeniyle yalnızca HTTPS WordPress adresleri desteklenir.';
  }
  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host === '127.0.0.1' ||
    host === '::1' ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    /^10\./.test(host) ||
    /^192\.168\./.test(host) ||
    /^169\.254\./.test(host) ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
  ) {
    return 'Yerel veya özel ağ adreslerine bağlantı kurulamaz.';
  }
  return null;
}

export function stripHtmlTags(raw: string): string {
  return raw
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#8217;|&rsquo;/gi, "'")
    .replace(/\s+/g, ' ')
    .trim();
}
