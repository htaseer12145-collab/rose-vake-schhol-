import React, { useEffect, useState } from 'react';
import { Check, Save } from 'lucide-react';
import type { SchoolProfile } from '../types';
import { validateSchoolProfileInput } from '../utils/validation';
import principalPortrait from '../assets/images/principal_portrait_1797762778868.jpg';

interface PrincipalViewProps {
  profile: SchoolProfile;
  studentCount: number;
  teacherCount: number;
  onSaveProfile: (profile: SchoolProfile) => Promise<void>;
}

export function PrincipalView({
  profile,
  studentCount,
  teacherCount,
  onSaveProfile,
}: PrincipalViewProps) {
  const [form, setForm] = useState<SchoolProfile>(profile);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  useEffect(() => {
    setForm(profile);
  }, [profile]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validateSchoolProfileInput(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    setSavedNotice(false);
    try {
      await onSaveProfile(form);
      setSavedNotice(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save school profile.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
      {/* Profile Preview Card */}
      <aside className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        <div className="flex items-center gap-4">
          <div className="w-20 h-20 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
            <img
              src={principalPortrait}
              alt={form.principalName}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover object-top"
            />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-medium text-slate-500">Principal</div>
            <h2 className="text-lg font-semibold text-slate-900 truncate">{form.principalName}</h2>
            <p className="text-xs text-slate-600 mt-0.5">
              {form.principalQualification || 'Academic Head'}
            </p>
          </div>
        </div>

        <div className="pt-4 border-t border-slate-100 text-sm text-slate-600 space-y-2">
          <div>
            <div className="text-xs text-slate-500">Institution</div>
            <div className="font-medium text-slate-900">{form.schoolName}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Academic Year</div>
            <div className="font-mono tabular-nums text-slate-900">{form.academicYear}</div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Campus Overview</div>
            <div className="tabular-nums text-slate-800">
              {studentCount} students · {teacherCount} teachers
            </div>
          </div>
          {form.campusAddress && (
            <div>
              <div className="text-xs text-slate-500">Address</div>
              <div className="text-slate-700">{form.campusAddress}</div>
            </div>
          )}
        </div>
      </aside>

      {/* Edit Form */}
      <form
        onSubmit={handleSubmit}
        className="lg:col-span-8 bg-white border border-slate-200 rounded-xl p-6 space-y-6"
      >
        <div className="flex items-center justify-between gap-4 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Principal &amp; School Details</h2>
            <p className="text-sm text-slate-500 mt-0.5">
              These details appear on the dashboard overview and printable student report cards.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-60 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
            {saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save Details'}
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="sm:col-span-2">
            <label htmlFor="p-school" className="block text-sm font-medium text-slate-700 mb-1">
              School Name *
            </label>
            <input
              id="p-school"
              type="text"
              required
              value={form.schoolName}
              onChange={(e) => setForm((f) => ({ ...f, schoolName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-name" className="block text-sm font-medium text-slate-700 mb-1">
              Principal Name *
            </label>
            <input
              id="p-name"
              type="text"
              required
              value={form.principalName}
              onChange={(e) => setForm((f) => ({ ...f, principalName: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-qual" className="block text-sm font-medium text-slate-700 mb-1">
              Principal Qualification
            </label>
            <input
              id="p-qual"
              type="text"
              value={form.principalQualification}
              onChange={(e) => setForm((f) => ({ ...f, principalQualification: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-email" className="block text-sm font-medium text-slate-700 mb-1">
              Official Email
            </label>
            <input
              id="p-email"
              type="email"
              value={form.principalEmail}
              onChange={(e) => setForm((f) => ({ ...f, principalEmail: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-phone" className="block text-sm font-medium text-slate-700 mb-1">
              Office Phone
            </label>
            <input
              id="p-phone"
              type="tel"
              value={form.principalPhone}
              onChange={(e) => setForm((f) => ({ ...f, principalPhone: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-year" className="block text-sm font-medium text-slate-700 mb-1">
              Academic Year *
            </label>
            <input
              id="p-year"
              type="text"
              required
              value={form.academicYear}
              onChange={(e) => setForm((f) => ({ ...f, academicYear: e.target.value }))}
              placeholder="2026-2027"
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-motto" className="block text-sm font-medium text-slate-700 mb-1">
              School Motto
            </label>
            <input
              id="p-motto"
              type="text"
              value={form.motto}
              onChange={(e) => setForm((f) => ({ ...f, motto: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-start" className="block text-sm font-medium text-slate-700 mb-1">
              Session Start Date
            </label>
            <input
              id="p-start"
              type="date"
              value={form.sessionStart}
              onChange={(e) => setForm((f) => ({ ...f, sessionStart: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div>
            <label htmlFor="p-end" className="block text-sm font-medium text-slate-700 mb-1">
              Session End Date
            </label>
            <input
              id="p-end"
              type="date"
              value={form.sessionEnd}
              onChange={(e) => setForm((f) => ({ ...f, sessionEnd: e.target.value }))}
              className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="p-addr" className="block text-sm font-medium text-slate-700 mb-1">
              Campus Address
            </label>
            <input
              id="p-addr"
              type="text"
              value={form.campusAddress}
              onChange={(e) => setForm((f) => ({ ...f, campusAddress: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="p-msg" className="block text-sm font-medium text-slate-700 mb-1">
              Principal&rsquo;s Message
            </label>
            <textarea
              id="p-msg"
              rows={4}
              value={form.principalMessage}
              onChange={(e) => setForm((f) => ({ ...f, principalMessage: e.target.value }))}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none resize-y"
            />
          </div>
        </div>
      </form>
    </div>
  );
}
