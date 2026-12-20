import {
  ArrowUpRight,
  BookOpen,
  CalendarCheck,
  GraduationCap,
  Users,
} from 'lucide-react';
import type { PortalTab, SchoolSnapshot } from '../types';
import {
  calculatePercentage,
  computeAttendanceSummary,
  computeStudentAnnualSummaries,
  formatDisplayDate,
  getTodayIso,
} from '../utils/academic';
import campusBanner from '../assets/images/school_campus_banner_1797762778126.jpg';
import principalPortrait from '../assets/images/principal_portrait_1797762778868.jpg';

interface OverviewViewProps {
  data: SchoolSnapshot;
  onNavigate: (tab: PortalTab) => void;
  onOpenQuickAction: (action: 'student' | 'test' | 'teacher') => void;
}

export function OverviewView({ data, onNavigate, onOpenQuickAction }: OverviewViewProps) {
  const today = getTodayIso();
  const activeStudents = data.students.filter((s) => s.status === 'active');
  const activeTeachers = data.teachers.filter((t) => t.status === 'active');

  const todayTeacherAtt = data.teacherAttendance.filter((r) => r.date === today);
  const teacherAttSummary = computeAttendanceSummary(todayTeacherAtt);
  const allTeacherAttSummary = computeAttendanceSummary(data.teacherAttendance);

  const todayStudentAtt = data.studentAttendance.filter((r) => r.date === today);
  const studentAttSummary = computeAttendanceSummary(todayStudentAtt);

  const testObtained = data.dailyTests.reduce((sum, t) => sum + t.obtainedMarks, 0);
  const testTotal = data.dailyTests.reduce((sum, t) => sum + t.totalMarks, 0);
  const avgDailyPct = calculatePercentage(testObtained, testTotal);

  const annualSummaries = computeStudentAnnualSummaries(
    data.students,
    data.dailyTests,
    data.annualExams,
    data.profile.academicYear
  );
  const topStudents = annualSummaries.filter((s) => s.overallTotal > 0).slice(0, 5);
  const recentTests = [...data.dailyTests]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 5);

  const kpis = [
    {
      label: 'Enrolled Students',
      value: String(activeStudents.length),
      detail: `${data.students.length} total on roll`,
      icon: GraduationCap,
      tab: 'students' as PortalTab,
    },
    {
      label: 'Teaching Staff',
      value: String(activeTeachers.length),
      detail: `${data.teachers.length} faculty members`,
      icon: Users,
      tab: 'teachers' as PortalTab,
    },
    {
      label: 'Teacher Attendance Today',
      value: todayTeacherAtt.length > 0 ? `${teacherAttSummary.ratePercentage}%` : '—',
      detail:
        todayTeacherAtt.length > 0
          ? `${teacherAttSummary.present + teacherAttSummary.late} present/late · ${todayTeacherAtt.length} marked`
          : 'Not marked yet today',
      icon: CalendarCheck,
      tab: 'teacher-attendance' as PortalTab,
    },
    {
      label: 'Daily Test Average',
      value: data.dailyTests.length > 0 ? `${avgDailyPct}%` : '—',
      detail: `${data.dailyTests.length} daily tests logged`,
      icon: BookOpen,
      tab: 'daily-tests' as PortalTab,
    },
  ];

  return (
    <div className="space-y-6">
      {/* Campus & Principal Welcome Strip */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        <div className="lg:col-span-8 relative overflow-hidden rounded-xl border border-slate-200 bg-slate-900 min-h-[260px] flex flex-col justify-end">
          <img
            src={campusBanner}
            alt="Oakridge Secondary School campus courtyard"
            referrerPolicy="no-referrer"
            className="absolute inset-0 w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/95 via-slate-950/75 to-slate-950/40" />
          <div className="relative z-10 p-6 pt-16 sm:p-7 sm:pt-20 flex flex-col justify-end">
            <p className="text-xs font-medium text-slate-200 tracking-wide">
              {data.profile.academicYear} Session · {data.profile.campusAddress}
            </p>
            <h2 className="mt-1.5 text-2xl sm:text-3xl font-semibold text-white tracking-tight">
              {data.profile.schoolName}
            </h2>
            <p className="mt-1 text-sm text-slate-100 max-w-2xl">{data.profile.motto}</p>
            <div className="mt-5 flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={() => onOpenQuickAction('student')}
                className="px-4 py-2 text-sm font-medium text-slate-950 bg-white rounded-lg hover:bg-slate-100 transition-colors whitespace-nowrap shrink-0"
              >
                Add Student
              </button>
              <button
                type="button"
                onClick={() => onOpenQuickAction('test')}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900/60 border border-white/40 rounded-lg hover:bg-slate-900/80 transition-colors whitespace-nowrap shrink-0"
              >
                Record Daily Test
              </button>
              <button
                type="button"
                onClick={() => onNavigate('teacher-attendance')}
                className="px-4 py-2 text-sm font-medium text-white bg-slate-900/60 border border-white/40 rounded-lg hover:bg-slate-900/80 transition-colors whitespace-nowrap shrink-0"
              >
                Mark Teacher Attendance
              </button>
            </div>
          </div>
        </div>

        {/* Principal Card */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">Office of the Principal</span>
              <button
                type="button"
                onClick={() => onNavigate('principal')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline inline-flex items-center gap-0.5 whitespace-nowrap shrink-0"
              >
                Manage
                <ArrowUpRight className="w-3.5 h-3.5" />
              </button>
            </div>
            <div className="mt-4 flex items-center gap-3.5">
              <div className="w-16 h-16 rounded-full overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                <img
                  src={principalPortrait}
                  alt={data.profile.principalName}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover object-top"
                />
              </div>
              <div className="min-w-0">
                <h3 className="text-base font-semibold text-slate-900 truncate">
                  {data.profile.principalName}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                  {data.profile.principalQualification || 'School Principal'}
                </p>
              </div>
            </div>
            <p className="mt-4 text-sm text-slate-600 leading-relaxed">
              {data.profile.principalMessage}
            </p>
          </div>
          <div className="mt-4 pt-4 border-t border-slate-100 text-xs text-slate-500 flex flex-wrap gap-x-2 gap-y-1">
            <span>{data.profile.principalEmail || 'No email set'}</span>
            {data.profile.principalPhone && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{data.profile.principalPhone}</span>
              </>
            )}
          </div>
        </div>
      </section>

      {/* KPI Row */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {kpis.map((item) => {
          const Icon = item.icon;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => onNavigate(item.tab)}
              className="text-left bg-white border border-slate-200 rounded-xl p-5 hover:border-slate-300 transition-colors flex flex-col justify-between gap-3"
            >
              <div className="flex items-center justify-between w-full">
                <span className="text-sm font-medium text-slate-600">{item.label}</span>
                <Icon className="w-4 h-4 text-slate-400 shrink-0" />
              </div>
              <div>
                <div className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                  {item.value}
                </div>
                <p className="mt-1 text-xs text-slate-500 tabular-nums">{item.detail}</p>
              </div>
            </button>
          );
        })}
      </section>

      {/* Secondary Snapshot Row */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* Top Yearly Performers */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden flex flex-col">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-semibold text-slate-900">Annual Standing</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Combined daily tests and term exams · {data.profile.academicYear}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('annual-results')}
              className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
            >
              View full sheet
            </button>
          </div>
          {topStudents.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Add student test or exam scores to view annual rankings.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 text-xs text-slate-500">
                  <tr>
                    <th className="py-2.5 px-4 text-left font-medium">Rank</th>
                    <th className="py-2.5 px-4 text-left font-medium">Student &amp; Father</th>
                    <th className="py-2.5 px-4 text-left font-medium">Class</th>
                    <th className="py-2.5 px-4 text-right font-medium">Marks</th>
                    <th className="py-2.5 px-4 text-right font-medium">Overall %</th>
                    <th className="py-2.5 px-4 text-right font-medium">Grade</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {topStudents.map((s) => (
                    <tr key={s.studentId} className="hover:bg-slate-50 transition-colors">
                      <td className="py-3 px-4 font-mono tabular-nums text-slate-600">
                        #{s.rank}
                      </td>
                      <td className="py-3 px-4">
                        <div className="font-medium text-slate-900">{s.studentName}</div>
                        <div className="text-xs text-slate-500">S/D of {s.fatherName}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 whitespace-nowrap">
                        {s.className} · {s.section}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-700 whitespace-nowrap">
                        {s.overallObtained}/{s.overallTotal}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-medium text-slate-900">
                        {s.overallPercentage.toFixed(1)}%
                      </td>
                      <td className="py-3 px-4 text-right font-semibold text-slate-800">
                        {s.grade}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Right Stack: Recent Daily Tests + Attendance Overview */}
        <div className="lg:col-span-5 space-y-5">
          <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
            <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-slate-900">Recent Daily Tests</h3>
                <p className="text-xs text-slate-500 mt-0.5">Latest recorded scores</p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('daily-tests')}
                className="text-xs font-medium text-[#1E3A5F] hover:underline whitespace-nowrap shrink-0"
              >
                All tests
              </button>
            </div>
            {recentTests.length === 0 ? (
              <div className="p-6 text-center text-sm text-slate-500">
                No daily tests recorded yet.
              </div>
            ) : (
              <ul className="divide-y divide-slate-100">
                {recentTests.map((t) => {
                  const pct = calculatePercentage(t.obtainedMarks, t.totalMarks);
                  return (
                    <li
                      key={t.id}
                      className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-slate-50 transition-colors"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium text-slate-900 truncate">
                          {t.studentName}
                        </div>
                        <div className="text-xs text-slate-500 truncate">
                          {t.subject} · {formatDisplayDate(t.date)}
                        </div>
                      </div>
                      <div className="text-right shrink-0">
                        <div className="text-sm font-mono tabular-nums font-medium text-slate-900">
                          {t.obtainedMarks}/{t.totalMarks}
                        </div>
                        <div
                          className={`text-xs font-mono tabular-nums ${
                            pct >= 50 ? 'text-emerald-700' : 'text-red-700'
                          }`}
                        >
                          {pct.toFixed(1)}%
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-5">
            <div className="flex items-center justify-between gap-3">
              <h3 className="text-base font-semibold text-slate-900">Attendance Snapshot</h3>
              <span className="text-xs text-slate-500 font-mono tabular-nums">
                {formatDisplayDate(today)}
              </span>
            </div>
            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 font-medium">Teachers (Overall History)</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {allTeacherAttSummary.ratePercentage}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-[#1E3A5F] transition-all"
                    style={{ width: `${Math.min(100, allTeacherAttSummary.ratePercentage)}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-slate-500 tabular-nums">
                  {allTeacherAttSummary.present} present · {allTeacherAttSummary.late} late ·{' '}
                  {allTeacherAttSummary.absent} absent · {allTeacherAttSummary.leave} leave
                </p>
              </div>
              <div className="pt-3 border-t border-slate-100">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-slate-700 font-medium">Students Today</span>
                  <span className="font-mono tabular-nums font-semibold text-slate-900">
                    {todayStudentAtt.length > 0 ? `${studentAttSummary.ratePercentage}%` : '—'}
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-emerald-600 transition-all"
                    style={{
                      width: `${
                        todayStudentAtt.length > 0
                          ? Math.min(100, studentAttSummary.ratePercentage)
                          : 0
                      }%`,
                    }}
                  />
                </div>
                <div className="mt-1.5 flex items-center justify-between text-xs text-slate-500">
                  <span className="tabular-nums">
                    {studentAttSummary.present + studentAttSummary.late} present/late ·{' '}
                    {todayStudentAtt.length} marked
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('student-attendance')}
                    className="text-[#1E3A5F] font-medium hover:underline"
                  >
                    Open roll call
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
