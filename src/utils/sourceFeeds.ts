export const RB_LOGO_URL = '/assets/aistudio/Modern_Mavi_G_m___RB_Monogram__ef3bcd77.png';

export const TEKNOLOJIK_OGRETMENLER_BASE_URL = 'https://www.teknolojikogretmenler.com';

export const TUBITAK_2204A_URL =
  'https://tubitak.gov.tr/tr/yarismalar/2204-lise-ogrencileri-arastirma-projeleri-yarismasi';

export const TUBITAK_4006_GUIDE_URL =
  'https://tubitak.gov.tr/sites/default/files/303/4006_bilim_fuarlari_kilavuzu.pdf';

export interface BibliographySource {
  id: string;
  title: string;
  organization: string;
  description: string;
  url: string;
  scope: 'duyurular' | 'projeler';
}

export const OFFICIAL_BIBLIOGRAPHY_SOURCES: BibliographySource[] = [
  {
    id: 'teknolojik-ogretmenler',
    title: 'Teknolojik Öğretmenler — Eğitim Teknolojileri ve Duyuru Portalı',
    organization: 'teknolojikogretmenler.com',
    description:
      'Haftalık teknolojik duyurular, MEB yapay zekâ etik rehberi, kodlama, robotik ve Bilişim Teknolojileri gündem kaynağı.',
    url: `${TEKNOLOJIK_OGRETMENLER_BASE_URL}/`,
    scope: 'duyurular',
  },
  {
    id: 'tubitak-2204a',
    title: 'TÜBİTAK 2204-A Lise Öğrencileri Araştırma Projeleri Yarışması',
    organization: 'TÜBİTAK BİDEB',
    description:
      'Lise öğrencileri için resmi araştırma proje yarışması şartnamesi, başvuru koşulları (en fazla 3 öğrenci + 1 danışman) ve değerlendirme aşamaları.',
    url: TUBITAK_2204A_URL,
    scope: 'projeler',
  },
  {
    id: 'tubitak-4006',
    title: 'TÜBİTAK 4006 Bilim Fuarları Destekleme Programı Kılavuzu (PDF)',
    organization: 'TÜBİTAK Bilim ve Toplum Başkanlığı',
    description:
      'Araştırma, Tasarım ve İnceleme alt proje türleri; 4006-A / 4006-B çağrı kuralları, kelime sınırları ve MEB uygulama izinleri resmi kılavuzu.',
    url: TUBITAK_4006_GUIDE_URL,
    scope: 'projeler',
  },
];

export const TUBITAK_2204A_SUMMARY = {
  title: 'TÜBİTAK 2204-A Lise Öğrencileri Araştırma Projeleri',
  url: TUBITAK_2204A_URL,
  highlights: [
    'Lise düzeyinde (5–12. sınıflar için 2204-B ortaokul, 2204-A lise) bireysel veya en fazla 3 öğrenci + 1 danışman öğretmen ile başvuru.',
    'Başvurular yalnızca TÜBİTAK Yönetim Bilgi Sistemi (TYBS / e-BİDEB) üzerinden çevrimiçi alınır; proje raporu jüri değerlendirmesine esas alınır.',
    'Değerlendirme süreci: Ön İnceleme → Bölge Yarışması → Türkiye Finali aşamalarından oluşur; özgün değer, yöntem ve bilimsel etik esastır.',
  ],
};

export const TUBITAK_4006_SUMMARY = {
  title: 'TÜBİTAK 4006 Bilim Fuarları Destekleme Programı Kılavuzu',
  url: TUBITAK_4006_GUIDE_URL,
  subProjectTypes: [
    {
      name: 'Araştırma Alt Projesi',
      summary:
        'Günlük yaşam veya bölgesel bir problemin nedenlerini bilimsel yöntemle inceleyip hipotez kuran ve veri analizi yapan çalışmalar.',
    },
    {
      name: 'Tasarım Alt Projesi',
      summary:
        'Bir sorunu çözmek veya işi iyileştirmek için özgün model, yazılım, prototip ya da araç geliştirip test eden mühendislik/yazılım projeleri.',
    },
    {
      name: 'İnceleme Alt Projesi',
      summary:
        'Mevcut bilimsel kaynakları kapsamlı biçimde tarayıp sentezleyerek bulguları raporlayan çalışmalar (4006-A kapsamında).',
    },
  ],
  highlights: [
    '4006-A çağrısında Araştırma, Tasarım ve İnceleme türleri; 4006-B çağrısında yalnızca Araştırma ve Tasarım alt projeleri desteklenir.',
    'Genel okullarda 10–20 arası alt proje ve en az 5 farklı tematik konu bulunur; Yöntem ve Beklenen Sonuç bölümleri 50–150 kelime aralığında hazırlanır.',
  ],
};

