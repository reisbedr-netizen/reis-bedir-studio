import React, { useEffect, useState } from 'react';
import {
  CalendarDays,
  CheckCircle2,
  Globe,
  Loader2,
  RefreshCw,
  Save,
  Trash2,
} from 'lucide-react';
import type {
  AppointmentItem,
  AppointmentStatus,
  SiteCmsSettings,
} from '../types/portal.ts';

interface TeacherCmsAppointmentsTabProps {
  appointments: AppointmentItem[];
  siteCms: SiteCmsSettings;
  adminFetch: (input: string, init?: RequestInit) => Promise<Response>;
  onRefresh: () => Promise<void>;
  onStatusBanner: (msg: string) => void;
  onErrorMsg: (msg: string) => void;
}

const APPT_STATUSES: AppointmentStatus[] = ['Bekliyor', 'Onaylandı', 'Tamamlandı', 'İptal'];

export const TeacherCmsAppointmentsTab: React.FC<TeacherCmsAppointmentsTabProps> = ({
  appointments,
  siteCms,
  adminFetch,
  onRefresh,
  onStatusBanner,
  onErrorMsg,
}) => {
  const [cmsDraft, setCmsDraft] = useState<SiteCmsSettings>(siteCms);
  const [savingCms, setSavingCms] = useState(false);
  const [syncingWp, setSyncingWp] = useState(false);
  const [busyApptId, setBusyApptId] = useState<number | null>(null);
  const [noteDrafts, setNoteDrafts] = useState<Record<number, string>>({});

  useEffect(() => {
    setCmsDraft(siteCms);
  }, [siteCms]);

  const handleSaveCms = async (e: React.FormEvent) => {
    e.preventDefault();
    onErrorMsg('');
    setSavingCms(true);
    try {
      const res = await adminFetch('/api/admin/site-settings', {
        method: 'PUT',
        body: JSON.stringify(cmsDraft),
      });
      const data = await res.json();
      if (!res.ok) {
        onErrorMsg(data.error || 'Site ve SEO ayarları kaydedilemedi.');
        return;
      }
      onStatusBanner('Kurumsal site metinleri, SEO ayarları ve içerik yönetimi güncellendi.');
      await onRefresh();
    } catch {
      onErrorMsg('Site ayarları kaydedilirken sunucu hatası oluştu.');
    } finally {
      setSavingCms(false);
    }
  };

  const handleWordPressSync = async () => {
    onErrorMsg('');
    setSyncingWp(true);
    try {
      const res = await adminFetch('/api/admin/wordpress/sync', {
        method: 'POST',
        body: JSON.stringify({ wordpressUrl: cmsDraft.wordpressUrl }),
      });
      const data = await res.json();
      if (!res.ok) {
        onErrorMsg(data.error || 'WordPress yazıları aktarılamadı.');
        return;
      }
      onStatusBanner(data.message || 'WordPress senkronizasyonu tamamlandı.');
      await onRefresh();
    } catch {
      onErrorMsg('WordPress sunucusuna bağlanırken hata oluştu.');
    } finally {
      setSyncingWp(false);
    }
  };

  const handleUpdateAppt = async (appt: AppointmentItem, status: AppointmentStatus) => {
    onErrorMsg('');
    setBusyApptId(appt.id);
    try {
      const teacherNote =
        noteDrafts[appt.id] !== undefined ? noteDrafts[appt.id] : appt.teacherNote ?? '';
      const res = await adminFetch(`/api/admin/appointments/${appt.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ status, teacherNote }),
      });
      const data = await res.json();
      if (!res.ok) {
        onErrorMsg(data.error || 'Randevu durumu güncellenemedi.');
        return;
      }
      onStatusBanner(`${appt.fullName} randevusu "${status}" olarak güncellendi.`);
      await onRefresh();
    } catch {
      onErrorMsg('Randevu güncellenirken hata oluştu.');
    } finally {
      setBusyApptId(null);
    }
  };

  const handleDeleteAppt = async (id: number) => {
    onErrorMsg('');
    setBusyApptId(id);
    try {
      const res = await adminFetch(`/api/admin/appointments/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        onErrorMsg(data.error || 'Randevu silinemedi.');
        return;
      }
      onStatusBanner('Randevu kaydı silindi.');
      await onRefresh();
    } catch {
      onErrorMsg('Randevu silinirken sunucu hatası oluştu.');
    } finally {
      setBusyApptId(null);
    }
  };

  return (
    <div className="space-y-8">
      {/* 1. Takvim Randevuları & İletişim Formu Akışı */}
      <section className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <CalendarDays className="w-5 h-5 text-sky-400" aria-hidden="true" />
              <span>Takvim Randevuları &amp; Doğrudan Mesajlar ({appointments.length})</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              İletişim sayfasındaki takvim ve form üzerinden alınan randevu taleplerini onaylayın veya
              not ekleyin.
            </p>
          </div>
        </div>

        {appointments.length === 0 ? (
          <p className="text-sm text-slate-400 py-4">Henüz takvim randevusu veya iletişim talebi yok.</p>
        ) : (
          <div className="space-y-3">
            {appointments.map((appt) => (
              <div
                key={appt.id}
                className={`p-4 rounded-xl border space-y-3 ${
                  appt.status === 'Bekliyor'
                    ? 'bg-blue-950/25 border-sky-700/70'
                    : 'bg-[#0B1120] border-slate-800'
                }`}
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-bold text-white">{appt.fullName}</span>
                      <span className="text-xs font-mono text-sky-400">{appt.email}</span>
                      {appt.classOrOrg && (
                        <span className="text-xs text-slate-400">({appt.classOrOrg})</span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-amber-300 mt-0.5">
                      {appt.appointmentDate} · {appt.appointmentSlot} — {appt.topic}
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`${appt.fullName} randevu durumu`}
                      value={appt.status}
                      disabled={busyApptId === appt.id}
                      onChange={(e) =>
                        handleUpdateAppt(appt, e.target.value as AppointmentStatus)
                      }
                      className="px-2.5 py-1.5 text-xs bg-[#111A2E] border border-slate-700 rounded-lg text-white"
                    >
                      {APPT_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={busyApptId === appt.id}
                      onClick={() => handleDeleteAppt(appt.id)}
                      aria-label={`${appt.fullName} randevusunu sil`}
                      className="p-1.5 text-rose-400 hover:bg-rose-950/60 rounded-lg disabled:opacity-50"
                    >
                      <Trash2 className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-200 leading-relaxed bg-[#111A2E]/60 p-3 rounded-lg border border-slate-800/80">
                  {appt.message}
                </p>

                <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
                  <input
                    type="text"
                    aria-label={`${appt.fullName} öğretmen notu`}
                    value={
                      noteDrafts[appt.id] !== undefined
                        ? noteDrafts[appt.id]
                        : appt.teacherNote ?? ''
                    }
                    onChange={(e) =>
                      setNoteDrafts((prev) => ({ ...prev, [appt.id]: e.target.value }))
                    }
                    placeholder="Öğretmen görüşme notu..."
                    className="flex-1 px-3 py-1.5 text-xs bg-[#111A2E] border border-slate-700 rounded-lg text-white"
                  />
                  <button
                    type="button"
                    disabled={busyApptId === appt.id}
                    onClick={() => handleUpdateAppt(appt, appt.status)}
                    className="inline-flex items-center justify-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Notu Kaydet</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* 2. Kurumsal İçerik Yönetimi, Tam SEO Ayarları & WordPress Entegrasyonu */}
      <form
        onSubmit={handleSaveCms}
        className="bg-[#111A2E] border border-slate-800 rounded-xl p-6 space-y-5"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white flex items-center gap-2">
              <Globe className="w-5 h-5 text-emerald-400" aria-hidden="true" />
              <span>Kolay İçerik Yönetimi, SEO Ayarları &amp; WordPress Entegrasyonu</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              5 sayfalık kurumsal vitrinin başlıklarını, arama motoru (SEO) etiketlerini ve
              WordPress REST içerik akışını tek ekrandan yönetin.
            </p>
          </div>
          <a
            href="/sitemap.xml"
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-mono text-sky-400 hover:underline shrink-0"
          >
            /sitemap.xml &amp; /robots.txt
          </a>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div>
            <label htmlFor="cms-seo-title" className="block text-slate-300 font-semibold mb-1">
              SEO Sayfa Başlığı (&lt;title&gt;)
            </label>
            <input
              id="cms-seo-title"
              type="text"
              required
              value={cmsDraft.seoTitle}
              onChange={(e) => setCmsDraft((p) => ({ ...p, seoTitle: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="cms-brand-slogan" className="block text-slate-300 font-semibold mb-1">
              Marka Sloganı
            </label>
            <input
              id="cms-brand-slogan"
              type="text"
              required
              value={cmsDraft.brandSlogan}
              onChange={(e) => setCmsDraft((p) => ({ ...p, brandSlogan: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cms-seo-desc" className="block text-slate-300 font-semibold mb-1">
              SEO Meta Açıklaması (&lt;meta name=&quot;description&quot;&gt;)
            </label>
            <textarea
              id="cms-seo-desc"
              rows={2}
              required
              value={cmsDraft.seoDescription}
              onChange={(e) => setCmsDraft((p) => ({ ...p, seoDescription: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cms-seo-keywords" className="block text-slate-300 font-semibold mb-1">
              SEO Anahtar Kelimeler
            </label>
            <input
              id="cms-seo-keywords"
              type="text"
              required
              value={cmsDraft.seoKeywords}
              onChange={(e) => setCmsDraft((p) => ({ ...p, seoKeywords: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cms-hero-title" className="block text-slate-300 font-semibold mb-1">
              Ana Sayfa Hero Başlığı
            </label>
            <input
              id="cms-hero-title"
              type="text"
              required
              value={cmsDraft.heroTitle}
              onChange={(e) => setCmsDraft((p) => ({ ...p, heroTitle: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cms-hero-subtitle" className="block text-slate-300 font-semibold mb-1">
              Ana Sayfa Hero Alt Açıklaması
            </label>
            <textarea
              id="cms-hero-subtitle"
              rows={2}
              required
              value={cmsDraft.heroSubtitle}
              onChange={(e) => setCmsDraft((p) => ({ ...p, heroSubtitle: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="cms-welcome-title" className="block text-slate-300 font-semibold mb-1">
              Öğrenci Mektubu Başlığı
            </label>
            <input
              id="cms-welcome-title"
              type="text"
              required
              value={cmsDraft.welcomeTitle}
              onChange={(e) => setCmsDraft((p) => ({ ...p, welcomeTitle: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="cms-wp-url" className="block text-slate-300 font-semibold mb-1">
              Duyuru &amp; WordPress Kaynak Adresi (Varsayılan: Teknolojik Öğretmenler)
            </label>
            <div className="flex items-center gap-2">
              <input
                id="cms-wp-url"
                type="url"
                placeholder="https://www.teknolojikogretmenler.com"
                value={cmsDraft.wordpressUrl ?? ''}
                onChange={(e) => setCmsDraft((p) => ({ ...p, wordpressUrl: e.target.value }))}
                className="flex-1 px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
              />
              <button
                type="button"
                disabled={syncingWp || !(cmsDraft.wordpressUrl ?? '').trim()}
                onClick={handleWordPressSync}
                className="inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 disabled:opacity-50 text-sky-300 font-semibold rounded-lg shrink-0"
              >
                {syncingWp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                ) : (
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>Yazıları Çek</span>
              </button>
            </div>
          </div>
          <div className="md:col-span-2">
            <label htmlFor="cms-welcome-body" className="block text-slate-300 font-semibold mb-1">
              Öğrenci Mektubu İçeriği
            </label>
            <textarea
              id="cms-welcome-body"
              rows={4}
              required
              value={cmsDraft.welcomeBody}
              onChange={(e) => setCmsDraft((p) => ({ ...p, welcomeBody: e.target.value }))}
              className="w-full px-3 py-2 bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={savingCms}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg"
          >
            {savingCms ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Save className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{savingCms ? 'Kaydediliyor...' : 'Site İçerik & SEO Ayarlarını Kaydet'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
