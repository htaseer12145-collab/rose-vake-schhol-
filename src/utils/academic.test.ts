import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildCsv,
  calculatePercentage,
  computeAttendanceSummary,
  computeStudentAnnualSummaries,
  escapeCsvCell,
  getGradeFromPercentage,
} from './academic';
import {
  validateSchoolProfileInput,
  validateScoreInput,
  validateStudentInput,
  validateTeacherInput,
} from './validation';
import type { AnnualExam, DailyTest, Student } from '../types';

test('calculatePercentage handles normal and zero totals cleanly', () => {
  assert.equal(calculatePercentage(45, 50), 90);
  assert.equal(calculatePercentage(17, 25), 68);
  assert.equal(calculatePercentage(10, 0), 0);
  assert.equal(calculatePercentage(0, 100), 0);
});

test('getGradeFromPercentage maps boundaries accurately', () => {
  assert.equal(getGradeFromPercentage(92).grade, 'A+');
  assert.equal(getGradeFromPercentage(90).passed, true);
  assert.equal(getGradeFromPercentage(80).grade, 'A');
  assert.equal(getGradeFromPercentage(72).grade, 'B');
  assert.equal(getGradeFromPercentage(60).grade, 'C');
  assert.equal(getGradeFromPercentage(55).grade, 'D');
  assert.equal(getGradeFromPercentage(41).grade, 'E');
  assert.equal(getGradeFromPercentage(39.9).grade, 'F');
  assert.equal(getGradeFromPercentage(39.9).passed, false);
});

test('computeStudentAnnualSummaries combines daily tests and annual exams with tie ranks', () => {
  const students: Student[] = [
    {
      id: 's1',
      name: 'Ayesha',
      fatherName: 'Tariq',
      rollNumber: '101',
      className: 'Grade 10',
      section: 'A',
      gender: 'Female',
      phone: '',
      admissionDate: '2026-04-01',
      status: 'active',
      ownerId: 'u1',
    },
    {
      id: 's2',
      name: 'Bilal',
      fatherName: 'Rashid',
      rollNumber: '102',
      className: 'Grade 10',
      section: 'A',
      gender: 'Male',
      phone: '',
      admissionDate: '2026-04-01',
      status: 'active',
      ownerId: 'u1',
    },
    {
      id: 's3',
      name: 'Zara',
      fatherName: 'Kamran',
      rollNumber: '103',
      className: 'Grade 10',
      section: 'A',
      gender: 'Female',
      phone: '',
      admissionDate: '2026-04-01',
      status: 'active',
      ownerId: 'u1',
    },
  ];

  const dailyTests: DailyTest[] = [
    {
      id: 't1',
      studentId: 's1',
      studentName: 'Ayesha',
      fatherName: 'Tariq',
      className: 'Grade 10',
      subject: 'Math',
      date: '2026-10-01',
      topic: 'Algebra',
      obtainedMarks: 18,
      totalMarks: 20,
      ownerId: 'u1',
    },
    {
      id: 't2',
      studentId: 's2',
      studentName: 'Bilal',
      fatherName: 'Rashid',
      className: 'Grade 10',
      subject: 'Math',
      date: '2026-10-01',
      topic: 'Algebra',
      obtainedMarks: 18,
      totalMarks: 20,
      ownerId: 'u1',
    },
  ];

  const exams: AnnualExam[] = [
    {
      id: 'e1',
      studentId: 's1',
      studentName: 'Ayesha',
      className: 'Grade 10',
      academicYear: '2026-2027',
      subject: 'Math',
      term: 'Final',
      obtainedMarks: 72,
      totalMarks: 80,
      ownerId: 'u1',
    },
    {
      id: 'e2',
      studentId: 's2',
      studentName: 'Bilal',
      className: 'Grade 10',
      academicYear: '2026-2027',
      subject: 'Math',
      term: 'Final',
      obtainedMarks: 72,
      totalMarks: 80,
      ownerId: 'u1',
    },
  ];

  const result = computeStudentAnnualSummaries(students, dailyTests, exams, '2026-2027');
  const s1 = result.find((r) => r.studentId === 's1')!;
  const s2 = result.find((r) => r.studentId === 's2')!;
  const s3 = result.find((r) => r.studentId === 's3')!;

  assert.equal(s1.overallObtained, 90);
  assert.equal(s1.overallTotal, 100);
  assert.equal(s1.overallPercentage, 90);
  assert.equal(s1.grade, 'A+');
  assert.equal(s1.rank, 1);
  assert.equal(s2.rank, 1);
  assert.equal(s3.rank, null);
  assert.equal(s3.grade, '—');
});

test('computeAttendanceSummary computes rate counting present and late', () => {
  const summary = computeAttendanceSummary([
    { status: 'present' },
    { status: 'present' },
    { status: 'late' },
    { status: 'absent' },
    { status: 'leave' },
  ]);
  assert.equal(summary.total, 5);
  assert.equal(summary.present, 2);
  assert.equal(summary.late, 1);
  assert.equal(summary.absent, 1);
  assert.equal(summary.leave, 1);
  assert.equal(summary.ratePercentage, 60);
});

test('CSV export properly escapes quotes and commas', () => {
  assert.equal(escapeCsvCell('Ahmed, Ali'), '"Ahmed, Ali"');
  assert.equal(escapeCsvCell('Say "Hi"'), '"Say ""Hi"""');
  const csv = buildCsv(['Name', 'Score'], [['Amina, K.', 95]]);
  assert.equal(csv, 'Name,Score\n"Amina, K.",95');
});

test('Validation helpers reject invalid student, score, teacher, and profile payloads', () => {
  assert.ok(
    validateStudentInput({
      name: 'A',
      fatherName: 'Tariq Mahmood',
      rollNumber: '101',
      className: 'Grade 10',
      section: 'A',
      phone: '',
      admissionDate: '2026-04-01',
    })
  );
  assert.equal(
    validateStudentInput({
      name: 'Ayesha Tariq',
      fatherName: 'Tariq Mahmood',
      rollNumber: 'GR10-001',
      className: 'Grade 10',
      section: 'A',
      phone: '0300-1234567',
      admissionDate: '2026-04-01',
    }),
    null
  );
  assert.ok(
    validateScoreInput({
      studentId: 's1',
      subject: 'Physics',
      obtainedMarks: 55,
      totalMarks: 50,
      date: '2026-12-20',
    })
  );
  assert.equal(
    validateScoreInput({
      studentId: 's1',
      subject: 'Physics',
      obtainedMarks: 44,
      totalMarks: 50,
      date: '2026-12-20',
    }),
    null
  );
  assert.ok(
    validateTeacherInput({
      name: 'Dr. Imran',
      employeeId: 'bad id!',
      subject: 'Biology',
      email: 'imran@school.edu',
      phone: '',
      joiningDate: '2024-08-01',
    })
  );
  assert.equal(
    validateSchoolProfileInput({
      schoolName: 'Oakridge Secondary School',
      academicYear: '2026-2027',
      principalName: 'Dr. Farooq Siddiqui',
      sessionStart: '2026-04-01',
      sessionEnd: '2027-03-31',
    }),
    null
  );
});
