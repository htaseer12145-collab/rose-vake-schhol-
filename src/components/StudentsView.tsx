import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { AnnualExam, DailyTest, Gender, Student, StudentStatus } from '../types';
import {
  buildCsv,
  computeStudentAnnualSummaries,
  downloadCsvFile,
  getTodayIso,
} from '../utils/academic';
import { CLASS_OPTIONS, SECTION_OPTIONS } from '../utils/seedData';
import { generateDocId, validateStudentInput } from '../utils/validation';
import { Modal } from './Modal';

interface StudentsViewProps {
  students: Student[];
  dailyTests: DailyTest[];
  annualExams: AnnualExam[];
  academicYear: string;
  ownerId: string;
  onSaveStudent: (student: Student, isNew: boolean) => Promise<void>;
  onDeleteStudent: (studentId: string) => Promise<void>;
}

const EMPTY_FORM = {
  name: '',
  fatherName: '',
  rollNumber: '',
  className: 'Grade 10',
  section: 'A',
  gender: 'Male' as Gender,
  phone: '',
  admissionDate: getTodayIso(),
  status: 'active' as StudentStatus,
};

export function StudentsView({
  students,
  dailyTests,
  annualExams,
  academicYear,
  ownerId,
  onSaveStudent,
  onDeleteStudent,
}: StudentsViewProps) {
  const [search, setSearch] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Student | null>(null);

  const summariesMap = useMemo(() => {
    const list = computeStudentAnnualSummaries(students, dailyTests, annualExams, academicYear);
    return new Map(list.map((item) => [item.studentId, item]));
  }, [students, dailyTests, annualExams, academicYear]);

  const classes = useMemo(() => {
    const unique = new Set([...CLASS_OPTIONS, ...students.map((s) => s.className)]);
    return Array.from(unique);
  }, [students]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return students
      .filter((s) => classFilter === 'all' || s.className === classFilter)
      .filter((s) => {
        if (!q) return true;
        return (
          s.name.toLowerCase().includes(q) ||
          s.fatherName.toLowerCase().includes(q) ||
          s.rollNumber.toLowerCase().includes(q) ||
          s.className.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.rollNumber.localeCompare(b.rollNumber));
  }, [students, search, classFilter]);

  function openAdd() {
    setEditingStudent(null);
    setForm({ ...EMPTY_FORM, admissionDate: getTodayIso() });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(student: Student) {
    setEditingStudent(student);
    setForm({
      name: student.name,
      fatherName: student.fatherName,
      rollNumber: student.rollNumber,
      className: student.className,
      section: student.section,
      gender: student.gender,
      phone: student.phone,
      admissionDate: student.admissionDate,
      status: student.status,
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validateStudentInput(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const record: Student = {
        id: editingStudent ? editingStudent.id : generateDocId('stu'),
        name: form.name.trim(),
        fatherName: form.fatherName.trim(),
        rollNumber: form.rollNumber.trim(),
        className: form.className.trim(),
        section: form.section.trim(),
        gender: form.gender,
        phone: form.phone.trim(),
        admissionDate: form.admissionDate,
        status: form.status,
        ownerId,
      };
      await onSaveStudent(record, !editingStudent);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save student record.');
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      [
        'Roll No',
        'Student Name',
        'Father Name',
        'Class',
        'Section',
        'Gender',
        'Contact Phone',
        'Admission Date',
        'Daily Test %',
        'Annual Overall %',
        'Grade',
        'Status',
      ],
      filtered.map((s) => {
        const sum = summariesMap.get(s.id);
        return [
          s.rollNumber,
          s.name,
          s.fatherName,
          s.className,
          s.section,
          s.gender,
          s.phone,
          s.admissionDate,
          sum && sum.dailyTotal > 0 ? sum.dailyPercentage.toFixed(1) : '',
          sum && sum.overallTotal > 0 ? sum.overallPercentage.toFixed(1) : '',
          sum?.grade ?? '',
          s.status,
        ];
      })
    );
    downloadCsvFile(`students-${academicYear}.csv`, csv);
  }

  return (
    <div className="space-y-5">
      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search student, father name, or roll no..."
              aria-label="Search students"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <select
            value={classFilter}
            onChange={(e) => setClassFilter(e.target.value)}
            aria-label="Filter by class"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
          >
            <option value="all">All Classes ({students.length})</option>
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
            className="px-3.5 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-50 transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Download className="w-4 h-4" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAdd}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] transition-colors inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Student
          </button>
        </div>
      </div>

      {/* Students Table */}
      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-base font-semibold text-slate-900">No students found</h3>
            <p className="mt-1 text-sm text-slate-500">
              {students.length === 0
                ? 'Start by adding your first student with father name and roll number.'
                : 'Try adjusting your search or class filter.'}
            </p>
            {students.length === 0 && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] transition-colors"
              >
                Add First Student
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-left font-medium">Roll No</th>
                  <th className="py-3 px-4 text-left font-medium">Student Name</th>
                  <th className="py-3 px-4 text-left font-medium">Father Name</th>
                  <th className="py-3 px-4 text-left font-medium">Class</th>
                  <th className="py-3 px-4 text-left font-medium">Phone</th>
                  <th className="py-3 px-4 text-right font-medium">Daily Avg</th>
                  <th className="py-3 px-4 text-right font-medium">Annual %</th>
                  <th className="py-3 px-4 text-left font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((s) => {
                  const sum = summariesMap.get(s.id);
                  return (
                    <tr key={s.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                        {s.rollNumber}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {s.name}
                      </td>
                      <td className="py-3 px-4 text-slate-700 whitespace-nowrap">
                        {s.fatherName}
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {s.className} · {s.section}
                      </td>
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-500 whitespace-nowrap">
                        {s.phone || '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {sum && sum.dailyTotal > 0 ? `${sum.dailyPercentage.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {sum && sum.overallTotal > 0
                          ? `${sum.overallPercentage.toFixed(1)}% (${sum.grade})`
                          : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                        {s.status === 'active' && <span className="text-emerald-700">Active</span>}
                        {s.status === 'inactive' && <span className="text-amber-700">Inactive</span>}
                        {s.status === 'graduated' && <span className="text-indigo-700">Graduated</span>}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(s)}
                            aria-label={`Edit ${s.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(s)}
                            aria-label={`Delete ${s.name}`}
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

      {/* Add/Edit Student Modal */}
      <Modal
        open={modalOpen}
        title={editingStudent ? 'Edit Student Record' : 'Add New Student'}
        description="Maintain accurate student name, father name, roll number, and class placement."
        onClose={() => setModalOpen(false)}
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800">
              {error}
            </div>
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label htmlFor="stu-name" className="block text-sm font-medium text-slate-700 mb-1">
                Student Name *
              </label>
              <input
                id="stu-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Ayesha Mahmood"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="stu-father" className="block text-sm font-medium text-slate-700 mb-1">
                Father Name *
              </label>
              <input
                id="stu-father"
                type="text"
                required
                value={form.fatherName}
                onChange={(e) => setForm((f) => ({ ...f, fatherName: e.target.value }))}
                placeholder="e.g. Tariq Mahmood"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="stu-roll" className="block text-sm font-medium text-slate-700 mb-1">
                Roll Number *
              </label>
              <input
                id="stu-roll"
                type="text"
                required
                value={form.rollNumber}
                onChange={(e) => setForm((f) => ({ ...f, rollNumber: e.target.value }))}
                placeholder="e.g. GR10-009"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="stu-class" className="block text-sm font-medium text-slate-700 mb-1">
                Class *
              </label>
              <select
                id="stu-class"
                value={form.className}
                onChange={(e) => setForm((f) => ({ ...f, className: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none bg-white"
              >
                {CLASS_OPTIONS.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="stu-section" className="block text-sm font-medium text-slate-700 mb-1">
                Section *
              </label>
              <select
                id="stu-section"
                value={form.section}
                onChange={(e) => setForm((f) => ({ ...f, section: e.target.value }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none bg-white"
              >
                {SECTION_OPTIONS.map((sec) => (
                  <option key={sec} value={sec}>
                    {sec}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="stu-gender" className="block text-sm font-medium text-slate-700 mb-1">
                Gender
              </label>
              <select
                id="stu-gender"
                value={form.gender}
                onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value as Gender }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none bg-white"
              >
                <option value="Male">Male</option>
                <option value="Female">Female</option>
                <option value="Other">Other</option>
              </select>
            </div>
            <div>
              <label htmlFor="stu-phone" className="block text-sm font-medium text-slate-700 mb-1">
                Parent Phone
              </label>
              <input
                id="stu-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+92 300 0000000"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="stu-date" className="block text-sm font-medium text-slate-700 mb-1">
                Admission Date
              </label>
              <input
                id="stu-date"
                type="date"
                value={form.admissionDate}
                onChange={(e) => setForm((f) => ({ ...f, admissionDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            {editingStudent && (
              <div className="sm:col-span-2">
                <label htmlFor="stu-status" className="block text-sm font-medium text-slate-700 mb-1">
                  Enrollment Status
                </label>
                <select
                  id="stu-status"
                  value={form.status}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, status: e.target.value as StudentStatus }))
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none bg-white"
                >
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="graduated">Graduated</option>
                </select>
              </div>
            )}
          </div>

          <div className="pt-3 flex items-center justify-end gap-2.5 border-t border-slate-100">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-60 transition-colors"
            >
              {saving ? 'Saving...' : editingStudent ? 'Save Changes' : 'Add Student'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        open={Boolean(confirmDelete)}
        title="Remove Student Record"
        onClose={() => setConfirmDelete(null)}
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600">
          Are you sure you want to remove{' '}
          <strong className="text-slate-900">{confirmDelete?.name}</strong> (S/D of{' '}
          {confirmDelete?.fatherName}) from the student directory?
        </p>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmDelete(null)}
            className="px-4 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!confirmDelete) return;
              await onDeleteStudent(confirmDelete.id);
              setConfirmDelete(null);
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
          >
            Delete Student
          </button>
        </div>
      </Modal>
    </div>
  );
}
