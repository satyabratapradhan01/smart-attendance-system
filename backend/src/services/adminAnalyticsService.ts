export interface AnalyticsStudentInput {
  id: string;
  fullName: string;
  email: string;
  rollNumber: string | null;
  className: string | null;
}

export interface AnalyticsEnrollmentInput {
  studentId: string;
  subjectId: string;
}

export interface AnalyticsSubjectInput {
  id: string;
  code: string;
  name: string;
}

export interface AnalyticsSessionInput {
  id: string;
  subjectId: string;
  status: "ACTIVE" | "CLOSED";
}

export interface AnalyticsRecordInput {
  sessionId: string;
  studentId: string;
  status: "PRESENT" | "LATE" | "ABSENT" | "EXCUSED";
}

export interface StudentBelow75Item {
  id: string;
  fullName: string;
  email: string;
  rollNumber: string | null;
  className: string | null;
  attendedCount: number;
  totalCount: number;
  attendancePercentage: number;
  belowThresholdSubjects: Array<{
    subjectId: string;
    code: string;
    name: string;
    percentage: number;
  }>;
}

export interface BranchAnalyticsOutput {
  branchAttendancePercentage: number;
  totalClasses: number;
  totalClassGroups: number;
  activeSessionsCount: number;
  totalStudents: number;
  belowThresholdCount: number;
  studentsBelow75: StudentBelow75Item[];
}

export function computeBranchAnalytics(input: {
  students: AnalyticsStudentInput[];
  enrollments: AnalyticsEnrollmentInput[];
  subjects: AnalyticsSubjectInput[];
  sessions: AnalyticsSessionInput[];
  records: AnalyticsRecordInput[];
  totalClassGroups: number;
}): BranchAnalyticsOutput {
  const closedSessions = input.sessions.filter((s) => s.status === "CLOSED");
  const activeSessionsCount = input.sessions.filter(
    (s) => s.status === "ACTIVE",
  ).length;

  const closedSessionIdsBySubject = new Map<string, string[]>();
  for (const ses of closedSessions) {
    const arr = closedSessionIdsBySubject.get(ses.subjectId) ?? [];
    arr.push(ses.id);
    closedSessionIdsBySubject.set(ses.subjectId, arr);
  }

  const subjectById = new Map(input.subjects.map((s) => [s.id, s]));
  const recordStatusMap = new Map<string, AnalyticsRecordInput["status"]>();
  for (const rec of input.records) {
    recordStatusMap.set(`${rec.sessionId}:${rec.studentId}`, rec.status);
  }

  const enrollmentsByStudent = new Map<string, string[]>();
  for (const enr of input.enrollments) {
    const arr = enrollmentsByStudent.get(enr.studentId) ?? [];
    arr.push(enr.subjectId);
    enrollmentsByStudent.set(enr.studentId, arr);
  }

  let branchTotalOpportunities = 0;
  let branchTotalAttended = 0;
  const studentsBelow75: StudentBelow75Item[] = [];

  for (const student of input.students) {
    const subjectIds = enrollmentsByStudent.get(student.id) ?? [];
    let studentTotal = 0;
    let studentAttended = 0;
    const belowThresholdSubjects: StudentBelow75Item["belowThresholdSubjects"] =
      [];

    for (const subjectId of subjectIds) {
      const sesIds = closedSessionIdsBySubject.get(subjectId) ?? [];
      if (sesIds.length === 0) continue;

      let subAttended = 0;
      for (const sid of sesIds) {
        const st = recordStatusMap.get(`${sid}:${student.id}`);
        if (st === "PRESENT" || st === "LATE") {
          subAttended += 1;
        }
      }

      studentTotal += sesIds.length;
      studentAttended += subAttended;

      const subPct = Math.round((subAttended / sesIds.length) * 100);
      if (subPct < 75) {
        const sub = subjectById.get(subjectId);
        if (sub) {
          belowThresholdSubjects.push({
            subjectId: sub.id,
            code: sub.code,
            name: sub.name,
            percentage: subPct,
          });
        }
      }
    }

    branchTotalOpportunities += studentTotal;
    branchTotalAttended += studentAttended;

    if (studentTotal > 0) {
      const pct = Math.round((studentAttended / studentTotal) * 100);
      if (pct < 75) {
        studentsBelow75.push({
          id: student.id,
          fullName: student.fullName,
          email: student.email,
          rollNumber: student.rollNumber,
          className: student.className,
          attendedCount: studentAttended,
          totalCount: studentTotal,
          attendancePercentage: pct,
          belowThresholdSubjects,
        });
      }
    }
  }

  studentsBelow75.sort(
    (a, b) => a.attendancePercentage - b.attendancePercentage,
  );

  const branchAttendancePercentage =
    branchTotalOpportunities === 0
      ? 100
      : Math.round((branchTotalAttended / branchTotalOpportunities) * 100);

  return {
    branchAttendancePercentage,
    totalClasses: closedSessions.length,
    totalClassGroups: input.totalClassGroups,
    activeSessionsCount,
    totalStudents: input.students.length,
    belowThresholdCount: studentsBelow75.length,
    studentsBelow75,
  };
}
