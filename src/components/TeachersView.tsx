import React, { useMemo, useState } from 'react';
import { Download, Pencil, Plus, Search, Trash2 } from 'lucide-react';
import type { Teacher, TeacherAttendanceRecord, TeacherStatus } from '../types';
import {
  buildCsv,
  downloadCsvFile,
  getTeacherAttendanceStats,
  getTodayIso,
} from '../utils/academic';
import { SUBJECT_OPTIONS } from '../utils/seedData';
import { generateDocId, validateTeacherInput } from '../utils/validation';
import { Modal } from './Modal';

interface TeachersViewProps {
  teachers: Teacher[];
  teacherAttendance: TeacherAttendanceRecord[];
  ownerId: string;
  onSaveTeacher: (teacher: Teacher, isNew: boolean) => Promise<void>;
  onDeleteTeacher: (teacherId: string) => Promise<void>;
}

const EMPTY_FORM = {
  name: '',
  employeeId: '',
  subject: 'Mathematics',
  assignedClass: 'Grade 10 - A',
  qualification: '',
  phone: '',
  email: '',
  joiningDate: getTodayIso(),
  status: 'active' as TeacherStatus,
};

export function TeachersView({
  teachers,
  teacherAttendance,
  ownerId,
  onSaveTeacher,
  onDeleteTeacher,
}: TeachersViewProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Teacher | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<Teacher | null>(null);

  const statsMap = useMemo(() => {
    const list = getTeacherAttendanceStats(teachers, teacherAttendance);
    return new Map(list.map((item) => [item.teacher.id, item.summary]));
  }, [teachers, teacherAttendance]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return teachers
      .filter((t) => statusFilter === 'all' || t.status === statusFilter)
      .filter((t) => {
        if (!q) return true;
        return (
          t.name.toLowerCase().includes(q) ||
          t.employeeId.toLowerCase().includes(q) ||
          t.subject.toLowerCase().includes(q) ||
          t.assignedClass.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.employeeId.localeCompare(b.employeeId));
  }, [teachers, search, statusFilter]);

  function openAdd() {
    setEditing(null);
    setForm({ ...EMPTY_FORM, joiningDate: getTodayIso() });
    setError(null);
    setModalOpen(true);
  }

  function openEdit(t: Teacher) {
    setEditing(t);
    setForm({
      name: t.name,
      employeeId: t.employeeId,
      subject: t.subject,
      assignedClass: t.assignedClass,
      qualification: t.qualification,
      phone: t.phone,
      email: t.email,
      joiningDate: t.joiningDate,
      status: t.status,
    });
    setError(null);
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const validationError = validateTeacherInput(form);
    if (validationError) {
      setError(validationError);
      return;
    }
    setError(null);
    setSaving(true);
    try {
      const record: Teacher = {
        id: editing ? editing.id : generateDocId('tchr'),
        name: form.name.trim(),
        employeeId: form.employeeId.trim(),
        subject: form.subject.trim(),
        assignedClass: form.assignedClass.trim(),
        qualification: form.qualification.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        joiningDate: form.joiningDate,
        status: form.status,
        ownerId,
      };
      await onSaveTeacher(record, !editing);
      setModalOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save teacher profile.');
    } finally {
      setSaving(false);
    }
  }

  function handleExportCsv() {
    const csv = buildCsv(
      ['Employee ID', 'Teacher Name', 'Subject', 'Assigned Class', 'Qualification', 'Phone', 'Email', 'Attendance %', 'Status'],
      filtered.map((t) => {
        const stat = statsMap.get(t.id);
        return [
          t.employeeId,
          t.name,
          t.subject,
          t.assignedClass,
          t.qualification,
          t.phone,
          t.email,
          stat && stat.total > 0 ? stat.ratePercentage.toFixed(1) : '',
          t.status,
        ];
      })
    );
    downloadCsvFile('teachers-directory.csv', csv);
  }

  return (
    <div className="space-y-5">
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 flex-1">
          <div className="relative flex-1 max-w-sm">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search teacher, ID, subject..."
              aria-label="Search teachers"
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            aria-label="Filter teachers by status"
            className="px-3 py-2 text-sm border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:border-[#1E3A5F] outline-none"
          >
            <option value="all">All Statuses ({teachers.length})</option>
            <option value="active">Active</option>
            <option value="on_leave">On Leave</option>
            <option value="inactive">Inactive</option>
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
            onClick={openAdd}
            className="px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] inline-flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            <Plus className="w-4 h-4" />
            Add Teacher
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-base font-semibold text-slate-900">No teachers found</h3>
            <p className="mt-1 text-sm text-slate-500">
              Add teaching staff members to manage subjects and track daily attendance.
            </p>
            {teachers.length === 0 && (
              <button
                type="button"
                onClick={openAdd}
                className="mt-4 px-4 py-2 text-sm font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47]"
              >
                Add First Teacher
              </button>
            )}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                <tr>
                  <th className="py-3 px-4 text-left font-medium">ID</th>
                  <th className="py-3 px-4 text-left font-medium">Teacher Name</th>
                  <th className="py-3 px-4 text-left font-medium">Subject</th>
                  <th className="py-3 px-4 text-left font-medium">Assigned Class</th>
                  <th className="py-3 px-4 text-left font-medium">Contact</th>
                  <th className="py-3 px-4 text-right font-medium">Attendance</th>
                  <th className="py-3 px-4 text-left font-medium">Status</th>
                  <th className="py-3 px-4 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filtered.map((t) => {
                  const stat = statsMap.get(t.id);
                  return (
                    <tr key={t.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-xs text-slate-600 whitespace-nowrap">
                        {t.employeeId}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900 whitespace-nowrap">{t.name}</div>
                        <div className="text-xs text-slate-500 whitespace-nowrap">
                          {t.qualification || 'Faculty Member'}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-slate-800 whitespace-nowrap">{t.subject}</td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {t.assignedClass || '—'}
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
                          {t.phone || '—'}
                        </div>
                        <div className="text-xs text-slate-500 truncate max-w-[180px]">
                          {t.email || ''}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900 whitespace-nowrap">
                        {stat && stat.total > 0 ? `${stat.ratePercentage.toFixed(1)}%` : '—'}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap text-xs font-medium">
                        {t.status === 'active' && <span className="text-emerald-700">Active</span>}
                        {t.status === 'on_leave' && <span className="text-amber-700">On Leave</span>}
                        {t.status === 'inactive' && <span className="text-slate-500">Inactive</span>}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEdit(t)}
                            aria-label={`Edit ${t.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100"
                          >
                            <Pencil className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(t)}
                            aria-label={`Delete ${t.name}`}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-red-700 hover:bg-red-50"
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

      <Modal
        open={modalOpen}
        title={editing ? 'Edit Teacher Profile' : 'Add New Teacher'}
        description="Maintain faculty details, subject assignments, and contact information."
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
              <label htmlFor="t-name" className="block text-sm font-medium text-slate-700 mb-1">
                Teacher Name *
              </label>
              <input
                id="t-name"
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                placeholder="e.g. Ms. Sarah Khan"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="t-emp" className="block text-sm font-medium text-slate-700 mb-1">
                Employee ID *
              </label>
              <input
                id="t-emp"
                type="text"
                required
                value={form.employeeId}
                onChange={(e) => setForm((f) => ({ ...f, employeeId: e.target.value }))}
                placeholder="e.g. FAC-107"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:border-[#1E3A5F] outline-none"
              />
            </div>
            <div>
              <label htmlFor="t-subj" className="block text-sm font-medium text-slate-700 mb-1">
                Primary Subject *
              </label>
              <select
                id="t-subj"
                value={form.subject}
                onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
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
              <label htmlFor="t-class" className="block text-sm font-medium text-slate-700 mb-1">
                Assigned Class
              </label>
              <input
                id="t-class"
                type="text"
                value={form.assignedClass}
                onChange={(e) => setForm((f) => ({ ...f, assignedClass: e.target.value }))}
                placeholder="e.g. Grade 9 - A"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label htmlFor="t-qual" className="block text-sm font-medium text-slate-700 mb-1">
                Qualification
              </label>
              <input
                id="t-qual"
                type="text"
                value={form.qualification}
                onChange={(e) => setForm((f) => ({ ...f, qualification: e.target.value }))}
                placeholder="e.g. M.Sc. Physics"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label htmlFor="t-join" className="block text-sm font-medium text-slate-700 mb-1">
                Joining Date
              </label>
              <input
                id="t-join"
                type="date"
                value={form.joiningDate}
                onChange={(e) => setForm((f) => ({ ...f, joiningDate: e.target.value }))}
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label htmlFor="t-phone" className="block text-sm font-medium text-slate-700 mb-1">
                Phone
              </label>
              <input
                id="t-phone"
                type="tel"
                value={form.phone}
                onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                placeholder="+92 300 0000000"
                className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div>
              <label htmlFor="t-email" className="block text-sm font-medium text-slate-700 mb-1">
                Email
              </label>
              <input
                id="t-email"
                type="email"
                value={form.email}
                onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                placeholder="name@school.edu"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg outline-none focus:border-[#1E3A5F]"
              />
            </div>
            <div className="sm:col-span-2">
              <label htmlFor="t-status" className="block text-sm font-medium text-slate-700 mb-1">
                Employment Status
              </label>
              <select
                id="t-status"
                value={form.status}
                onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as TeacherStatus }))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white outline-none focus:border-[#1E3A5F]"
              >
                <option value="active">Active</option>
                <option value="on_leave">On Leave</option>
                <option value="inactive">Inactive</option>
              </select>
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
              {saving ? 'Saving...' : editing ? 'Save Changes' : 'Add Teacher'}
            </button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(confirmDelete)}
        title="Remove Teacher"
        onClose={() => setConfirmDelete(null)}
        maxWidth="max-w-md"
      >
        <p className="text-sm text-slate-600">
          Remove <strong className="text-slate-900">{confirmDelete?.name}</strong> from the faculty
          directory?
        </p>
        <div className="mt-5 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={() => setConfirmDelete(null)}
            className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={async () => {
              if (!confirmDelete) return;
              await onDeleteTeacher(confirmDelete.id);
              setConfirmDelete(null);
            }}
            className="px-4 py-2 text-sm font-medium text-white bg-red-600 rounded-lg hover:bg-red-700"
          >
            Delete Teacher
          </button>
        </div>
      </Modal>
    </div>
  );
}
