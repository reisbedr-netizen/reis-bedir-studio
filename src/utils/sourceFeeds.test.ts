import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DERGILERIMIZ_DROPDOWN_LINKS,
  KAYNAKLARIMIZ_DROPDOWN_LINKS,
  OFFICIAL_BIBLIOGRAPHY_SOURCES,
  PROJELER_DROPDOWN_LINKS,
  RB_LOGO_URL,
  TEKNOLOJIK_OGRETMENLER_BASE_URL,
  TUBITAK_2204A_URL,
  TUBITAK_4006_GUIDE_URL,
  cleanFeedText,
  decodeHtmlEntities,
  isTrustedExternalUrl,
  parseRssFeedXml,
  parseWordPressPostsPayload,
} from './sourceFeeds.ts';

test('decodeHtmlEntities decodes numeric and named Turkish/typographic entities', () => {
  assert.equal(
    decodeHtmlEntities('MEB&#8217;in &#8220;Etik Rehberi&#8221; &amp; &ccedil;alışmalar'),
    'MEB’in “Etik Rehberi” & çalışmalar'.replace('’', String.fromCodePoint(8217)).replace('“', String.fromCodePoint(8220)).replace('”', String.fromCodePoint(8221)),
  );
  assert.equal(
    cleanFeedText('<p>Yapay zek&#226; <strong>etik</strong> rehberi &nbsp; yayında.</p>'),
    'Yapay zekâ etik rehberi yayında.',
  );
});

test('parseWordPressPostsPayload extracts title, excerpt, featured image and attribution url', () => {
  const sample = [
    {
      title: { rendered: 'Sınıfta Yapay Zek&#226; Rehberi' },
      excerpt: { rendered: '<p>MEB yeni etik rehberini paylaştı.</p>' },
      link: 'https://www.teknolojikogretmenler.com/ornek-yazi/',
      date: '2026-12-20T16:05:45',
      _embedded: {
        'wp:featuredmedia': [
          { source_url: 'https://www.teknolojikogretmenler.com/wp-content/uploads/2026/12/etik.webp' },
        ],
      },
    },
    {
      title: { rendered: 'Geçersiz Linkli Yazı' },
      excerpt: { rendered: '<p>Atlanmalı</p>' },
      link: 'javascript:alert(1)',
    },
  ];

  const parsed = parseWordPressPostsPayload(sample);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Sınıfta Yapay Zekâ Rehberi');
  assert.equal(parsed[0].sourceName, 'Teknolojik Öğretmenler');
  assert.equal(parsed[0].sourceUrl, 'https://www.teknolojikogretmenler.com/ornek-yazi/');
  assert.equal(
    parsed[0].imageUrl,
    'https://www.teknolojikogretmenler.com/wp-content/uploads/2026/12/etik.webp',
  );
});

test('parseRssFeedXml parses RSS items cleanly', () => {
  const xml = `<?xml version="1.0" encoding="UTF-8"?>
  <rss version="2.0"><channel>
    <item>
      <title><![CDATA[Fatih Projesi Pardus Güncellemesi]]></title>
      <link>https://www.teknolojikogretmenler.com/pardus-etap-23/</link>
      <pubDate>Sun, 20 Dec 2026 10:00:00 +0000</pubDate>
      <description><![CDATA[<p>Etkileşimli tahtalar için yeni sürüm yayımlandı.</p><img src="https://www.teknolojikogretmenler.com/img.webp" />]]></description>
    </item>
  </channel></rss>`;

  const parsed = parseRssFeedXml(xml);
  assert.equal(parsed.length, 1);
  assert.equal(parsed[0].title, 'Fatih Projesi Pardus Güncellemesi');
  assert.equal(parsed[0].imageUrl, 'https://www.teknolojikogretmenler.com/img.webp');
  assert.equal(parsed[0].sourceUrl, 'https://www.teknolojikogretmenler.com/pardus-etap-23/');
});

test('OFFICIAL_BIBLIOGRAPHY_SOURCES includes all three requested sources and RB logo path', () => {
  const urls = OFFICIAL_BIBLIOGRAPHY_SOURCES.map((s) => s.url);
  assert.ok(urls.includes(`${TEKNOLOJIK_OGRETMENLER_BASE_URL}/`));
  assert.ok(urls.includes(TUBITAK_2204A_URL));
  assert.ok(urls.includes(TUBITAK_4006_GUIDE_URL));
  assert.equal(isTrustedExternalUrl(TUBITAK_4006_GUIDE_URL), true);
  assert.equal(isTrustedExternalUrl('ftp://example.com/file'), false);
  assert.equal(RB_LOGO_URL, '/assets/aistudio/Modern_Mavi_G_m___RB_Monogram__ef3bcd77.png');
});

test('Projeler, Dergilerimiz, and Kaynaklarimiz dropdown links contain exact user URLs', () => {
  assert.deepEqual(
    PROJELER_DROPDOWN_LINKS.map((i) => i.url),
    [
      'https://www.gencbeyinler.net/yapay-zeka-rotasi/',
      'https://www.gencbeyinler.net/yapayzekaogretmengrubu/',
    ],
  );
  assert.deepEqual(
    DERGILERIMIZ_DROPDOWN_LINKS.map((i) => i.url),
    [
      'https://www.calameo.com/read/00789578182aa32189c1f',
      'https://www.calameo.com/read/007895781bcb75042bdd6',
    ],
  );
  assert.deepEqual(
    KAYNAKLARIMIZ_DROPDOWN_LINKS.map((i) => i.url),
    [
      'https://www.gencbeyinler.net/egitimde-faydali-60-yapay-zeka-aracikitapcik/',
      'https://www.canva.com/design/DAFwGd4t1lM/7oZJX7xznWqj5fHsB13jMw/edit',
      'https://drive.google.com/drive/u/1/folders/1fxSAAhekfDZb1NwCS0pasaabrz8xZFKW?usp=sharing',
      'https://rize.meb.gov.tr/www/ogretmenlerimiz-icin-web-20-araclari-rehberi-hazirlandi/icerik/2966',
    ],
  );
});
