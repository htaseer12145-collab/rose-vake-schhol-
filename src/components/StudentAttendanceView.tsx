import { useEffect, useMemo, useState } from 'react';
import { Check, Save } from 'lucide-react';
import type { AttendanceStatus, Student, StudentAttendanceRecord } from '../types';
import {
  computeAttendanceSummary,
  formatDisplayDate,
  getTodayIso,
} from '../utils/academic';
import { CLASS_OPTIONS } from '../utils/seedData';

interface StudentAttendanceViewProps {
  students: Student[];
  records: StudentAttendanceRecord[];
  ownerId: string;
  onSaveBatch: (records: StudentAttendanceRecord[]) => Promise<void>;
}

const STATUS_OPTIONS: Array<{ value: AttendanceStatus; label: string; activeClass: string }> = [
  { value: 'present', label: 'Present', activeClass: 'bg-emerald-600 text-white border-emerald-600' },
  { value: 'absent', label: 'Absent', activeClass: 'bg-red-600 text-white border-red-600' },
  { value: 'late', label: 'Late', activeClass: 'bg-amber-600 text-white border-amber-600' },
  { value: 'leave', label: 'Leave', activeClass: 'bg-indigo-600 text-white border-indigo-600' },
];

export function StudentAttendanceView({
  students,
  records,
  ownerId,
  onSaveBatch,
}: StudentAttendanceViewProps) {
  const [selectedDate, setSelectedDate] = useState(getTodayIso());
  const [classFilter, setClassFilter] = useState('all');
  const [drafts, setDrafts] = useState<Record<string, { status: AttendanceStatus; note: string }>>({});
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);

  const classes = useMemo(
    () => Array.from(new Set([...CLASS_OPTIONS, ...students.map((s) => s.className)])),
    [students]
  );

  const visibleStudents = useMemo(
    () =>
      students
        .filter((s) => s.status === 'active')
        .filter((s) => classFilter === 'all' || s.className === classFilter)
        .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber)),
    [students, classFilter]
  );

  useEffect(() => {
    const map: Record<string, { status: AttendanceStatus; note: string }> = {};
    for (const s of students) {
      const existing = records.find((r) => r.date === selectedDate && r.studentId === s.id);
      map[s.id] = {
        status: existing ? existing.status : 'present',
        note: existing ? existing.note : '',
      };
    }
    setDrafts(map);
    setSavedNotice(false);
  }, [selectedDate, students, records]);

  const summary = useMemo(
    () =>
      computeAttendanceSummary(
        visibleStudents.map((s) => ({ status: drafts[s.id]?.status ?? 'present' }))
      ),
    [visibleStudents, drafts]
  );

  async function handleSave() {
    setSaving(true);
    try {
      const batch: StudentAttendanceRecord[] = visibleStudents.map((s) => ({
        id: `${selectedDate}_${s.id}`,
        studentId: s.id,
        studentName: s.name,
        className: s.className,
        date: selectedDate,
        status: drafts[s.id]?.status ?? 'present',
        note: (drafts[s.id]?.note ?? '').trim(),
        ownerId,
      }));
      await onSaveBatch(batch);
      setSavedNotice(true);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Present</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-emerald-700">
            {summary.present}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Absent</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-red-700">
            {summary.absent}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Late</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-amber-700">
            {summary.late}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Attendance Rate</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {visibleStudents.length > 0 ? `${summary.ratePercentage.toFixed(1)}%` : '—'}
          </div>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <label htmlFor="sa-date" className="text-xs font-medium text-slate-500">
              Date
            </label>
            <input
              id="sa-date"
              type="date"
              value={selectedDate}
              onChange={(e) => setSelectedDate(e.target.value)}
              className="px-3 py-1.5 text-sm font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter student roll call by class"
            className="px-3 py-1.5 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <span className="text-xs text-slate-500">{formatDisplayDate(selectedDate)}</span>
        </div>

        <button
          type="button"
          onClick={handleSave}
          disabled={saving || visibleStudents.length === 0}
          className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
        >
          {savedNotice ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : savedNotice ? 'Saved' : 'Save Roll Call'}
        </button>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {visibleStudents.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No active students found for this class.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-left font-medium">Roll No</th>
                  <th className="py-3 px-4 text-left font-medium">Student &amp; Father</th>
                  <th className="py-3 px-4 text-left font-medium">Class</th>
                  <th className="py-3 px-4 text-left font-medium">Status</th>
                  <th className="py-3 px-4 text-left font-medium">Note</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleStudents.map((s) => {
                  const row = drafts[s.id] ?? { status: 'present' as AttendanceStatus, note: '' };
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {s.rollNumber}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 whitespace-nowrap">{s.name}</div>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          S/D of {s.fatherName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {s.className} · {s.section}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="inline-flex items-center gap-1.5">
                          {STATUS_OPTIONS.map((opt) => {
                            const active = row.status === opt.value;
                            return (
                              <button
                                key={opt.value}
                                type="button"
                                onClick={() => {
                                  setDrafts((prev) => ({
                                    ...prev,
                                    [s.id]: { status: opt.value, note: prev[s.id]?.note ?? '' },
                                  }));
                                  setSavedNotice(false);
                                }}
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
                      <td className="py-3 px-4 min-w-[180px]">
                        <input
                          type="text"
                          value={row.note}
                          onChange={(e) => {
                            setDrafts((prev) => ({
                              ...prev,
                              [s.id]: {
                                status: prev[s.id]?.status ?? 'present',
                                note: e.target.value,
                              },
                            }));
                            setSavedNotice(false);
                          }}
                          placeholder="Optional note..."
                          aria-label={`Attendance note for ${s.name}`}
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
    </div>
  );
}
