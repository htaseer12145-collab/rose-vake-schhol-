import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { DailyTest, Student } from '../types';
import {
  buildCsv,
  calculatePercentage,
  downloadCsvFile,
  formatDisplayDate,
  getGradeFromPercentage,
  getTodayIso,
} from '../utils/academic';
import { SUBJECT_OPTIONS } from '../utils/seedData';
import { generateDocId, validateScoreInput } from '../utils/validation';
import { Modal } from './Modal';

interface DailyTestsViewProps {
  students: Student[];
  dailyTests: DailyTest[];
  ownerId: string;
  onSaveTest: (record: DailyTest, isNew: boolean) => Promise<void>;
  onDeleteTest: (testId: string) => Promise<void>;
}

export function DailyTestsView({
  students,
  dailyTests,
  ownerId,
  onSaveTest,
  onDeleteTest,
}: DailyTestsViewProps) {
  const [search, setSearch] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<DailyTest | null>(null);
  const [studentId, setStudentId] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [date, setDate] = useState(getTodayIso());
  const [topic, setTopic] = useState('');
  const [obtainedMarks, setObtainedMarks] = useState('');
  const [totalMarks, setTotalMarks] = useState('25');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const subjects = useMemo(() => {
    return Array.from(new Set([...SUBJECT_OPTIONS, ...dailyTests.map((t) => t.subject)]));
  }, [dailyTests]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return dailyTests
      .filter((t) => subjectFilter === 'all' || t.subject === subjectFilter)
      .filter((t) => !dateFilter || t.date === dateFilter)
      .filter((t) => {
        if (!q) return true;
        return (
          t.studentName.toLowerCase().includes(q) ||
          t.fatherName.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.topic.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.date.localeCompare(a.date) || a.studentName.localeCompare(b.studentName));
  }, [dailyTests, search, subjectFilter, dateFilter]);

  const totals = useMemo(() => {
    const obt = filtered.reduce((sum, t) => sum + t.obtainedMarks, 0);
    const tot = filtered.reduce((sum, t) => sum + t.totalMarks, 0);
    return {
      obtained: obt,
      total: tot,
      pct: calculatePercentage(obt, tot),
      passed: filtered.filter((t) => calculatePercentage(t.obtainedMarks, t.totalMarks) >= 40)
        .length,
    };
  }, [filtered]);

  function openAdd() {
    setEditing(null);
    setStudentId(students[0]?.id ?? '');
    setSubject('Mathematics');
    setDate(getTodayIso());
    setTopic('');
    setObtainedMarks('');
    setTotalMarks('25');
    setError(null);
    setModalOpen(true);
  }

  function openEdit(record: DailyTest) {
    setEditing(record);
    setStudentId(record.studentId);
    setSubject(record.subject);
    setDate(record.date);
    setTopic(record.topic);
    setObtainedMarks(String(record.obtainedMarks));
    setTotalMarks(String(record.totalMarks));
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const stu = students.find((s) => s.id === studentId);
    const obtNum = Number(obtainedMarks);
    const totNum = Number(totalMarks);

    const validationError = validateScoreInput({
      studentId,
      subject,
      obtainedMarks: obtNum,
      totalMarks: totNum,
      date,
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!stu) {
      setError('Please select an enrolled student.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const record: DailyTest = {
        id: editing ? editing.id : generateDocId('dt'),
        studentId: stu.id,
        studentName: stu.name,
        fatherName: stu.fatherName,
        className: stu.className,
        subject: subject.trim(),
        date,
        topic: topic.trim(),
        obtainedMarks: obtNum,
        totalMarks: totNum,
        ownerId,
      };
      await onSaveTest(record, !editing);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save daily test score.');
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      ['Date', 'Student Name', 'Father Name', 'Class', 'Subject', 'Topic', 'Obtained', 'Total', 'Percentage', 'Grade'],
      filtered.map((t) => {
        const pct = calculatePercentage(t.obtainedMarks, t.totalMarks);
        return [
          t.date,
          t.studentName,
          t.fatherName,
          t.className,
          t.subject,
          t.topic,
          t.obtainedMarks,
          t.totalMarks,
          pct.toFixed(1),
          getGradeFromPercentage(pct).grade,
        ];
      })
    );
    downloadCsvFile('daily-tests.csv', csv);
  }

  return (
    <div className="space-y-5">
      {/* Compact Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Tests in View</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {filtered.length}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Combined Average</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totals.total > 0 ? `${totals.pct.toFixed(1)}%` : '—'}
          </div>
        </div>
        <div className="bg-white border border-slate-200 rounded-xl p-4">
          <div className="text-xs font-medium text-slate-500">Pass Count (&ge; 40%)</div>
          <div className="mt-1 text-2xl font-semibold font-mono tabular-nums text-slate-900">
            {totals.passed} / {filtered.length}
          </div>
        </div>
      </div>

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-xs">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, father, topic..."
              aria-label="Search daily tests"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <select
            value={subjectFilter}
            onChange={(e) => setSubjectFilter(e.target.value)}
            aria-label="Filter by subject"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
          >
            <option value="all">All Subjects</option>
            {subjects.map((sub) => (
              <option key={sub} value={sub}>
                {sub}
              </option>
            ))}
          </select>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            aria-label="Filter by date"
            className="px-3 py-2 text-sm font-mono border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
          />
          {dateFilter && (
            <button
              type="button"
              onClick={() => setDateFilter('')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
            >
              Clear date
            </button>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            disabled={students.length === 0}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Record Daily Test
          </button>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-base font-semibold text-slate-900">No daily test records yet</h3>
            <p className="mt-1 text-sm text-slate-500">
              {students.length === 0
                ? 'Add students first before logging daily test marks.'
                : 'Record daily quiz or class test scores to track ongoing progress automatically.'}
            </p>
            {students.length > 0 && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47]"
              >
                Record First Test
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-left font-medium">Date</th>
                  <th className="py-3 px-4 text-left font-medium">Student &amp; Father</th>
                  <th className="py-3 px-4 text-left font-medium">Subject &amp; Topic</th>
                  <th className="py-3 px-4 text-left font-medium">Class</th>
                  <th className="py-3 px-4 text-right font-medium">Obtained / Total</th>
                  <th className="py-3 px-4 text-right font-medium">Percentage</th>
                  <th className="py-3 px-4 text-right font-medium">Grade</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => {
                  const pct = calculatePercentage(t.obtainedMarks, t.totalMarks);
                  const { grade, passed } = getGradeFromPercentage(pct);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {formatDisplayDate(t.date)}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {t.studentName}
                        </div>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          S/D of {t.fatherName || '—'}
                        </div>
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-800 whitespace-nowrap">
                          {t.subject}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[200px]">
                          {t.topic || 'Daily Assessment'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{t.className}</td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-800 whitespace-nowrap">
                        {t.obtainedMarks} / {t.totalMarks}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-medium whitespace-nowrap ${
                          passed ? 'text-emerald-700' : 'text-red-700'
                        }`}
                      >
                        {pct.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-800 whitespace-nowrap">
                        {grade}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            aria-label={`Edit ${t.studentName} ${t.subject} test`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteTest(t.id)}
                            aria-label={`Delete ${t.studentName} ${t.subject} test`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add/Edit Daily Test Modal */}
      <Modal
        open={modalOpen}
        title={editing ? 'Edit Daily Test Score' : 'Record Daily Test Score'}
        description="Scores immediately roll up into the student’s annual yearly percentage."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="dt-student" className="block text-sm font-medium text-slate-700 mb-1">
                Student *
              </label>
              <select
                id="dt-student"
                value={studentId}
                disabled={Boolean(editing)}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none bg-white disabled:bg-slate-100"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — S/D of {s.fatherName} ({s.className} · {s.rollNumber})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dt-subject" className="block text-sm font-medium text-slate-700 mb-1">
                Subject *
              </label>
              <select
                id="dt-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none bg-white"
              >
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="dt-date" className="block text-sm font-medium text-slate-700 mb-1">
                Test Date *
              </label>
              <input
                id="dt-date"
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="dt-topic" className="block text-sm font-medium text-slate-700 mb-1">
                Topic / Chapter
              </label>
              <input
                id="dt-topic"
                type="text"
                value={topic}
                onChange={(e) => setTopic(e.target.value)}
                placeholder="e.g. Chapter 4 Quiz"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="dt-obtained" className="block text-sm font-medium text-slate-700 mb-1">
                Obtained Marks *
              </label>
              <input
                id="dt-obtained"
                type="number"
                step="0.5"
                min="0"
                required
                value={obtainedMarks}
                onChange={(e) => setObtainedMarks(e.target.value)}
                placeholder="e.g. 22"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="dt-total" className="block text-sm font-medium text-slate-700 mb-1">
                Total Marks *
              </label>
              <input
                id="dt-total"
                type="number"
                step="1"
                min="1"
                max="1000"
                required
                value={totalMarks}
                onChange={(e) => setTotalMarks(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-60"
            >
              {saving ? 'Saving...' : editing ? 'Save Score' : 'Save Test Score'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
