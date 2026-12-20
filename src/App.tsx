import { useCallback, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  Award,
  BookOpen,
  CalendarCheck,
  ClipboardCheck,
  Cloud,
  Database,
  GraduationCap,
  LayoutDashboard,
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  Users,
  X,
} from 'lucide-react';
import { auth, googleProvider } from './lib/firebase';
import {
  deleteAnnualExamCloud,
  deleteDailyTestCloud,
  deleteStudentCloud,
  deleteTeacherCloud,
  fetchSchoolWorkspace,
  loadLocalPreview,
  saveLocalPreview,
  saveProfileCloud,
  saveStudentAttendanceBatchCloud,
  saveTeacherAttendanceBatchCloud,
  seedCloudWorkspace,
  upsertAnnualExamCloud,
  upsertDailyTestCloud,
  upsertStudentCloud,
  upsertTeacherCloud,
} from './lib/schoolStore';
import type {
  AnnualExam,
  DailyTest,
  PortalTab,
  SchoolProfile,
  SchoolSnapshot,
  Student,
  StudentAttendanceRecord,
  Teacher,
  TeacherAttendanceRecord,
} from './types';
import { OverviewView } from './components/OverviewView';
import { StudentsView } from './components/StudentsView';
import { DailyTestsView } from './components/DailyTestsView';
import { AnnualResultsView } from './components/AnnualResultsView';
import { TeachersView } from './components/TeachersView';
import { TeacherAttendanceView } from './components/TeacherAttendanceView';
import { StudentAttendanceView } from './components/StudentAttendanceView';
import { PrincipalView } from './components/PrincipalView';

const NAV_ITEMS: Array<{ id: PortalTab; label: string; icon: typeof LayoutDashboard }> = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'students', label: 'Students', icon: GraduationCap },
  { id: 'daily-tests', label: 'Daily Tests', icon: BookOpen },
  { id: 'annual-results', label: 'Annual Results', icon: Award },
  { id: 'teachers', label: 'Teachers', icon: Users },
  { id: 'teacher-attendance', label: 'Teacher Attendance', icon: CalendarCheck },
  { id: 'student-attendance', label: 'Student Attendance', icon: ClipboardCheck },
  { id: 'principal', label: 'Principal & School', icon: ShieldCheck },
];

const TAB_TITLES: Record<PortalTab, { title: string; subtitle: string }> = {
  overview: {
    title: 'School Overview',
    subtitle: 'Daily snapshot of enrollment, testing, faculty, and attendance',
  },
  students: {
    title: 'Students & Fathers',
    subtitle: 'Manage enrolled student names, father names, roll numbers, and classes',
  },
  'daily-tests': {
    title: 'Daily Test Marks',
    subtitle: 'Log and maintain everyday quiz and classroom test scores',
  },
  'annual-results': {
    title: 'Annual Yearly Results',
    subtitle: 'Combined daily tests and term exams with grades, ranks, and report cards',
  },
  teachers: {
    title: 'Teachers Directory',
    subtitle: 'Faculty records, subject assignments, qualifications, and contact details',
  },
  'teacher-attendance': {
    title: 'Teacher Attendance Portal',
    subtitle: 'Mark daily faculty attendance and review monthly presence rates',
  },
  'student-attendance': {
    title: 'Student Attendance',
    subtitle: 'Daily roll call across classes and sections',
  },
  principal: {
    title: 'Principal & School Profile',
    subtitle: 'Update leadership details, motto, contact info, and academic session dates',
  },
};

