export type AttendanceStatus = 'present' | 'absent' | 'late' | 'leave';
export type StudentStatus = 'active' | 'inactive' | 'graduated';
export type TeacherStatus = 'active' | 'on_leave' | 'inactive';
export type ExamTerm = 'Midterm' | 'Final' | 'Practical' | 'Assignment';
export type Gender = 'Male' | 'Female' | 'Other';

export interface SchoolProfile {
  schoolName: string;
  motto: string;
  academicYear: string;
  principalName: string;
  principalQualification: string;
  principalEmail: string;
  principalPhone: string;
  principalMessage: string;
  campusAddress: string;
  sessionStart: string;
  sessionEnd: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Student {
  id: string;
  name: string;
  fatherName: string;
  rollNumber: string;
  className: string;
  section: string;
  gender: Gender;
  phone: string;
  admissionDate: string;
  status: StudentStatus;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DailyTest {
  id: string;
  studentId: string;
  studentName: string;
  fatherName: string;
  className: string;
  subject: string;
  date: string;
  topic: string;
  obtainedMarks: number;
  totalMarks: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AnnualExam {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  academicYear: string;
  subject: string;
  term: ExamTerm;
  obtainedMarks: number;
  totalMarks: number;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Teacher {
  id: string;
  name: string;
  employeeId: string;
  subject: string;
  assignedClass: string;
  qualification: string;
  phone: string;
  email: string;
  joiningDate: string;
  status: TeacherStatus;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface TeacherAttendanceRecord {
  id: string;
  teacherId: string;
  teacherName: string;
  date: string;
  status: AttendanceStatus;
  note: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface StudentAttendanceRecord {
  id: string;
  studentId: string;
  studentName: string;
  className: string;
  date: string;
  status: AttendanceStatus;
  note: string;
  ownerId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface SchoolSnapshot {
  profile: SchoolProfile;
  students: Student[];
  dailyTests: DailyTest[];
  annualExams: AnnualExam[];
  teachers: Teacher[];
  teacherAttendance: TeacherAttendanceRecord[];
  studentAttendance: StudentAttendanceRecord[];
}

export type PortalTab =
  | 'overview'
  | 'students'
  | 'daily-tests'
  | 'annual-results'
  | 'teachers'
  | 'teacher-attendance'
  | 'student-attendance'
  | 'principal';
