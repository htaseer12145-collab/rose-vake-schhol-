import { useEffect, useMemo, useState } from 'react';
import { Check, Download, Save } from 'lucide-react';
import type { AttendanceStatus, Teacher, TeacherAttendanceRecord } from '../types';
import {
  buildCsv,
  computeAttendanceSummary,
  downloadCsvFile,
  formatDisplayDate,
  getAttendanceLabel,
  getTeacherAttendanceStats,
  getTodayIso,
} from '../utils/academic';

interface TeacherAttendanceViewProps {
  teachers: Teacher[];
  records: TeacherAttendanceRecord[];
  ownerId: string;
  onSaveBatch: (records: TeacherAttendanceRecord[]) => Promise<void>;
}

const STATUS_OPTIONS: Array<{ value: AttendanceStatus; label: string; activeClass: string }> = [
  { value: 'present', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'absent', label: 'Absent', activeClass: 'bg-red-600 text-white border-red-600' },
  { value: 'late', label: 'Late', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { value: 'leave', label: 'Leave', activeClass: 'bg-indigo-600 text-white border-indigo-600' },
];

export function TeacherAttendanceView({
  teachers,
  records,
  ownerId,
  onSaveBatch,
}: TeacherAttendanceViewProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [subTab, setSubTab] = useState<'register' | 'summary'>('register');
  const [drafts, setDrafts] = useState<Record<string, { status: AttendanceStatus; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  // Sync draft rows whenever selected date or teachers/records change
  useEffect(() => {
    const map: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const t of teachers) {
      const existing = records.find((r) => r.date === selectedDate && r.teacherId === t.id);
      map[t.id] = {
        status: existing ? existing.status : t.status === 'on_leave' ? 'leave' : 'present',
        note: existing ? existing.note : '',
      };
    }
    setDrafts(map);
    setSavedNotice(false);
  }, [selectedDate, teachers, records]);

  const monthPrefix = selectedDate.slice(0, 7);
  const monthlyStats = useMemo(
    () => getTeacherAttendanceStats(teachers, records, monthPrefix),
    [teachers, records, monthPrefix]
  );

  const daySummary = useMemo(() => {
    return computeAttendanceSummary(
      teachers.map((t) => ({ status: drafts[t.id]?.status ?? 'present' }))
    );
  }, [teachers, drafts]);

  const savedForDayCount = useMemo(
    () => records.filter((r) => r.date === selectedDate).length,
    [records, selectedDate]
  );

  function setStatus(teacherId: string, status: AttendanceStatus) {
    setDrafts((prev) => ({
      ...prev,
      [teacherId]: { status, note: prev[teacherId]?.note ?? '' },
    }));
    setSavedNotice(false);
  }

  function setNote(teacherId: string, note: string) {
    setDrafts((prev) => ({
      ...prev,
      [teacherId]: { status: prev[teacherId]?.status ?? 'present', note },
    }));
    setSavedNotice(false);
  }

  function markAllPresent() {
    const next: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const t of teachers) {
      next[t.id] = { status: 'present', note: drafts[t.id]?.note ?? '' };
    }
    setDrafts(next);
    setSavedNotice(false);
  }

  async function handleSave() {
    setSaving(true);
    try {
      const batch: TeacherAttendanceRecord[] = teachers.map((t) => ({
        id: `${selectedDate}_${t.id}`,
        teacherId: t.id,
        teacherName: t.name,
        date: selectedDate,
        status: drafts[t.id]?.status ?? 'present',
        note: (drafts[t.id]?.note ?? '').trim(),
        ownerId,
      }));
      await onSaveBatch(batch);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      ['Date', 'Teacher Name', 'Status', 'Remarks'],
      records
        .filter((r) => r.date.startsWith(monthPrefix))
        .sort((a, b) => b.date.localeCompare(a.date) || a.teacherName.localeCompare(b.teacherName))
        .map((r) => [r.date, r.teacherName, getAttendanceLabel(r.status), r.note])
    );
    downloadCsvFile(`teacher-attendance-${monthPrefix}.csv`, csv);
  }

  return (
    <div className="space-y-5">
      {/* KPI strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Present</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {daySummary.present}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Absent</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-red-700">
            {daySummary.absent}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Late</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {daySummary.late}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Leave</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-indigo-700">
            {daySummary.leave}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('register')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'register'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Daily Register
            </button>
            <button
              type="button"
              onClick={() => setSubTab('summary')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'summary'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Monthly Summary ({monthPrefix})
            </button>
          </div>
          <div className="flex items-center gap-2">
            <label htmlFor="ta-date" className="text-xs font-medium text-slate-500">
              Date
            </label>
            <input
              id="ta-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <span className="text-xs text-slate-500">
            {savedForDayCount > 0
              ? `Saved for ${formatDisplayDate(selectedDate)}`
              : 'Not yet saved for this date'}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {subTab === 'register' && teachers.length > 0 && (
            <button
              type="button"
              onClick={markAllPresent}
              className="px-3 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              Mark All Present
            </button>
          )}
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export Month
          </button>
          {subTab === 'register' && (
            <button
              type="button"
              onClick={handleSave}
              disabled={saving || teachers.length === 0}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
            >
              {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
              {saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save Attendance'}
            </button>
          )}
        </div>
      </div>

      {/* Main Content */}
      {subTab === 'register' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {teachers.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Add teachers first to open the daily teacher attendance register.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 text-left font-medium">Teacher</th>
                    <th className="py-3 px-4 text-left font-medium">Subject &amp; Class</th>
                    <th className="py-3 px-4 text-left font-medium">Attendance Status</th>
                    <th className="py-3 px-4 text-left font-medium">Remarks</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {teachers.map((t) => {
                    const row = drafts[t.id] ?? { status: 'present' as AttendanceStatus, note: '' };
                    return (
                      <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-medium text-slate-900 whitespace-nowrap">{t.name}</div>
                          <div className="text-xs font-mono text-slate-500">{t.employeeId}</div>
                        </td>
                        <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                          {t.subject}
                          {t.assignedClass ? ` · ${t.assignedClass}` : ''}
                        </td>
                        <td className="py-3 px-4 whitespace-nowrap">
                          <div className="inline-flex items-center gap-1.5" role="group" aria-label={`Attendance status for ${t.name}`}>
                            {STATUS_OPTIONS.map((opt) => {
                              const active = row.status === opt.value;
                              return (
                                <button
                                  key={opt.value}
                                  type="button"
                                  onClick={() => setStatus(t.id, opt.value)}
                                  aria-pressed={active}
                                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
                                    active
                                      ? opt.activeClass
                                      : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                                  }`}
                                >
                                  {opt.label}
                                </button>
                              );
                            })}
                          </div>
                        </td>
                        <td className="py-3 px-4 min-w-[200px]">
                          <input
                            type="text"
                            value={row.note}
                            onChange={(e) => setNote(t.id, e.target.value)}
                            placeholder="Optional note..."
                            aria-label={`Attendance remark for ${t.name}`}
                            className="w-full px-2.5 py-1.5 text-xs border border-slate-200 rounded-md bg-white focus:border-[#1E3A5F] outline-none"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-left font-medium">Teacher</th>
                  <th className="py-3 px-4 text-left font-medium">Subject</th>
                  <th className="py-3 px-4 text-right font-medium">Present</th>
                  <th className="py-3 px-4 text-right font-medium">Late</th>
                  <th className="py-3 px-4 text-right font-medium">Absent</th>
                  <th className="py-3 px-4 text-right font-medium">Leave</th>
                  <th className="py-3 px-4 text-right font-medium">Days Logged</th>
                  <th className="py-3 px-4 text-right font-medium">Presence Rate</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {monthlyStats.map(({ teacher, summary }) => (
                  <tr key={teacher.id} className="hover:bg-slate-50 transition-colors">
                    <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                      {teacher.name}
                    </td>
                    <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{teacher.subject}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-emerald-700">
                      {summary.present}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-amber-700">
                      {summary.late}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-red-700">
                      {summary.absent}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-indigo-700">
                      {summary.leave}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700">
                      {summary.total}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {summary.total > 0 ? `${summary.ratePercentage.toFixed(1)}%` : '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
