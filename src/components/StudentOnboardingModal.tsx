import React, { useState } from 'react';
import { GraduationCap, Save } from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { AuthUserProfile, ClassRoom, StudentRecord } from '../types/portal.ts';
import {
  normalizeSectionForGrade,
  SECTION_LETTER_OPTIONS,
} from '../utils/classCategorization.ts';

interface StudentOnboardingModalProps {
  user: AuthUserProfile;
  classes: ClassRoom[];
  onSaved: (profile: StudentRecord) => void;
}

const GRADES = [
  '5. Sınıf',
  '6. Sınıf',
  '7. Sınıf',
  '8. Sınıf',
  '9. Sınıf',
  '10. Sınıf',
  '11. Sınıf',
  '12. Sınıf',
];

const BRANCHES = [
  'Bilişim Teknolojileri',
  'Yapay Zeka ve Veri',
  'Sayısal',
  'Eşit Ağırlık',
  'Sözel',
  'Ortaokul Genel',
];

export const StudentOnboardingModal: React.FC<StudentOnboardingModalProps> = ({
  user,
  classes,
  onSaved,
}) => {
  const nameParts = user.fullName.trim().split(/\s+/);
  const [firstName, setFirstName] = useState(nameParts[0] || '');
  const [lastName, setLastName] = useState(nameParts.slice(1).join(' ') || '');
  const [grade, setGrade] = useState(classes[0]?.grade || '10. Sınıf');
  const [section, setSection] = useState(classes[0]?.section || 'A');
  const [branch, setBranch] = useState(classes[0]?.branch || 'Bilişim Teknolojileri');
  const [studentNumber, setStudentNumber] = useState('');
  const [englishLevel, setEnglishLevel] = useState('B1');
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!firstName.trim() || !lastName.trim() || !section.trim()) {
      setErrorMsg('Lütfen ad, soyad ve şube bilgilerinizi eksiksiz doldurun.');
      return;
    }

    setSaving(true);
    try {
      const cleanSection = normalizeSectionForGrade(grade, section);
      const res = await authFetch('/api/student/onboarding', {
        method: 'POST',
        body: JSON.stringify({
          firstName,
          lastName,
          grade,
          section: cleanSection,
          branch,
          studentNumber,
          englishLevel,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error || 'Kayıt tamamlanamadı.');
        return;
      }
      onSaved(data.studentProfile as StudentRecord);
    } catch {
      setErrorMsg('Sunucuya bağlanılamadı.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto bg-[#111A2E] border border-slate-800 rounded-2xl p-8 space-y-6">
      <div className="flex items-start gap-3.5 border-b border-slate-800 pb-5">
        <div className="w-11 h-11 rounded-xl bg-blue-950 border border-blue-800 flex items-center justify-center text-sky-400 shrink-0">
          <GraduationCap className="w-6 h-6" aria-hidden="true" />
        </div>
        <div>
          <h1 className="text-xl font-bold text-white">Öğrenci Profilini Tamamla</h1>
          <p className="text-sm text-slate-400 mt-1">
            Sınıf ve şube listelerinde doğru görünmek, görev ve oyun teslimlerini hesabınla
            ilişkilendirmek için bilgilerini kaydet.
          </p>
        </div>
      </div>

      {errorMsg && (
        <div role="alert" className="p-3 bg-rose-950/60 border border-rose-700 text-rose-200 text-xs rounded-lg">
          {errorMsg}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="onb-first" className="block text-xs font-medium text-slate-300 mb-1.5">
              Ad *
            </label>
            <input
              id="onb-first"
              type="text"
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
          <div>
            <label htmlFor="onb-last" className="block text-xs font-medium text-slate-300 mb-1.5">
              Soyad *
            </label>
            <input
              id="onb-last"
              type="text"
              value={lastName}
              onChange={(e) => setLastName(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label htmlFor="onb-grade" className="block text-xs font-medium text-slate-300 mb-1.5">
              Sınıf *
            </label>
            <select
              id="onb-grade"
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            >
              {GRADES.map((g) => (
                <option key={g} value={g}>
                  {g}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="onb-sec" className="block text-xs font-medium text-slate-300 mb-1.5">
              Şube *
            </label>
            <input
              id="onb-sec"
              type="text"
              list="onb-section-list"
              maxLength={5}
              value={section}
              onChange={(e) => setSection(e.target.value.toUpperCase())}
              placeholder="A, B, C..."
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white uppercase"
            />
            <datalist id="onb-section-list">
              {SECTION_LETTER_OPTIONS.map((letter) => (
                <option key={letter} value={letter} />
              ))}
            </datalist>
          </div>
          <div>
            <label htmlFor="onb-num" className="block text-xs font-medium text-slate-300 mb-1.5">
              Okul Numarası
            </label>
            <input
              id="onb-num"
              type="text"
              value={studentNumber}
              onChange={(e) => setStudentNumber(e.target.value)}
              placeholder="Örn. 1045"
              className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
            />
          </div>
        </div>

        <div>
          <label htmlFor="onb-branch" className="block text-xs font-medium text-slate-300 mb-1.5">
            Branş / Alan *
          </label>
          <select
            id="onb-branch"
            value={branch}
            onChange={(e) => setBranch(e.target.value)}
            className="w-full px-3.5 py-2.5 text-sm bg-[#0B1120] border border-slate-700 rounded-lg text-white"
          >
            {BRANCHES.map((b) => (
              <option key={b} value={b}>
                {b}
              </option>
            ))}
          </select>
        </div>

        <div className="pt-2 flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-sm font-semibold rounded-xl transition-colors"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Kaydediliyor...' : 'Kaydı Tamamla ve Başla'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
