import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { db, handleFirestoreError, OperationType } from './firebase';
import type {
  AnnualExam,
  DailyTest,
  SchoolProfile,
  SchoolSnapshot,
  Student,
  StudentAttendanceRecord,
  Teacher,
  TeacherAttendanceRecord,
} from '../types';
import { createSeedData } from '../utils/seedData';

const PREVIEW_STORAGE_KEY = 'oakridge_portal_preview_v1';

export function loadLocalPreview(): SchoolSnapshot {
  try {
    const raw = localStorage.getItem(PREVIEW_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<SchoolSnapshot>;
      if (parsed && parsed.profile && Array.isArray(parsed.students)) {
        return {
          profile: parsed.profile,
          students: parsed.students,
          dailyTests: Array.isArray(parsed.dailyTests) ? parsed.dailyTests : [],
          annualExams: Array.isArray(parsed.annualExams) ? parsed.annualExams : [],
          teachers: Array.isArray(parsed.teachers) ? parsed.teachers : [],
          teacherAttendance: Array.isArray(parsed.teacherAttendance) ? parsed.teacherAttendance : [],
          studentAttendance: Array.isArray(parsed.studentAttendance) ? parsed.studentAttendance : [],
        };
      }
    }
  } catch {
    // Ignore malformed localStorage cache
  }
  const seed = createSeedData('local-preview');
  saveLocalPreview(seed);
  return seed;
}

export function saveLocalPreview(snapshot: SchoolSnapshot): void {
  try {
    localStorage.setItem(PREVIEW_STORAGE_KEY, JSON.stringify(snapshot));
  } catch {
    // Ignore storage quota errors
  }
}

export function resetLocalPreview(): SchoolSnapshot {
  const seed = createSeedData('local-preview');
  saveLocalPreview(seed);
  return seed;
}

