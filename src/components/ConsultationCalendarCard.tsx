import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, CheckCircle2, Clock, Loader2, Send } from 'lucide-react';
import type { AppointmentItem } from '../types/portal.ts';
import {
  APPOINTMENT_TIME_SLOTS,
  APPOINTMENT_TOPICS,
  getUpcomingCalendarDays,
} from '../utils/appointmentAndSeo.ts';

export const ConsultationCalendarCard: React.FC = () => {
  const calendarDays = useMemo(() => {
    const todayIso = new Date().toISOString().slice(0, 10);
    return getUpcomingCalendarDays(todayIso, 14);
  }, []);

  const defaultDay = useMemo(() => {
    return calendarDays.find((d) => !d.isWeekend)?.isoDate ?? calendarDays[0]?.isoDate ?? '';
  }, [calendarDays]);

  const [selectedDate, setSelectedDate] = useState<string>(defaultDay);
  const [selectedSlot, setSelectedSlot] = useState<string>(APPOINTMENT_TIME_SLOTS[0]);
  const [bookedSlots, setBookedSlots] = useState<string[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [classOrOrg, setClassOrOrg] = useState('');
  const [topic, setTopic] = useState<string>(APPOINTMENT_TOPICS[0]);
  const [message, setMessage] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [confirmedAppt, setConfirmedAppt] = useState<AppointmentItem | null>(null);

  const fetchBookedSlots = useCallback(async (isoDate: string) => {
    if (!isoDate) return;
    setSlotsLoading(true);
    try {
      const res = await fetch(`/api/public/appointments/slots?date=${encodeURIComponent(isoDate)}`);
      const data = await res.json();
      if (res.ok && Array.isArray(data.bookedSlots)) {
        setBookedSlots(data.bookedSlots);
        const firstFree = APPOINTMENT_TIME_SLOTS.find(
          (slot) => !data.bookedSlots.includes(slot),
        );
        if (firstFree) {
          setSelectedSlot((prev) => (data.bookedSlots.includes(prev) ? firstFree : prev));
        }
      }
    } catch {
      // Non-fatal fallback: backend still enforces slot uniqueness
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchBookedSlots(selectedDate);
  }, [selectedDate, fetchBookedSlots]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setConfirmedAppt(null);

    if (!fullName.trim() || !email.trim() || !message.trim()) {
      setErrorMsg('Lütfen ad soyad, e-posta ve mesaj alanlarını doldurun.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/public/appointments', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          fullName: fullName.trim(),
          email: email.trim(),
          classOrOrg: classOrOrg.trim(),
          topic,
          appointmentDate: selectedDate,
          appointmentSlot: selectedSlot,
          message: message.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Randevu ve mesaj talebi gönderilemedi.');
        await fetchBookedSlots(selectedDate);
        return;
      }

      setConfirmedAppt(data.appointment as AppointmentItem);
      setMessage('');
      await fetchBookedSlots(selectedDate);
    } catch {
      setErrorMsg('Sunucuya bağlanılamadı. Lütfen tekrar deneyin.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-[#111A2E] border border-slate-800 rounded-2xl p-6 space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
        <div>
          <h3 className="text-lg font-bold text-white flex items-center gap-2">
            <CalendarDays className="w-5 h-5 text-sky-400" aria-hidden="true" />
            <span>Takvim &amp; Doğrudan Randevu / Mesaj Akışı</span>
          </h3>
          <p className="text-xs text-slate-400 mt-1">
            Proje danışmanlığı, oyun incelemesi veya genel iletişim için takvimden gün ve saat seçin.
          </p>
        </div>
        <span className="text-[11px] font-mono text-sky-300 shrink-0">
          {selectedDate} · {selectedSlot}
        </span>
      </div>

      {/* Interactive 14-day Calendar Strip */}
      <div className="space-y-2">
        <p className="text-xs font-semibold text-slate-300">1. Görüşme Tarihi Seçin</p>
        <div
          role="group"
          aria-label="Uygun Randevu Günleri"
          className="grid grid-cols-4 sm:grid-cols-7 gap-2"
        >
          {calendarDays.map((day) => {
            const active = selectedDate === day.isoDate;
            return (
              <button
                key={day.isoDate}
                type="button"
                onClick={() => {
                  setSelectedDate(day.isoDate);
                  setConfirmedAppt(null);
                  setErrorMsg(null);
                }}
                className={`p-2 rounded-xl border text-center transition-colors ${
                  active
                    ? 'bg-blue-600 border-sky-400 text-white'
                    : day.isWeekend
                      ? 'bg-[#0B1120]/50 border-slate-800/80 text-slate-500 hover:border-slate-700'
                      : 'bg-[#0B1120] border-slate-800 text-slate-200 hover:border-sky-700'
                }`}
              >
                <span className="block text-[10px] uppercase tracking-wider opacity-80">
                  {day.weekdayShort}
                </span>
                <span className="block text-sm font-bold tabular-nums">{day.dayNumber}</span>
                <span className="block text-[10px] opacity-75">{day.monthShort}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Time Slots */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <p className="text-xs font-semibold text-slate-300 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-sky-400" aria-hidden="true" />
            <span>2. Saat Dilimi Seçin</span>
          </p>
          {slotsLoading && (
            <span className="text-[11px] text-slate-400 flex items-center gap-1">
              <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
              <span>Kontrol ediliyor...</span>
            </span>
          )}
        </div>

        <div className="flex flex-wrap gap-2">
          {APPOINTMENT_TIME_SLOTS.map((slot) => {
            const isBooked = bookedSlots.includes(slot);
            const isSelected = selectedSlot === slot && !isBooked;
            return (
              <button
                key={slot}
                type="button"
                disabled={isBooked}
                onClick={() => setSelectedSlot(slot)}
                className={`px-3 py-1.5 rounded-lg border text-xs font-mono transition-colors ${
                  isBooked
                    ? 'bg-slate-900 border-slate-800 text-slate-600 line-through cursor-not-allowed'
                    : isSelected
                      ? 'bg-sky-500 border-sky-300 text-slate-950 font-bold'
                      : 'bg-[#0B1120] border-slate-700 text-slate-200 hover:border-sky-500'
                }`}
              >
                {slot} {isBooked ? '(Dolu)' : ''}
              </button>
            );
          })}
        </div>
      </div>

      {/* Booking & Direct Message Form */}
      <form onSubmit={handleSubmit} className="space-y-3 pt-2 border-t border-slate-800">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="appt-fullname" className="block text-xs text-slate-300 mb-1">
              Ad Soyad
            </label>
            <input
              id="appt-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Örn. Elif Kaya"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="appt-email" className="block text-xs text-slate-300 mb-1">
              E-posta Adresi
            </label>
            <input
              id="appt-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="adiniz@gmail.com"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="appt-org" className="block text-xs text-slate-300 mb-1">
              Sınıf / Kurum (İsteğe Bağlı)
            </label>
            <input
              id="appt-org"
              type="text"
              value={classOrOrg}
              onChange={(e) => setClassOrOrg(e.target.value)}
              placeholder="Örn. 10-A / Bilişim"
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="appt-topic" className="block text-xs text-slate-300 mb-1">
              Görüşme / Mesaj Konusu
            </label>
            <select
              id="appt-topic"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
              className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            >
              {APPOINTMENT_TOPICS.map((t) => (
                <option key={t} value={t}>
                  {t}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div>
          <label htmlFor="appt-message" className="block text-xs text-slate-300 mb-1">
            Mesajınız / Randevu Notu
          </label>
          <textarea
            id="appt-message"
            rows={3}
            required
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            placeholder="Oyun projeniz, TEKNOFEST fikriniz veya danışmak istediğiniz konuyu kısaca yazın..."
            className="w-full px-3 py-2 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
          />
        </div>

        {errorMsg && (
          <div
            role="alert"
            className="p-3 bg-rose-950/60 border border-rose-700/70 text-rose-200 text-xs rounded-xl"
          >
            {errorMsg}
          </div>
        )}

        {confirmedAppt && (
          <div
            role="status"
            className="p-3.5 bg-emerald-950/50 border border-emerald-700/70 text-emerald-200 text-xs rounded-xl flex items-start gap-2.5"
          >
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
            <div>
              <p className="font-bold">
                Randevu &amp; Mesaj Talebiniz Alındı (#{confirmedAppt.id})
              </p>
              <p className="mt-0.5 text-emerald-300">
                {confirmedAppt.appointmentDate} · {confirmedAppt.appointmentSlot} —{' '}
                {confirmedAppt.topic} için kaydınız Reis Bedir öğretmen paneline iletildi.
              </p>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <p className="text-[11px] text-slate-400">
            Talebiniz doğrudan Öğretmen Yönetim Paneli takvimine kaydedilir.
          </p>
          <button
            type="submit"
            disabled={submitting || bookedSlots.includes(selectedSlot)}
            className="inline-flex items-center gap-2 px-5 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold rounded-xl transition-colors"
          >
            {submitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <Send className="w-4 h-4" aria-hidden="true" />
            )}
            <span>{submitting ? 'Kaydediliyor...' : 'Randevuyu Onayla & Mesaj Gönder'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