export interface NavDropdownLink {
  id: string;
  label: string;
  description: string;
  url: string;
  badge?: string;
}

export const PROJELER_DROPDOWN_LINKS: NavDropdownLink[] = [
  {
    id: 'ai-usage-guide',
    label: 'Eğitimciler için Yapay Zeka Kullanım Rehberi',
    description: 'Genç Beyinler Yapay Zekâ Rotası öğretmen uygulama rehberi',
    url: 'https://www.gencbeyinler.net/yapay-zeka-rotasi/',
    badge: 'Rehber',
  },
  {
    id: 'tr-ai-teacher-group',
    label: 'Türkiye Yapay Zeka Öğretmen Grubu',
    description: 'Yapay zekâ destekli eğitim paylaşım ve öğretmen ağı',
    url: 'https://www.gencbeyinler.net/yapayzekaogretmengrubu/',
    badge: 'Topluluk',
  },
];

export const DERGILERIMIZ_DROPDOWN_LINKS: NavDropdownLink[] = [
  {
    id: 'dergi-1',
    label: '1. Dergimiz',
    description: 'Calaméo dijital yayın — 1. Sayı',
    url: 'https://www.calameo.com/read/00789578182aa32189c1f',
    badge: '1. Sayı',
  },
  {
    id: 'dergi-2',
    label: '2. Dergimiz',
    description: 'Calaméo dijital yayın — 2. Sayı',
    url: 'https://www.calameo.com/read/007895781bcb75042bdd6',
    badge: '2. Sayı',
  },
];

export const KAYNAKLARIMIZ_DROPDOWN_LINKS: NavDropdownLink[] = [
  {
    id: '60-ai-tools-booklet',
    label: '60 Yapay Zeka Aracı ve Kitapçık',
    description: 'Eğitimde faydalı 60 yapay zekâ aracı ve kitapçık',
    url: 'https://www.gencbeyinler.net/egitimde-faydali-60-yapay-zeka-aracikitapcik/',
    badge: 'Kitapçık',
  },
  {
    id: '100-free-ai-tools',
    label: 'En İyi Ücretsiz 100 Yapay Zeka Aracı',
    description: 'Canva sunumu üzerinden 100 ücretsiz yapay zekâ aracı',
    url: 'https://www.canva.com/design/DAFwGd4t1lM/7oZJX7xznWqj5fHsB13jMw/edit',
    badge: 'Canva',
  },
  {
    id: 'big-ai-archive',
    label: 'Büyük Yapay Zeka Arşivi',
    description: 'Google Drive kapsamlı yapay zekâ eğitim arşivi',
    url: 'https://drive.google.com/drive/u/1/folders/1fxSAAhekfDZb1NwCS0pasaabrz8xZFKW?usp=sharing',
    badge: 'Drive Arşiv',
  },
  {
    id: 'web-2-tools-guide',
    label: 'Web 2.0 Araçları Rehberi',
    description: 'MEB öğretmenlerimiz için Web 2.0 araçları rehberi',
    url: 'https://rize.meb.gov.tr/www/ogretmenlerimiz-icin-web-20-araclari-rehberi-hazirlandi/icerik/2966',
    badge: 'MEB Rehber',
  },
];

export const PUBLIC_DROPDOWN_MENUS: Partial<
  Record<'projeler' | 'dergilerimiz' | 'kaynaklarimiz', NavDropdownLink[]>
> = {
  projeler: PROJELER_DROPDOWN_LINKS,
  dergilerimiz: DERGILERIMIZ_DROPDOWN_LINKS,
  kaynaklarimiz: KAYNAKLARIMIZ_DROPDOWN_LINKS,
};

const NAMED_ENTITIES: Record<string, string> = {
  '&nbsp;': ' ',
  '&amp;': '&',
  '&quot;': '"',
  '&apos;': "'",
  '&lt;': '<',
  '&gt;': '>',
  '&rsquo;': "'",
  '&lsquo;': "'",
  '&rdquo;': '"',
  '&ldquo;': '"',
  '&ndash;': '–',
  '&mdash;': '—',
  '&hellip;': '...',
  '&ccedil;': 'ç',
  '&Ccedil;': 'Ç',
  '&ouml;': 'ö',
  '&Ouml;': 'Ö',
  '&uuml;': 'ü',
  '&Uuml;': 'Ü',
};

export function decodeHtmlEntities(raw: string): string {
  if (!raw) return '';
  return raw
    .replace(/&#(\d+);/g, (_m, dec) => {
      const code = Number(dec);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&#x([0-9a-fA-F]+);/g, (_m, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) && code > 0 ? String.fromCodePoint(code) : '';
    })
    .replace(/&[a-zA-Z]+;/g, (entity) => NAMED_ENTITIES[entity] ?? entity);
}