export async function fetchSchoolWorkspace(uid: string): Promise<SchoolSnapshot> {
  const schoolRef = doc(db, 'schools', uid);
  const pathRoot = `schools/${uid}`;

  let profile: SchoolProfile | null = null;
  try {
    const snap = await getDoc(schoolRef);
    if (snap.exists()) {
      profile = snap.data() as SchoolProfile;
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, pathRoot);
  }

  if (!profile) {
    const seed = createSeedData(uid);
    profile = seed.profile;
    try {
      await setDoc(schoolRef, {
        schoolName: profile.schoolName,
        motto: profile.motto,
        academicYear: profile.academicYear,
        principalName: profile.principalName,
        principalQualification: profile.principalQualification,
        principalEmail: profile.principalEmail,
        principalPhone: profile.principalPhone,
        principalMessage: profile.principalMessage,
        campusAddress: profile.campusAddress,
        sessionStart: profile.sessionStart,
        sessionEnd: profile.sessionEnd,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, pathRoot);
    }
  }

  const readSub = async <T extends { id: string }>(subName: string, cap: number): Promise<T[]> => {
    const subPath = `schools/${uid}/${subName}`;
    try {
      const q = query(collection(db, subPath), where('ownerId', '==', uid), limit(cap));
      const snap = await getDocs(q);
      return snap.docs.map((d) => ({ ...(d.data() as Omit<T, 'id'>), id: d.id } as T));
    } catch (err) {
      handleFirestoreError(err, OperationType.LIST, subPath);
    }
  };

  const [students, dailyTests, annualExams, teachers, teacherAttendance, studentAttendance] =
    await Promise.all([
      readSub<Student>('students', 250),
      readSub<DailyTest>('dailyTests', 400),
      readSub<AnnualExam>('annualExams', 400),
      readSub<Teacher>('teachers', 150),
      readSub<TeacherAttendanceRecord>('teacherAttendance', 400),
      readSub<StudentAttendanceRecord>('studentAttendance', 400),
    ]);

  return {
    profile,
    students,
    dailyTests,
    annualExams,
    teachers,
    teacherAttendance,
    studentAttendance,
  };
}

export async function seedCloudWorkspace(uid: string): Promise<SchoolSnapshot> {
  const seed = createSeedData(uid);
  const pathRoot = `schools/${uid}`;

  // Batch 1: Parent records (profile, students, teachers) so exists() guards pass in Batch 2
  try {
    const batch1 = writeBatch(db);
    batch1.set(doc(db, 'schools', uid), {
      schoolName: seed.profile.schoolName,
      motto: seed.profile.motto,
      academicYear: seed.profile.academicYear,
      principalName: seed.profile.principalName,
      principalQualification: seed.profile.principalQualification,
      principalEmail: seed.profile.principalEmail,
      principalPhone: seed.profile.principalPhone,
      principalMessage: seed.profile.principalMessage,
      campusAddress: seed.profile.campusAddress,
      sessionStart: seed.profile.sessionStart,
      sessionEnd: seed.profile.sessionEnd,
      ownerId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    for (const s of seed.students) {
      batch1.set(doc(db, `schools/${uid}/students`, s.id), {
        name: s.name,
        fatherName: s.fatherName,
        rollNumber: s.rollNumber,
        className: s.className,
        section: s.section,
        gender: s.gender,
        phone: s.phone,
        admissionDate: s.admissionDate,
        status: s.status,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const t of seed.teachers) {
      batch1.set(doc(db, `schools/${uid}/teachers`, t.id), {
        name: t.name,
        employeeId: t.employeeId,
        subject: t.subject,
        assignedClass: t.assignedClass,
        qualification: t.qualification,
        phone: t.phone,
        email: t.email,
        joiningDate: t.joiningDate,
        status: t.status,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch1.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, pathRoot);
  }

  // Batch 2: Dependent records (dailyTests, annualExams, attendance)
  try {
    const batch2 = writeBatch(db);
    for (const dt of seed.dailyTests) {
      batch2.set(doc(db, `schools/${uid}/dailyTests`, dt.id), {
        studentId: dt.studentId,
        studentName: dt.studentName,
        fatherName: dt.fatherName,
        className: dt.className,
        subject: dt.subject,
        date: dt.date,
        topic: dt.topic,
        obtainedMarks: dt.obtainedMarks,
        totalMarks: dt.totalMarks,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ae of seed.annualExams) {
      batch2.set(doc(db, `schools/${uid}/annualExams`, ae.id), {
        studentId: ae.studentId,
        studentName: ae.studentName,
        className: ae.className,
        academicYear: ae.academicYear,
        subject: ae.subject,
        term: ae.term,
        obtainedMarks: ae.obtainedMarks,
        totalMarks: ae.totalMarks,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const ta of seed.teacherAttendance) {
      batch2.set(doc(db, `schools/${uid}/teacherAttendance`, ta.id), {
        teacherId: ta.teacherId,
        teacherName: ta.teacherName,
        date: ta.date,
        status: ta.status,
        note: ta.note,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    for (const sa of seed.studentAttendance) {
      batch2.set(doc(db, `schools/${uid}/studentAttendance`, sa.id), {
        studentId: sa.studentId,
        studentName: sa.studentName,
        className: sa.className,
        date: sa.date,
        status: sa.status,
        note: sa.note,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    await batch2.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${pathRoot}/records`);
  }

  return seed;
}

export async function saveProfileCloud(uid: string, profile: SchoolProfile): Promise<void> {
  const path = `schools/${uid}`;
  try {
    await updateDoc(doc(db, 'schools', uid), {
      schoolName: profile.schoolName.trim(),
      motto: profile.motto.trim(),
      academicYear: profile.academicYear.trim(),
      principalName: profile.principalName.trim(),
      principalQualification: profile.principalQualification.trim(),
      principalEmail: profile.principalEmail.trim(),
      principalPhone: profile.principalPhone.trim(),
      principalMessage: profile.principalMessage.trim(),
      campusAddress: profile.campusAddress.trim(),
      sessionStart: profile.sessionStart,
      sessionEnd: profile.sessionEnd,
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function upsertStudentCloud(uid: string, student: Student, isNew: boolean): Promise<void> {
  const path = `schools/${uid}/students/${student.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `schools/${uid}/students`, student.id), {
        name: student.name.trim(),
        fatherName: student.fatherName.trim(),
        rollNumber: student.rollNumber.trim(),
        className: student.className.trim(),
        section: student.section.trim(),
        gender: student.gender,
        phone: student.phone.trim(),
        admissionDate: student.admissionDate,
        status: student.status,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `schools/${uid}/students`, student.id), {
        name: student.name.trim(),
        fatherName: student.fatherName.trim(),
        rollNumber: student.rollNumber.trim(),
        className: student.className.trim(),
        section: student.section.trim(),
        gender: student.gender,
        phone: student.phone.trim(),
        admissionDate: student.admissionDate,
        status: student.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteStudentCloud(uid: string, studentId: string): Promise<void> {
  const path = `schools/${uid}/students/${studentId}`;
  try {
    await deleteDoc(doc(db, `schools/${uid}/students`, studentId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertDailyTestCloud(uid: string, record: DailyTest, isNew: boolean): Promise<void> {
  const path = `schools/${uid}/dailyTests/${record.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `schools/${uid}/dailyTests`, record.id), {
        studentId: record.studentId,
        studentName: record.studentName,
        fatherName: record.fatherName,
        className: record.className,
        subject: record.subject.trim(),
        date: record.date,
        topic: record.topic.trim(),
        obtainedMarks: Number(record.obtainedMarks),
        totalMarks: Number(record.totalMarks),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `schools/${uid}/dailyTests`, record.id), {
        studentName: record.studentName,
        fatherName: record.fatherName,
        className: record.className,
        subject: record.subject.trim(),
        date: record.date,
        topic: record.topic.trim(),
        obtainedMarks: Number(record.obtainedMarks),
        totalMarks: Number(record.totalMarks),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteDailyTestCloud(uid: string, testId: string): Promise<void> {
  const path = `schools/${uid}/dailyTests/${testId}`;
  try {
    await deleteDoc(doc(db, `schools/${uid}/dailyTests`, testId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertAnnualExamCloud(uid: string, record: AnnualExam, isNew: boolean): Promise<void> {
  const path = `schools/${uid}/annualExams/${record.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `schools/${uid}/annualExams`, record.id), {
        studentId: record.studentId,
        studentName: record.studentName,
        className: record.className,
        academicYear: record.academicYear.trim(),
        subject: record.subject.trim(),
        term: record.term,
        obtainedMarks: Number(record.obtainedMarks),
        totalMarks: Number(record.totalMarks),
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `schools/${uid}/annualExams`, record.id), {
        studentName: record.studentName,
        className: record.className,
        academicYear: record.academicYear.trim(),
        subject: record.subject.trim(),
        term: record.term,
        obtainedMarks: Number(record.obtainedMarks),
        totalMarks: Number(record.totalMarks),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteAnnualExamCloud(uid: string, examId: string): Promise<void> {
  const path = `schools/${uid}/annualExams/${examId}`;
  try {
    await deleteDoc(doc(db, `schools/${uid}/annualExams`, examId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function upsertTeacherCloud(uid: string, teacher: Teacher, isNew: boolean): Promise<void> {
  const path = `schools/${uid}/teachers/${teacher.id}`;
  try {
    if (isNew) {
      await setDoc(doc(db, `schools/${uid}/teachers`, teacher.id), {
        name: teacher.name.trim(),
        employeeId: teacher.employeeId.trim(),
        subject: teacher.subject.trim(),
        assignedClass: teacher.assignedClass.trim(),
        qualification: teacher.qualification.trim(),
        phone: teacher.phone.trim(),
        email: teacher.email.trim(),
        joiningDate: teacher.joiningDate,
        status: teacher.status,
        ownerId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, `schools/${uid}/teachers`, teacher.id), {
        name: teacher.name.trim(),
        employeeId: teacher.employeeId.trim(),
        subject: teacher.subject.trim(),
        assignedClass: teacher.assignedClass.trim(),
        qualification: teacher.qualification.trim(),
        phone: teacher.phone.trim(),
        email: teacher.email.trim(),
        joiningDate: teacher.joiningDate,
        status: teacher.status,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function deleteTeacherCloud(uid: string, teacherId: string): Promise<void> {
  const path = `schools/${uid}/teachers/${teacherId}`;
  try {
    await deleteDoc(doc(db, `schools/${uid}/teachers`, teacherId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveTeacherAttendanceBatchCloud(
  uid: string,
  records: TeacherAttendanceRecord[],
  existingIds: Set<string>
): Promise<void> {
  const path = `schools/${uid}/teacherAttendance`;
  try {
    const batch = writeBatch(db);
    for (const rec of records) {
      const ref = doc(db, path, rec.id);
      if (existingIds.has(rec.id)) {
        batch.update(ref, {
          teacherName: rec.teacherName,
          status: rec.status,
          note: rec.note.trim(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          teacherId: rec.teacherId,
          teacherName: rec.teacherName,
          date: rec.date,
          status: rec.status,
          note: rec.note.trim(),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveStudentAttendanceBatchCloud(
  uid: string,
  records: StudentAttendanceRecord[],
  existingIds: Set<string>
): Promise<void> {
  const path = `schools/${uid}/studentAttendance`;
  try {
    const batch = writeBatch(db);
    for (const rec of records) {
      const ref = doc(db, path, rec.id);
      if (existingIds.has(rec.id)) {
        batch.update(ref, {
          studentName: rec.studentName,
          className: rec.className,
          status: rec.status,
          note: rec.note.trim(),
          updatedAt: serverTimestamp(),
        });
      } else {
        batch.set(ref, {
          studentId: rec.studentId,
          studentName: rec.studentName,
          className: rec.className,
          date: rec.date,
          status: rec.status,
          note: rec.note.trim(),
          ownerId: uid,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}