export function App() {
  const [activeTab, setActiveTab] = useState<PortalTab>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loadingData, setLoadingData] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [data, setData] = useState<SchoolSnapshot>(() => loadLocalPreview());

  const isCloud = Boolean(user);
  const ownerId = user ? user.uid : 'local-preview';

  const flashStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    setErrorBanner(null);
    window.setTimeout(() => {
      setStatusMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
      setErrorBanner(null);

      if (nextUser) {
        setLoadingData(true);
        try {
          const workspace = await fetchSchoolWorkspace(nextUser.uid);
          setData(workspace);
        } catch (err) {
          setErrorBanner(
            err instanceof Error
              ? 'Could not load cloud records. Check permissions or sign out to view preview.'
              : 'Could not load cloud records.'
          );
          console.error(err);
        } finally {
          setLoadingData(false);
        }
      } else {
        setData(loadLocalPreview());
      }
    });
    return unsubscribe;
  }, []);

  const updateLocal = useCallback((updater: (prev: SchoolSnapshot) => SchoolSnapshot) => {
    setData((prev) => {
      const next = updater(prev);
      if (!auth.currentUser) {
        saveLocalPreview(next);
      }
      return next;
    });
  }, []);

  async function handleSignIn() {
    setErrorBanner(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      setErrorBanner('Sign-in was cancelled or blocked by the browser popup settings.');
      console.error(err);
    }
  }

  async function handleSignOut() {
    await signOut(auth);
    flashStatus('Signed out — switched to local preview.');
  }

  async function handleSeedCloud() {
    if (!user) return;
    setSeeding(true);
    setErrorBanner(null);
    try {
      const seeded = await seedCloudWorkspace(user.uid);
      setData(seeded);
      flashStatus('Sample school records saved to your database.');
    } catch (err) {
      setErrorBanner('Could not populate sample data.');
      console.error(err);
    } finally {
      setSeeding(false);
    }
  }

  async function handleSaveStudent(student: Student, isNew: boolean) {
    if (isCloud && user) {
      await upsertStudentCloud(user.uid, student, isNew);
    }
    updateLocal((prev) => ({
      ...prev,
      students: isNew
        ? [...prev.students, student]
        : prev.students.map((s) => (s.id === student.id ? student : s)),
    }));
    flashStatus(isNew ? `Added ${student.name}.` : `Updated ${student.name}.`);
  }

  async function handleDeleteStudent(studentId: string) {
    if (isCloud && user) {
      await deleteStudentCloud(user.uid, studentId);
    }
    updateLocal((prev) => ({
      ...prev,
      students: prev.students.filter((s) => s.id !== studentId),
      dailyTests: prev.dailyTests.filter((t) => t.studentId !== studentId),
      annualExams: prev.annualExams.filter((e) => e.studentId !== studentId),
      studentAttendance: prev.studentAttendance.filter((a) => a.studentId !== studentId),
    }));
    flashStatus('Student record removed.');
  }

  async function handleSaveTest(record: DailyTest, isNew: boolean) {
    if (isCloud && user) {
      await upsertDailyTestCloud(user.uid, record, isNew);
    }
    updateLocal((prev) => ({
      ...prev,
      dailyTests: isNew
        ? [record, ...prev.dailyTests]
        : prev.dailyTests.map((t) => (t.id === record.id ? record : t)),
    }));
    flashStatus(isNew ? 'Daily test score saved.' : 'Daily test score updated.');
  }

  async function handleDeleteTest(testId: string) {
    if (isCloud && user) {
      await deleteDailyTestCloud(user.uid, testId);
    }
    updateLocal((prev) => ({
      ...prev,
      dailyTests: prev.dailyTests.filter((t) => t.id !== testId),
    }));
    flashStatus('Daily test entry removed.');
  }

  async function handleSaveExam(record: AnnualExam, isNew: boolean) {
    if (isCloud && user) {
      await upsertAnnualExamCloud(user.uid, record, isNew);
    }
    updateLocal((prev) => ({
      ...prev,
      annualExams: isNew
        ? [...prev.annualExams, record]
        : prev.annualExams.map((e) => (e.id === record.id ? record : e)),
    }));
    flashStatus('Exam marks saved.');
  }

  async function handleDeleteExam(examId: string) {
    if (isCloud && user) {
      await deleteAnnualExamCloud(user.uid, examId);
    }
    updateLocal((prev) => ({
      ...prev,
      annualExams: prev.annualExams.filter((e) => e.id !== examId),
    }));
    flashStatus('Exam entry removed.');
  }

  async function handleSaveTeacher(teacher: Teacher, isNew: boolean) {
    if (isCloud && user) {
      await upsertTeacherCloud(user.uid, teacher, isNew);
    }
    updateLocal((prev) => ({
      ...prev,
      teachers: isNew
        ? [...prev.teachers, teacher]
        : prev.teachers.map((t) => (t.id === teacher.id ? teacher : t)),
    }));
    flashStatus(isNew ? `Added ${teacher.name}.` : `Updated ${teacher.name}.`);
  }

  async function handleDeleteTeacher(teacherId: string) {
    if (isCloud && user) {
      await deleteTeacherCloud(user.uid, teacherId);
    }
    updateLocal((prev) => ({
      ...prev,
      teachers: prev.teachers.filter((t) => t.id !== teacherId),
      teacherAttendance: prev.teacherAttendance.filter((a) => a.teacherId !== teacherId),
    }));
    flashStatus('Teacher removed.');
  }

  async function handleSaveTeacherAttendance(batch: TeacherAttendanceRecord[]) {
    if (isCloud && user) {
      const existingIds = new Set(data.teacherAttendance.map((r) => r.id));
      await saveTeacherAttendanceBatchCloud(user.uid, batch, existingIds);
    }
    updateLocal((prev) => {
      const batchMap = new Map(batch.map((b) => [b.id, b]));
      const kept = prev.teacherAttendance.filter((r) => !batchMap.has(r.id));
      return { ...prev, teacherAttendance: [...kept, ...batch] };
    });
    flashStatus('Teacher attendance saved.');
  }

  async function handleSaveStudentAttendance(batch: StudentAttendanceRecord[]) {
    if (isCloud && user) {
      const existingIds = new Set(data.studentAttendance.map((r) => r.id));
      await saveStudentAttendanceBatchCloud(user.uid, batch, existingIds);
    }
    updateLocal((prev) => {
      const batchMap = new Map(batch.map((b) => [b.id, b]));
      const kept = prev.studentAttendance.filter((r) => !batchMap.has(r.id));
      return { ...prev, studentAttendance: [...kept, ...batch] };
    });
    flashStatus('Student attendance saved.');
  }

  async function handleSaveProfile(profile: SchoolProfile) {
    if (isCloud && user) {
      await saveProfileCloud(user.uid, profile);
    }
    updateLocal((prev) => ({ ...prev, profile }));
    flashStatus('Principal & school details updated.');
  }

  function handleNavigate(tab: PortalTab) {
    setActiveTab(tab);
    setSidebarOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function handleQuickAction(action: 'student' | 'test' | 'teacher') {
    if (action === 'student') handleNavigate('students');
    else if (action === 'test') handleNavigate('daily-tests');
    else handleNavigate('teachers');
  }

  const headerMeta = TAB_TITLES[activeTab];

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-slate-900/40 lg:hidden no-print"
          aria-hidden="true"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Left Sidebar Navigation */}
      <aside
        className={`no-print fixed lg:sticky top-0 left-0 z-50 h-screen w-[256px] shrink-0 bg-white border-r border-slate-200 flex flex-col justify-between transition-transform duration-200 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="flex flex-col min-h-0">
          {/* Brand Wordmark */}
          <div className="h-16 px-5 border-b border-slate-200 flex items-center justify-between shrink-0">
            <button
              type="button"
              onClick={() => handleNavigate('overview')}
              className="text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Oakridge Portal
            </button>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Close navigation menu"
              className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 lg:hidden"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Nav Links */}
          <nav className="p-3 space-y-0.5 overflow-y-auto flex-1" aria-label="Primary navigation">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavigate(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`w-full flex items-center gap-3 px-3 py-2.5 text-sm font-medium rounded-lg transition-colors duration-100 whitespace-nowrap shrink-0 ${
                    active
                      ? 'bg-[#1E3A5F] text-white'
                      : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>
        </div>

        {/* Account & Cloud Sync Footer */}
        <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-3 shrink-0">
          {isCloud && user ? (
            <>
              <div className="flex items-start gap-2.5">
                <Cloud className="w-4 h-4 text-emerald-700 mt-0.5 shrink-0" />
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 truncate">
                    {user.displayName || 'Administrator'}
                  </div>
                  <div className="text-[11px] text-slate-500 truncate">{user.email}</div>
                  <div className="text-[11px] text-emerald-700 mt-0.5">Cloud database synced</div>
                </div>
              </div>
              {data.students.length === 0 && data.teachers.length === 0 && (
                <button
                  type="button"
                  onClick={handleSeedCloud}
                  disabled={seeding}
                  className="w-full px-3 py-1.5 text-xs font-medium text-[#1E3A5F] bg-white border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center gap-1.5"
                >
                  <Database className="w-3.5 h-3.5" />
                  {seeding ? 'Loading...' : 'Load Sample Data'}
                </button>
              )}
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100 inline-flex items-center justify-center gap-1.5"
              >
                <LogOut className="w-3.5 h-3.5" />
                Sign Out
              </button>
            </>
          ) : (
            <>
              <div className="text-xs text-slate-600 leading-snug">
                <div className="font-semibold text-slate-900">Local Preview Mode</div>
                <p className="mt-0.5 text-[11px] text-slate-500">
                  Changes save in this browser. Sign in to sync across devices.
                </p>
              </div>
              <button
                type="button"
                onClick={handleSignIn}
                disabled={!authReady}
                className="w-full px-3 py-2 text-xs font-medium text-white bg-[#1E3A5F] rounded-lg hover:bg-[#162B47] disabled:opacity-60 inline-flex items-center justify-center gap-1.5 transition-colors"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign in with Google
              </button>
            </>
          )}
        </div>
      </aside>

      {/* Main Workspace */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 bg-white/95 backdrop-blur border-b border-slate-200 px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="p-2 -ml-2 rounded-lg text-slate-600 hover:bg-slate-100 lg:hidden shrink-0"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <h1 className="text-lg font-semibold text-slate-900 truncate leading-tight">
                {headerMeta.title}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 truncate">
                {headerMeta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-500 shrink-0">
            <span className="hidden md:inline whitespace-nowrap">
              {data.profile.schoolName} ·{' '}
              <span className="font-mono tabular-nums">{data.profile.academicYear}</span>
            </span>
          </div>
        </header>

        {/* Feedback Banners */}
        {(errorBanner || statusMessage) && (
          <div className="no-print px-4 sm:px-6 lg:px-8 pt-4">
            {errorBanner && (
              <div
                role="alert"
                className="px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-sm text-red-800 flex items-center justify-between gap-4"
              >
                <span>{errorBanner}</span>
                <button
                  type="button"
                  onClick={() => setErrorBanner(null)}
                  className="text-xs font-medium underline shrink-0"
                >
                  Dismiss
                </button>
              </div>
            )}
            {statusMessage && !errorBanner && (
              <div
                role="status"
                className="px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-sm text-emerald-900"
              >
                {statusMessage}
              </div>
            )}
          </div>
        )}

        {/* Active Page Content */}
        <main className="flex-1 px-4 sm:px-6 lg:px-8 py-6 max-w-[1400px] w-full mx-auto">
          {loadingData ? (
            <div className="space-y-4">
              <div className="h-44 rounded-xl bg-slate-200/70 animate-pulse" />
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="h-24 rounded-xl bg-slate-200/70 animate-pulse" />
                <div className="h-24 rounded-xl bg-slate-200/70 animate-pulse" />
                <div className="h-24 rounded-xl bg-slate-200/70 animate-pulse" />
                <div className="h-24 rounded-xl bg-slate-200/70 animate-pulse" />
              </div>
            </div>
          ) : (
            <>
              {activeTab === 'overview' && (
                <OverviewView
                  data={data}
                  onNavigate={handleNavigate}
                  onOpenQuickAction={handleQuickAction}
                />
              )}
              {activeTab === 'students' && (
                <StudentsView
                  students={data.students}
                  dailyTests={data.dailyTests}
                  annualExams={data.annualExams}
                  academicYear={data.profile.academicYear}
                  ownerId={ownerId}
                  onSaveStudent={handleSaveStudent}
                  onDeleteStudent={handleDeleteStudent}
                />
              )}
              {activeTab === 'daily-tests' && (
                <DailyTestsView
                  students={data.students}
                  dailyTests={data.dailyTests}
                  ownerId={ownerId}
                  onSaveTest={handleSaveTest}
                  onDeleteTest={handleDeleteTest}
                />
              )}
              {activeTab === 'annual-results' && (
                <AnnualResultsView
                  profile={data.profile}
                  students={data.students}
                  dailyTests={data.dailyTests}
                  annualExams={data.annualExams}
                  ownerId={ownerId}
                  onSaveExam={handleSaveExam}
                  onDeleteExam={handleDeleteExam}
                />
              )}
              {activeTab === 'teachers' && (
                <TeachersView
                  teachers={data.teachers}
                  teacherAttendance={data.teacherAttendance}
                  ownerId={ownerId}
                  onSaveTeacher={handleSaveTeacher}
                  onDeleteTeacher={handleDeleteTeacher}
                />
              )}
              {activeTab === 'teacher-attendance' && (
                <TeacherAttendanceView
                  teachers={data.teachers}
                  records={data.teacherAttendance}
                  ownerId={ownerId}
                  onSaveBatch={handleSaveTeacherAttendance}
                />
              )}
              {activeTab === 'student-attendance' && (
                <StudentAttendanceView
                  students={data.students}
                  records={data.studentAttendance}
                  ownerId={ownerId}
                  onSaveBatch={handleSaveStudentAttendance}
                />
              )}
              {activeTab === 'principal' && (
                <PrincipalView
                  profile={data.profile}
                  studentCount={data.students.length}
                  teacherCount={data.teachers.length}
                  onSaveProfile={handleSaveProfile}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
