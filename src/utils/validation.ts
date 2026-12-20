// Validation constants synchronized verbatim with firebase-blueprint.json
export const ID_PATTERN = /^[a-zA-Z0-9_-]+$/;
export const DATE_PATTERN = /^[0-9-]+$/;

export const LIMITS = {
  schoolName: { min: 2, max: 120 },
  motto: { max: 200 },
  academicYear: { min: 4, max: 32 },
  principalName: { min: 2, max: 100 },
  principalQualification: { max: 120 },
  principalEmail: { max: 120 },
  principalPhone: { max: 40 },
  principalMessage: { max: 1200 },
  campusAddress: { max: 240 },
  personName: { min: 2, max: 100 },
  rollNumber: { min: 1, max: 32 },
  employeeId: { min: 1, max: 32 },
  className: { min: 1, max: 40 },
  section: { min: 1, max: 16 },
  subject: { min: 1, max: 60 },
  topic: { max: 140 },
  note: { max: 240 },
  phone: { max: 40 },
  email: { max: 120 },
  qualification: { max: 120 },
  assignedClass: { max: 60 },
  maxMarks: 1000,
} as const;

export function sanitizeId(raw: string): string {
  const cleaned = raw.trim().replace(/[^a-zA-Z0-9_-]+/g, '-').replace(/^-+|-+$/g, '');
  return (cleaned || 'item').slice(0, 64);
}

export function generateDocId(prefix: string): string {
  const stamp = Date.now().toString(36);
  const rand = Math.random().toString(36).slice(2, 8);
  return `${sanitizeId(prefix)}-${stamp}-${rand}`;
}

export function validateStudentInput(input: {
  name: string;
  fatherName: string;
  rollNumber: string;
  className: string;
  section: string;
  phone: string;
  admissionDate: string;
}): string | null {
  const name = input.name.trim();
  const fatherName = input.fatherName.trim();
  const rollNumber = input.rollNumber.trim();
  const className = input.className.trim();
  const section = input.section.trim();
  if (name.length < LIMITS.personName.min || name.length > LIMITS.personName.max) {
    return 'Student name must be between 2 and 100 characters.';
  }
  if (fatherName.length < LIMITS.personName.min || fatherName.length > LIMITS.personName.max) {
    return 'Father name must be between 2 and 100 characters.';
  }
  if (
    rollNumber.length < LIMITS.rollNumber.min ||
    rollNumber.length > LIMITS.rollNumber.max ||
    !ID_PATTERN.test(rollNumber)
  ) {
    return 'Roll number may only contain letters, numbers, hyphens, or underscores (1-32 chars).';
  }
  if (className.length < LIMITS.className.min || className.length > LIMITS.className.max) {
    return 'Class name is required.';
  }
  if (section.length < LIMITS.section.min || section.length > LIMITS.section.max) {
    return 'Section is required.';
  }
  if (input.phone.trim().length > LIMITS.phone.max) {
    return 'Phone number is too long (max 40 characters).';
  }
  if (input.admissionDate && !DATE_PATTERN.test(input.admissionDate)) {
    return 'Admission date must be a valid YYYY-MM-DD date.';
  }
  return null;
}

export function validateScoreInput(input: {
  studentId: string;
  subject: string;
  obtainedMarks: number;
  totalMarks: number;
  date?: string;
}): string | null {
  if (!input.studentId || !ID_PATTERN.test(input.studentId)) {
    return 'Please select a valid student.';
  }
  if (input.subject.trim().length < 1 || input.subject.trim().length > LIMITS.subject.max) {
    return 'Subject name is required (max 60 characters).';
  }
  if (!Number.isFinite(input.totalMarks) || input.totalMarks <= 0 || input.totalMarks > LIMITS.maxMarks) {
    return `Total marks must be between 1 and ${LIMITS.maxMarks}.`;
  }
  if (!Number.isFinite(input.obtainedMarks) || input.obtainedMarks < 0) {
    return 'Obtained marks cannot be negative.';
  }
  if (input.obtainedMarks > input.totalMarks) {
    return 'Obtained marks cannot exceed total marks.';
  }
  if (input.date !== undefined && !DATE_PATTERN.test(input.date)) {
    return 'Please enter a valid date (YYYY-MM-DD).';
  }
  return null;
}

export function validateTeacherInput(input: {
  name: string;
  employeeId: string;
  subject: string;
  email: string;
  phone: string;
  joiningDate: string;
}): string | null {
  const name = input.name.trim();
  const employeeId = input.employeeId.trim();
  const subject = input.subject.trim();
  if (name.length < LIMITS.personName.min || name.length > LIMITS.personName.max) {
    return 'Teacher name must be between 2 and 100 characters.';
  }
  if (
    employeeId.length < LIMITS.employeeId.min ||
    employeeId.length > LIMITS.employeeId.max ||
    !ID_PATTERN.test(employeeId)
  ) {
    return 'Employee ID may only contain letters, numbers, hyphens, or underscores.';
  }
  if (subject.length < LIMITS.subject.min || subject.length > LIMITS.subject.max) {
    return 'Primary subject is required.';
  }
  if (input.email.trim().length > LIMITS.email.max) {
    return 'Email is too long (max 120 characters).';
  }
  if (input.phone.trim().length > LIMITS.phone.max) {
    return 'Phone is too long (max 40 characters).';
  }
  if (input.joiningDate && !DATE_PATTERN.test(input.joiningDate)) {
    return 'Joining date must be a valid YYYY-MM-DD date.';
  }
  return null;
}

export function validateSchoolProfileInput(input: {
  schoolName: string;
  academicYear: string;
  principalName: string;
  sessionStart: string;
  sessionEnd: string;
}): string | null {
  if (input.schoolName.trim().length < 2 || input.schoolName.trim().length > LIMITS.schoolName.max) {
    return 'School name must be between 2 and 120 characters.';
  }
  if (input.academicYear.trim().length < 4 || input.academicYear.trim().length > LIMITS.academicYear.max) {
    return 'Academic year is required (e.g., 2026-2027).';
  }
  if (input.principalName.trim().length < 2 || input.principalName.trim().length > LIMITS.principalName.max) {
    return 'Principal name must be between 2 and 100 characters.';
  }
  if (input.sessionStart && !DATE_PATTERN.test(input.sessionStart)) {
    return 'Session start must be a valid date.';
  }
  if (input.sessionEnd && !DATE_PATTERN.test(input.sessionEnd)) {
    return 'Session end must be a valid date.';
  }
  return null;
}
