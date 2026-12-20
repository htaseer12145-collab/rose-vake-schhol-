import React, { useMemo, useState } from 'react';
import { Download, FileText, Plus, Printer, Trash2 } from 'lucide-react';
import type { AnnualExam, DailyTest, ExamTerm, SchoolProfile, Student } from '../types';
import {
  buildCsv,
  calculatePercentage,
  computeStudentAnnualSummaries,
  downloadCsvFile,
  type StudentAnnualSummary,
} from '../utils/academic';
import { CLASS_OPTIONS, SUBJECT_OPTIONS } from '../utils/seedData';
import { generateDocId, validateScoreInput } from '../utils/validation';
import { Modal } from './Modal';

interface AnnualResultsViewProps {
  profile: SchoolProfile;
  students: Student[];
  dailyTests: DailyTest[];
  annualExams: AnnualExam[];
  ownerId: string;
  onSaveExam: (record: AnnualExam, isNew: boolean) => Promise<void>;
  onDeleteExam: (examId: string) => Promise<void>;
}

export function AnnualResultsView({
  profile,
  students,
  dailyTests,
  annualExams,
  ownerId,
  onSaveExam,
  onDeleteExam,
}: AnnualResultsViewProps) {
  const [classFilter, setClassFilter] = useState('all');
  const [subTab, setSubTab] = useState<'summary' | 'entries'>('summary');
  const [modalOpen, setModalOpen] = useState(false);
  const [reportStudent, setReportStudent] = useState<StudentAnnualSummary | null>(null);

  const [studentId, setStudentId] = useState('');
  const [subject, setSubject] = useState('Mathematics');
  const [term, setTerm] = useState<ExamTerm>('Final');
  const [academicYear, setAcademicYear] = useState(profile.academicYear);
  const [obtainedMarks, setObtainedMarks] = useState('');
  const [totalMarks, setTotalMarks] = useState('100');
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const classes = useMemo(() => {
    return Array.from(new Set([...CLASS_OPTIONS, ...students.map((s) => s.className)]));
  }, [students]);

  const summaries = useMemo(() => {
    const all = computeStudentAnnualSummaries(students, dailyTests, annualExams, profile.academicYear);
    return classFilter === 'all' ? all : all.filter((s) => s.className === classFilter);
  }, [students, dailyTests, annualExams, profile.academicYear, classFilter]);

  const filteredExams = useMemo(() => {
    return annualExams
      .filter((e) => classFilter === 'all' || e.className === classFilter)
      .sort((a, b) => a.studentName.localeCompare(b.studentName) || a.term.localeCompare(b.term));
  }, [annualExams, classFilter]);

  function openAddExam() {
    setStudentId(students[0]?.id ?? '');
    setSubject('Mathematics');
    setTerm('Final');
    setAcademicYear(profile.academicYear);
    setObtainedMarks('');
    setTotalMarks('100');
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
    });
    if (validationError) {
      setError(validationError);
      return;
    }
    if (!stu) {
      setError('Please select a valid student.');
      return;
    }

    setError(null);
    setSaving(true);
    try {
      const record: AnnualExam = {
        id: generateDocId('ae'),
        studentId: stu.id,
        studentName: stu.name,
        className: stu.className,
        academicYear: academicYear.trim() || profile.academicYear,
        subject: subject.trim(),
        term,
        obtainedMarks: obtNum,
        totalMarks: totNum,
        ownerId,
      };
      await onSaveExam(record, true);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save exam marks.');
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      [
        'Rank',
        'Roll No',
        'Student Name',
        'Father Name',
        'Class',
        'Daily Test Marks',
        'Daily Test %',
        'Exam Marks',
        'Exam %',
        'Yearly Total',
        'Overall %',
        'Grade',
        'Remark',
      ],
      summaries.map((s) => [
        s.rank ?? '—',
        s.rollNumber,
        s.studentName,
        s.fatherName,
        `${s.className} ${s.section}`,
        `${s.dailyObtained}/${s.dailyTotal}`,
        s.dailyPercentage.toFixed(1),
        `${s.examObtained}/${s.examTotal}`,
        s.examPercentage.toFixed(1),
        `${s.overallObtained}/${s.overallTotal}`,
        s.overallPercentage.toFixed(1),
        s.grade,
        s.remark,
      ])
    );
    downloadCsvFile(`annual-results-${profile.academicYear}.csv`, csv);
  }

  const reportExams = useMemo(() => {
    if (!reportStudent) return [];
    return annualExams.filter(
      (e) => e.studentId === reportStudent.studentId && e.academicYear === profile.academicYear
    );
  }, [reportStudent, annualExams, profile.academicYear]);

  const reportTests = useMemo(() => {
    if (!reportStudent) return [];
    return dailyTests.filter((t) => t.studentId === reportStudent.studentId);
  }, [reportStudent, dailyTests]);

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => setSubTab('summary')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'summary'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Yearly Cumulative Sheet
            </button>
            <button
              type="button"
              onClick={() => setSubTab('entries')}
              className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'entries'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Exam Entries ({filteredExams.length})
            </button>
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter annual results by class"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
          >
            <option value="all">All Classes</option>
            {classes.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleExportCsv}
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddExam}
            disabled={students.length === 0}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-50 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Exam Marks
          </button>
        </div>
      </div>

      {/* Main Content */}
      {subTab === 'summary' ? (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {summaries.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No students match the selected class filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 text-left font-medium">Rank</th>
                    <th className="py-3 px-4 text-left font-medium">Student &amp; Father</th>
                    <th className="py-3 px-4 text-left font-medium">Class</th>
                    <th className="py-3 px-4 text-right font-medium">Daily Tests</th>
                    <th className="py-3 px-4 text-right font-medium">Term Exams</th>
                    <th className="py-3 px-4 text-right font-medium">All-Year Total</th>
                    <th className="py-3 px-4 text-right font-medium">Overall %</th>
                    <th className="py-3 px-4 text-left font-medium">Grade &amp; Status</th>
                    <th className="py-3 px-4 text-right font-medium">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {summaries.map((s) => (
                    <tr key={s.studentId} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                        {s.rank ? `#${s.rank}` : '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 whitespace-nowrap">
                          {s.studentName}
                        </div>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          S/D of {s.fatherName} · {s.rollNumber}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {s.className} · {s.section}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {s.dailyTotal > 0 ? `${s.dailyObtained}/${s.dailyTotal}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {s.examTotal > 0 ? `${s.examObtained}/${s.examTotal}` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {s.overallTotal > 0 ? `${s.overallObtained}/${s.overallTotal}` : '—'}
                      </td>
                      <td
                        className={`py-3 px-4 text-right font-mono tabular-nums font-semibold whitespace-nowrap ${
                          s.overallTotal === 0
                            ? 'text-slate-400'
                            : s.passed
                            ? 'text-emerald-700'
                            : 'text-red-700'
                        }`}
                      >
                        {s.overallTotal > 0 ? `${s.overallPercentage.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs">
                        <span className="font-semibold text-slate-900">{s.grade}</span>
                        <span className="mx-1.5 text-slate-300">·</span>
                        <span className={s.passed ? 'text-slate-600' : 'text-red-700'}>
                          {s.remark}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setReportStudent(s)}
                          className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-1"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Report Card
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          {filteredExams.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              No term exam entries logged yet. Click &ldquo;Add Exam Marks&rdquo; to record Midterm or Final scores.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-3 px-4 text-left font-medium">Student</th>
                    <th className="py-3 px-4 text-left font-medium">Class</th>
                    <th className="py-3 px-4 text-left font-medium">Subject</th>
                    <th className="py-3 px-4 text-left font-medium">Term</th>
                    <th className="py-3 px-4 text-left font-medium">Session</th>
                    <th className="py-3 px-4 text-right font-medium">Marks</th>
                    <th className="py-3 px-4 text-right font-medium">%</th>
                    <th className="py-3 px-4 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredExams.map((e) => (
                    <tr key={e.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {e.studentName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{e.className}</td>
                      <td className="py-3 px-4 text-slate-800 whitespace-nowrap">{e.subject}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">{e.term}</td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {e.academicYear}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
                        {e.obtainedMarks} / {e.totalMarks}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {calculatePercentage(e.obtainedMarks, e.totalMarks).toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => onDeleteExam(e.id)}
                          aria-label={`Delete ${e.studentName} ${e.subject} ${e.term} marks`}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Add Exam Marks Modal */}
      <Modal
        open={modalOpen}
        title="Add Annual / Term Exam Marks"
        description="Log Midterm, Final, Practical, or Assignment marks to compute yearly standings."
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
              <label htmlFor="ae-student" className="block text-sm font-medium text-slate-700 mb-1">
                Student *
              </label>
              <select
                id="ae-student"
                value={studentId}
                onChange={(e) => setStudentId(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white outline-none focus:border-[#1E3A5F]"
              >
                {students.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name} — S/D of {s.fatherName} ({s.className})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ae-subject" className="block text-sm font-medium text-slate-700 mb-1">
                Subject *
              </label>
              <select
                id="ae-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white outline-none focus:border-[#1E3A5F]"
              >
                {SUBJECT_OPTIONS.map((sub) => (
                  <option key={sub} value={sub}>
                    {sub}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="ae-term" className="block text-sm font-medium text-slate-700 mb-1">
                Exam Term *
              </label>
              <select
                id="ae-term"
                value={term}
                onChange={(e) => setTerm(e.target.value as ExamTerm)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white outline-none focus:border-[#1E3A5F]"
              >
                <option value="Midterm">Midterm</option>
                <option value="Final">Final</option>
                <option value="Practical">Practical</option>
                <option value="Assignment">Assignment</option>
              </select>
            </div>
            <div>
              <label htmlFor="ae-year" className="block text-sm font-medium text-slate-700 mb-1">
                Academic Year
              </label>
              <input
                id="ae-year"
                type="text"
                value={academicYear}
                onChange={(e) => setAcademicYear(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="ae-obt" className="block text-sm font-medium text-slate-700 mb-1">
                  Obtained *
                </label>
                <input
                  id="ae-obt"
                  type="number"
                  step="0.5"
                  min="0"
                  required
                  value={obtainedMarks}
                  onChange={(e) => setObtainedMarks(e.target.value)}
                  placeholder="85"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
                />
              </div>
              <div>
                <label htmlFor="ae-tot" className="block text-sm font-medium text-slate-700 mb-1">
                  Total *
                </label>
                <input
                  id="ae-tot"
                  type="number"
                  min="1"
                  max="1000"
                  required
                  value={totalMarks}
                  onChange={(e) => setTotalMarks(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
                />
              </div>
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
              {saving ? 'Saving...' : 'Save Exam Marks'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Printable Report Card Modal */}
      {reportStudent && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4"
          role="dialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget) setReportStudent(null);
          }}
        >
          <div className="print-surface w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl max-h-[92vh] overflow-y-auto p-7">
            <div className="flex items-start justify-between border-b border-slate-200 pb-4">
              <div>
                <h2 className="text-xl font-semibold text-slate-900">{profile.schoolName}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Academic Report Card · {profile.academicYear} Session
                </p>
              </div>
              <div className="no-print flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1.5 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] inline-flex items-center gap-1.5"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print
                </button>
                <button
                  type="button"
                  onClick={() => setReportStudent(null)}
                  className="px-3 py-1.5 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4 py-4 border-b border-slate-100 text-sm">
              <div>
                <div className="text-xs text-slate-500">Student Name</div>
                <div className="font-semibold text-slate-900">{reportStudent.studentName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Father Name</div>
                <div className="font-semibold text-slate-900">{reportStudent.fatherName}</div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Roll No &amp; Class</div>
                <div className="font-mono text-slate-800">
                  {reportStudent.rollNumber} · {reportStudent.className} ({reportStudent.section})
                </div>
              </div>
              <div>
                <div className="text-xs text-slate-500">Class Standing</div>
                <div className="font-mono font-semibold text-slate-900">
                  {reportStudent.rank ? `Rank #${reportStudent.rank}` : 'Unranked'} · Grade{' '}
                  {reportStudent.grade}
                </div>
              </div>
            </div>

            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">Term Examination Marks</h3>
              {reportExams.length === 0 ? (
                <p className="text-xs text-slate-500">No term exam records added yet.</p>
              ) : (
                <table className="w-full text-sm border border-slate-200 rounded-lg overflow-hidden">
                  <thead className="bg-slate-50 text-xs text-slate-500">
                    <tr>
                      <th className="py-2 px-3 text-left font-medium">Subject</th>
                      <th className="py-2 px-3 text-left font-medium">Term</th>
                      <th className="py-2 px-3 text-right font-medium">Obtained</th>
                      <th className="py-2 px-3 text-right font-medium">Total</th>
                      <th className="py-2 px-3 text-right font-medium">%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {reportExams.map((ex) => (
                      <tr key={ex.id}>
                        <td className="py-2 px-3">{ex.subject}</td>
                        <td className="py-2 px-3 text-slate-600">{ex.term}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{ex.obtainedMarks}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">{ex.totalMarks}</td>
                        <td className="py-2 px-3 text-right font-mono tabular-nums">
                          {calculatePercentage(ex.obtainedMarks, ex.totalMarks).toFixed(1)}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="mt-5">
              <h3 className="text-sm font-semibold text-slate-900 mb-2">
                Daily Tests Summary ({reportTests.length} tests)
              </h3>
              <p className="text-sm font-mono tabular-nums text-slate-700">
                {reportStudent.dailyObtained} / {reportStudent.dailyTotal} (
                {reportStudent.dailyPercentage.toFixed(1)}%)
              </p>
            </div>

            <div className="mt-6 pt-4 border-t border-slate-200 flex items-center justify-between text-sm">
              <div>
                <div className="text-xs text-slate-500">Overall Yearly Aggregate</div>
                <div className="text-lg font-mono font-semibold tabular-nums text-slate-900">
                  {reportStudent.overallObtained} / {reportStudent.overallTotal} (
                  {reportStudent.overallPercentage.toFixed(1)}%)
                </div>
              </div>
              <div className="text-right">
                <div className="text-xs text-slate-500">Principal</div>
                <div className="font-semibold text-slate-900">{profile.principalName}</div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