export function cleanFeedText(raw: string, maxLength = 420): string {
  const withoutTags = raw
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/<[^>]*>/g, ' ');
  const decoded = decodeHtmlEntities(withoutTags).replace(/\s+/g, ' ').trim();
  if (decoded.length <= maxLength) {
    return decoded;
  }
  const sliced = decoded.slice(0, maxLength - 3).replace(/\s+\S*$/, '').trim();
  return `${sliced || decoded.slice(0, maxLength - 3)}...`;
}

export function isTrustedExternalUrl(raw?: string | null): boolean {
  if (!raw) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export interface ParsedExternalAnnouncement {
  title: string;
  content: string;
  sourceName: string;
  sourceUrl: string;
  imageUrl: string | null;
  weekLabel: string;
  category: string;
  publishedAt: string | null;
}

export function formatFeedDateLabel(dateRaw?: string | null, sourceLabel = 'Teknolojik Öğretmenler'): string {
  if (!dateRaw) return sourceLabel;
  const parsed = new Date(dateRaw);
  if (Number.isNaN(parsed.getTime())) return sourceLabel;
  const formatted = new Intl.DateTimeFormat('tr-TR', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(parsed);
  return `${sourceLabel} · ${formatted}`;
}

export function parseWordPressPostsPayload(
  posts: unknown,
  sourceName = 'Teknolojik Öğretmenler',
): ParsedExternalAnnouncement[] {
  if (!Array.isArray(posts)) return [];
  const results: ParsedExternalAnnouncement[] = [];

  for (const item of posts) {
    if (!item || typeof item !== 'object') continue;
    const record = item as {
      title?: { rendered?: string };
      excerpt?: { rendered?: string };
      content?: { rendered?: string };
      link?: string;
      date?: string;
      jetpack_featured_media_url?: string;
      _embedded?: {
        'wp:featuredmedia'?: Array<{ source_url?: string }>;
        'wp:term'?: Array<Array<{ name?: string; taxonomy?: string }>>;
      };
    };

    const title = cleanFeedText(record.title?.rendered ?? '', 180);
    const content = cleanFeedText(
      record.excerpt?.rendered || record.content?.rendered || '',
      400,
    );
    const link = (record.link ?? '').trim();

    if (!title || !content || !isTrustedExternalUrl(link)) continue;

    const embeddedImg = record._embedded?.['wp:featuredmedia']?.[0]?.source_url?.trim();
    const fallbackImg = record.jetpack_featured_media_url?.trim();
    const imageUrl = isTrustedExternalUrl(embeddedImg)
      ? embeddedImg!
      : isTrustedExternalUrl(fallbackImg)
        ? fallbackImg!
        : null;

    results.push({
      title,
      content,
      sourceName,
      sourceUrl: link,
      imageUrl,
      weekLabel: formatFeedDateLabel(record.date, sourceName),
      category: 'Teknolojik Duyuru',
      publishedAt: record.date ?? null,
    });
  }

  return results;
}

export function parseRssFeedXml(
  xml: string,
  sourceName = 'Teknolojik Öğretmenler',
): ParsedExternalAnnouncement[] {
  if (!xml || !xml.includes('<item')) return [];
  const results: ParsedExternalAnnouncement[] = [];
  const itemMatches = xml.match(/<item\b[\s\S]*?<\/item>/gi) ?? [];

  for (const block of itemMatches) {
    const extractTag = (tag: string): string => {
      const re = new RegExp(`<${tag}[^>]*>([\\s\\S]*?)<\\/${tag}>`, 'i');
      const m = block.match(re);
      return m ? m[1] : '';
    };

    const title = cleanFeedText(extractTag('title'), 180);
    const link = cleanFeedText(extractTag('link'), 500);
    const rawDesc = extractTag('description') || extractTag('content:encoded');
    const content = cleanFeedText(rawDesc, 400);
    const pubDate = cleanFeedText(extractTag('pubDate'), 80);

    if (!title || !content || !isTrustedExternalUrl(link)) continue;

    const imgMatch =
      rawDesc.match(/<img[^>]+src=["']([^"']+)["']/i) ??
      block.match(/<media:content[^>]+url=["']([^"']+)["']/i);
    const imageUrl = imgMatch && isTrustedExternalUrl(imgMatch[1]) ? imgMatch[1].trim() : null;

    results.push({
      title,
      content,
      sourceName,
      sourceUrl: link,
      imageUrl,
      weekLabel: formatFeedDateLabel(pubDate, sourceName),
      category: 'Teknolojik Duyuru',
      publishedAt: pubDate || null,
    });
  }

  return results;
}
