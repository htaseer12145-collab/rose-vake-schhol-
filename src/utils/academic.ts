import type {
  AnnualExam,
  AttendanceStatus,
  DailyTest,
  Student,
  StudentAttendanceRecord,
  Teacher,
  TeacherAttendanceRecord,
} from '../types';

export interface GradeResult {
  grade: string;
  remark: string;
  passed: boolean;
}

export function calculatePercentage(obtained: number, total: number): number {
  if (!Number.isFinite(obtained) || !Number.isFinite(total) || total <= 0) {
    return 0;
  }
  const pct = (obtained / total) * 100;
  return Math.round(pct * 10) / 10;
}

export function getGradeFromPercentage(pct: number): GradeResult {
  if (pct >= 90) return { grade: 'A+', remark: 'Outstanding', passed: true };
  if (pct >= 80) return { grade: 'A', remark: 'Excellent', passed: true };
  if (pct >= 70) return { grade: 'B', remark: 'Very Good', passed: true };
  if (pct >= 60) return { grade: 'C', remark: 'Good', passed: true };
  if (pct >= 50) return { grade: 'D', remark: 'Satisfactory', passed: true };
  if (pct >= 40) return { grade: 'E', remark: 'Pass', passed: true };
  return { grade: 'F', remark: 'Needs Support', passed: false };
}

export interface StudentAnnualSummary {
  studentId: string;
  studentName: string;
  fatherName: string;
  rollNumber: string;
  className: string;
  section: string;
  dailyTestCount: number;
  dailyObtained: number;
  dailyTotal: number;
  dailyPercentage: number;
  examCount: number;
  examObtained: number;
  examTotal: number;
  examPercentage: number;
  overallObtained: number;
  overallTotal: number;
  overallPercentage: number;
  grade: string;
  remark: string;
  passed: boolean;
  rank: number | null;
}

export function computeStudentAnnualSummaries(
  students: Student[],
  dailyTests: DailyTest[],
  annualExams: AnnualExam[],
  academicYearFilter?: string
): StudentAnnualSummary[] {
  const summaries: StudentAnnualSummary[] = students.map((student) => {
    const studentTests = dailyTests.filter((t) => t.studentId === student.id);
    const studentExams = annualExams.filter(
      (e) =>
        e.studentId === student.id &&
        (!academicYearFilter || academicYearFilter === 'all' || e.academicYear === academicYearFilter)
    );

    const dailyObtained = studentTests.reduce((sum, t) => sum + t.obtainedMarks, 0);
    const dailyTotal = studentTests.reduce((sum, t) => sum + t.totalMarks, 0);
    const dailyPercentage = calculatePercentage(dailyObtained, dailyTotal);

    const examObtained = studentExams.reduce((sum, e) => sum + e.obtainedMarks, 0);
    const examTotal = studentExams.reduce((sum, e) => sum + e.totalMarks, 0);
    const examPercentage = calculatePercentage(examObtained, examTotal);

    const overallObtained = dailyObtained + examObtained;
    const overallTotal = dailyTotal + examTotal;
    const overallPercentage = calculatePercentage(overallObtained, overallTotal);
    const { grade, remark, passed } =
      overallTotal > 0
        ? getGradeFromPercentage(overallPercentage)
        : { grade: '—', remark: 'No marks yet', passed: true };

    return {
      studentId: student.id,
      studentName: student.name,
      fatherName: student.fatherName,
      rollNumber: student.rollNumber,
      className: student.className,
      section: student.section,
      dailyTestCount: studentTests.length,
      dailyObtained,
      dailyTotal,
      dailyPercentage,
      examCount: studentExams.length,
      examObtained,
      examTotal,
      examPercentage,
      overallObtained,
      overallTotal,
      overallPercentage,
      grade,
      remark,
      passed,
      rank: null,
    };
  });

  // Compute competition ranks among students with recorded total marks
  const ranked = summaries
    .filter((s) => s.overallTotal > 0)
    .sort((a, b) => b.overallPercentage - a.overallPercentage || b.overallObtained - a.overallObtained);

  let currentRank = 0;
  let lastPct: number | null = null;
  for (let i = 0; i < ranked.length; i += 1) {
    if (lastPct === null || ranked[i].overallPercentage < lastPct) {
      currentRank = i + 1;
      lastPct = ranked[i].overallPercentage;
    }
    ranked[i].rank = currentRank;
  }

  return summaries.sort((a, b) => {
    if (a.rank !== null && b.rank !== null) return a.rank - b.rank;
    if (a.rank !== null) return -1;
    if (b.rank !== null) return 1;
    return a.rollNumber.localeCompare(b.rollNumber);
  });
}

export interface AttendanceSummary {
  present: number;
  absent: number;
  late: number;
  leave: number;
  total: number;
  ratePercentage: number;
}

export function computeAttendanceSummary(
  records: Array<{ status: AttendanceStatus }>
): AttendanceSummary {
  let present = 0;
  let absent = 0;
  let late = 0;
  let leave = 0;

  for (const rec of records) {
    if (rec.status === 'present') present += 1;
    else if (rec.status === 'absent') absent += 1;
    else if (rec.status === 'late') late += 1;
    else if (rec.status === 'leave') leave += 1;
  }

  const total = present + absent + late + leave;
  // Late counts as attended for presence rate
  const ratePercentage = total > 0 ? Math.round(((present + late) / total) * 1000) / 10 : 0;

  return { present, absent, late, leave, total, ratePercentage };
}

export function getTeacherAttendanceStats(
  teachers: Teacher[],
  records: TeacherAttendanceRecord[],
  monthPrefix?: string
): Array<{ teacher: Teacher; summary: AttendanceSummary }> {
  return teachers.map((teacher) => {
    const filtered = records.filter(
      (r) =>
        r.teacherId === teacher.id &&
        (!monthPrefix || r.date.startsWith(monthPrefix))
    );
    return { teacher, summary: computeAttendanceSummary(filtered) };
  });
}

export function getStudentAttendanceStats(
  students: Student[],
  records: StudentAttendanceRecord[],
  monthPrefix?: string
): Array<{ student: Student; summary: AttendanceSummary }> {
  return students.map((student) => {
    const filtered = records.filter(
      (r) =>
        r.studentId === student.id &&
        (!monthPrefix || r.date.startsWith(monthPrefix))
    );
    return { student, summary: computeAttendanceSummary(filtered) };
  });
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildCsv(headers: string[], rows: Array<Array<string | number | null | undefined>>): string {
  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((row) => row.map(escapeCsvCell).join(',')),
  ];
  return lines.join('\n');
}

export function downloadCsvFile(filename: string, csvContent: string): void {
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.style.display = 'none';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function getTodayIso(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function formatDisplayDate(isoDate: string): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate;
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString('en-US', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function getAttendanceLabel(status: AttendanceStatus): string {
  if (status === 'present') return 'Present';
  if (status === 'absent') return 'Absent';
  if (status === 'late') return 'Late';
  return 'Leave';
}
