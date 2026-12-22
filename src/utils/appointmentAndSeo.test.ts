import test from 'node:test';
import assert from 'node:assert/strict';
import {
  DEFAULT_SITE_CMS_SETTINGS,
  buildPageSeoMetadata,
  getUpcomingCalendarDays,
  isValidAppointmentSlot,
  isValidIsoDate,
  stripHtmlTags,
  validateAppointmentInput,
  validateSafeWordPressUrl,
} from './appointmentAndSeo';

test('buildPageSeoMetadata returns CMS title on Ana Sayfa and page-specific SEO on other pages', () => {
  const home = buildPageSeoMetadata('ana-sayfa', DEFAULT_SITE_CMS_SETTINGS);
  assert.equal(home.title, DEFAULT_SITE_CMS_SETTINGS.seoTitle);

  const contact = buildPageSeoMetadata('iletisim', DEFAULT_SITE_CMS_SETTINGS);
  assert.match(contact.title, /Randevu Takvimi/i);
  assert.match(contact.description, /Siirt \/ Kurtalan/i);
});

test('calendar date and slot validation accepts valid slots and rejects invalid inputs', () => {
  assert.equal(isValidIsoDate('2026-12-21'), true);
  assert.equal(isValidIsoDate('2026-02-30'), false);
  assert.equal(isValidAppointmentSlot('10:30'), true);
  assert.equal(isValidAppointmentSlot('23:99'), false);

  const days = getUpcomingCalendarDays('2026-12-19', 5);
  assert.equal(days.length, 5);
  assert.equal(days[0].isoDate, '2026-12-19');
  assert.equal(days[0].isWeekend, true);
  assert.equal(days[2].isoDate, '2026-12-21');
  assert.equal(days[2].isWeekend, false);
});

test('validateAppointmentInput returns Turkish validation errors or null when complete', () => {
  assert.ok(validateAppointmentInput({ fullName: '', email: 'a@b.com' }));
  assert.ok(
    validateAppointmentInput({
      fullName: 'Ali Yılmaz',
      email: 'gecersiz',
      topic: 'Oyun',
      appointmentDate: '2026-12-21',
      appointmentSlot: '10:30',
      message: 'Merhaba hocam',
    }),
  );
  assert.equal(
    validateAppointmentInput({
      fullName: 'Ali Yılmaz',
      email: 'ali@example.com',
      topic: 'Oyun Tasarımı & Teslim İncelemesi',
      appointmentDate: '2026-12-21',
      appointmentSlot: '10:30',
      message: 'Scratch oyunumu göstermek için randevu talep ediyorum.',
    }),
    null,
  );
});

test('validateSafeWordPressUrl allows public HTTPS sites and blocks SSRF targets', () => {
  assert.equal(validateSafeWordPressUrl('https://okulblogu.example.com'), null);
  assert.ok(validateSafeWordPressUrl('http://okulblogu.example.com'));
  assert.ok(validateSafeWordPressUrl('https://localhost/wp-json'));
  assert.ok(validateSafeWordPressUrl('https://192.168.1.5/wp-json'));
  assert.ok(validateSafeWordPressUrl('https://169.254.169.254/latest'));
});

test('stripHtmlTags removes WordPress HTML tags cleanly', () => {
  assert.equal(stripHtmlTags('<p>Merhaba &amp; <strong>Duyuru</strong></p>'), 'Merhaba & Duyuru');
});
