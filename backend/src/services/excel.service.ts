import ExcelJS from "exceljs";

export interface DailyReportRow {
  rollNumber: string;
  name: string;
  email: string;
  status: string;
  time: string;
  method: string;
}

export interface DailyReportInput {
  branchName: string;
  subjectCode: string;
  subjectName: string;
  className: string;
  sessionDate: string;
  rows: DailyReportRow[];
}

export interface MonthlyMatrixSession {
  id: string;
  dateLabel: string;
}

export interface MonthlyMatrixStudent {
  id: string;
  rollNumber: string;
  name: string;
  email: string;
}

export interface MonthlyMatrixInput {
  branchName: string;
  subjectCode: string;
  subjectName: string;
  className: string;
  month: string; // YYYY-MM
  sessions: MonthlyMatrixSession[];
  students: MonthlyMatrixStudent[];
  /** Map keyed by `${sessionId}:${studentId}` -> 'PRESENT' | 'LATE' | 'ABSENT' | 'EXCUSED' */
  statusBySessionStudent: Map<string, string>;
}

function columnNumberToLetter(col: number): string {
  let n = col;
  let letters = "";
  while (n > 0) {
    const rem = (n - 1) % 26;
    letters = String.fromCharCode(65 + rem) + letters;
    n = Math.floor((n - 1) / 26);
  }
  return letters;
}

function statusToCode(status: string | undefined): string {
  if (status === "PRESENT") return "P";
  if (status === "LATE") return "L";
  if (status === "EXCUSED") return "E";
  return "A";
}

/**
 * Builds a styled .xlsx daily attendance report for a single session:
 * Roll No, Name, Email, Status, Time, Method.
 */
export async function buildDailySessionReportBuffer(
  input: DailyReportInput,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "AttendPulse QR Attendance";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Daily Attendance", {
    views: [{ state: "frozen", ySplit: 3 }],
  });

  sheet.mergeCells("A1:F1");
  const titleCell = sheet.getCell("A1");
  titleCell.value = `${input.branchName} — ${input.subjectCode} ${input.subjectName} (${input.className})`;
  titleCell.font = { bold: true, size: 13, color: { argb: "FF1E293B" } };

  sheet.mergeCells("A2:F2");
  const metaCell = sheet.getCell("A2");
  metaCell.value = `Session Date: ${input.sessionDate} | Total Records: ${input.rows.length}`;
  metaCell.font = { size: 10, color: { argb: "FF64748B" } };

  const headers = ["Roll No", "Name", "Email", "Status", "Time", "Method"];
  const headerRow = sheet.getRow(3);
  headerRow.values = headers;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4F46E5" },
    };
    cell.alignment = { vertical: "middle", horizontal: "left" };
    cell.border = {
      bottom: { style: "thin", color: { argb: "FFE2E8F0" } },
    };
  });

  const widths = [16, 24, 28, 14, 24, 14];
  widths.forEach((w, idx) => {
    sheet.getColumn(idx + 1).width = w;
  });

  input.rows.forEach((rowData, idx) => {
    const row = sheet.getRow(4 + idx);
    row.values = [
      rowData.rollNumber,
      rowData.name,
      rowData.email,
      rowData.status,
      rowData.time,
      rowData.method,
    ];

    const statusCell = row.getCell(4);
    if (rowData.status === "PRESENT") {
      statusCell.font = { bold: true, color: { argb: "FF047857" } };
      statusCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFECFDF5" },
      };
    } else if (rowData.status === "LATE") {
      statusCell.font = { bold: true, color: { argb: "FFB45309" } };
      statusCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFFBEB" },
      };
    } else if (rowData.status === "ABSENT") {
      statusCell.font = { bold: true, color: { argb: "FFBE123C" } };
      statusCell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: "FFFFF1F2" },
      };
    }
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Builds a monthly attendance matrix .xlsx report:
 * - Students as rows, session dates as columns
 * - Excel formulas for Total, Attended, and Attendance %
 * - Red highlighting for <75% attendance
 */
export async function buildMonthlyMatrixReportBuffer(
  input: MonthlyMatrixInput,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "AttendPulse QR Attendance";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Monthly Matrix", {
    views: [{ state: "frozen", xSplit: 3, ySplit: 3 }],
  });

  const sessionCount = input.sessions.length;
  const firstDateCol = 4;
  const lastDateCol = firstDateCol + Math.max(sessionCount - 1, 0);
  const totalCol = firstDateCol + sessionCount;
  const attendedCol = totalCol + 1;
  const pctCol = totalCol + 2;
  const lastColLetter = columnNumberToLetter(pctCol);

  sheet.mergeCells(`A1:${lastColLetter}1`);
  sheet.getCell("A1").value =
    `${input.branchName} — ${input.subjectCode} ${input.subjectName} (${input.className})`;
  sheet.getCell("A1").font = {
    bold: true,
    size: 13,
    color: { argb: "FF1E293B" },
  };

  sheet.mergeCells(`A2:${lastColLetter}2`);
  sheet.getCell("A2").value =
    `Month: ${input.month} | Legend: P=Present, L=Late, E=Excused, A=Absent`;
  sheet.getCell("A2").font = { size: 10, color: { argb: "FF64748B" } };

  const headerValues = [
    "Roll No",
    "Name",
    "Email",
    ...input.sessions.map((s) => s.dateLabel),
    "Total",
    "Attended",
    "Attendance %",
  ];

  const headerRow = sheet.getRow(3);
  headerRow.values = headerValues;
  headerRow.height = 24;
  headerRow.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = {
      type: "pattern",
      pattern: "solid",
      fgColor: { argb: "FF4F46E5" },
    };
    cell.alignment = { vertical: "middle", horizontal: "center" };
  });

  sheet.getColumn(1).width = 14;
  sheet.getColumn(2).width = 24;
  sheet.getColumn(3).width = 28;
  for (let i = 0; i < sessionCount; i++) {
    sheet.getColumn(firstDateCol + i).width = 13;
  }
  sheet.getColumn(totalCol).width = 10;
  sheet.getColumn(attendedCol).width = 12;
  sheet.getColumn(pctCol).width = 15;

  const firstDateColLetter = columnNumberToLetter(firstDateCol);
  const lastDateColLetter = columnNumberToLetter(lastDateCol);
  const totalColLetter = columnNumberToLetter(totalCol);
  const attendedColLetter = columnNumberToLetter(attendedCol);
  const pctColLetter = columnNumberToLetter(pctCol);

  input.students.forEach((student, idx) => {
    const rowNumber = 4 + idx;
    const row = sheet.getRow(rowNumber);

    row.getCell(1).value = student.rollNumber;
    row.getCell(2).value = student.name;
    row.getCell(3).value = student.email;

    let attendedStatic = 0;
    input.sessions.forEach((ses, sIdx) => {
      const code = statusToCode(
        input.statusBySessionStudent.get(`${ses.id}:${student.id}`),
      );
      if (code === "P" || code === "L") {
        attendedStatic += 1;
      }
      const cell = row.getCell(firstDateCol + sIdx);
      cell.value = code;
      cell.alignment = { horizontal: "center" };
    });

    const totalCell = row.getCell(totalCol);
    const attendedCell = row.getCell(attendedCol);
    const pctCell = row.getCell(pctCol);

    if (sessionCount > 0) {
      const range = `${firstDateColLetter}${rowNumber}:${lastDateColLetter}${rowNumber}`;
      totalCell.value = {
        formula: `COUNTA(${range})`,
        result: sessionCount,
      };
      attendedCell.value = {
        formula: `COUNTIF(${range},"P")+COUNTIF(${range},"L")`,
        result: attendedStatic,
      };
      const staticRatio = attendedStatic / sessionCount;
      pctCell.value = {
        formula: `IF(${totalColLetter}${rowNumber}=0,1,${attendedColLetter}${rowNumber}/${totalColLetter}${rowNumber})`,
        result: staticRatio,
      };
      pctCell.numFmt = "0.0%";

      if (staticRatio < 0.75) {
        row.eachCell((cell) => {
          cell.fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FFFFE4E6" },
          };
        });
        pctCell.font = { bold: true, color: { argb: "FFBE123C" } };
      } else {
        pctCell.font = { bold: true, color: { argb: "FF047857" } };
      }
    } else {
      totalCell.value = 0;
      attendedCell.value = 0;
      pctCell.value = 1;
      pctCell.numFmt = "0.0%";
    }

    totalCell.alignment = { horizontal: "center" };
    attendedCell.alignment = { horizontal: "center" };
    pctCell.alignment = { horizontal: "center" };
  });

  if (input.students.length > 0) {
    const startRow = 4;
    const endRow = 3 + input.students.length;
    sheet.addConditionalFormatting({
      ref: `${pctColLetter}${startRow}:${pctColLetter}${endRow}`,
      rules: [
        {
          type: "cellIs",
          operator: "lessThan",
          priority: 1,
          formulae: [0.75],
          style: {
            fill: {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFFFE4E6" },
              bgColor: { argb: "FFFFE4E6" },
            },
            font: {
              bold: true,
              color: { argb: "FFBE123C" },
            },
          },
        },
      ],
    });
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export interface AttendanceExportRow {
  date: string;
  subjectCode: string;
  subjectName: string;
  className: string;
  teacherName: string;
  rollNumber: string;
  studentName: string;
  status: string;
  markedBy: string;
  markedAt: string;
}

export async function buildAttendanceWorkbookBuffer(
  branchName: string,
  rows: AttendanceExportRow[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "AttendPulse QR Attendance";
  workbook.created = new Date();

  const sheet = workbook.addWorksheet("Attendance Report", {
    views: [{ state: "frozen", ySplit: 1 }],
  });

  sheet.columns = [
    { header: "Date", key: "date", width: 14 },
    { header: "Subject Code", key: "subjectCode", width: 14 },
    { header: "Subject Name", key: "subjectName", width: 28 },
    { header: "Class", key: "className", width: 12 },
    { header: "Teacher", key: "teacherName", width: 22 },
    { header: "Roll Number", key: "rollNumber", width: 14 },
    { header: "Student Name", key: "studentName", width: 24 },
    { header: "Status", key: "status", width: 12 },
    { header: "Method", key: "markedBy", width: 18 },
    { header: "Marked At", key: "markedAt", width: 24 },
  ];

  const headerRow = sheet.getRow(1);
  headerRow.font = { bold: true, color: { argb: "FFFFFFFF" } };
  headerRow.fill = {
    type: "pattern",
    pattern: "solid",
    fgColor: { argb: "FF4F46E5" },
  };

  for (const row of rows) {
    sheet.addRow(row);
  }

  const summarySheet = workbook.addWorksheet("Summary");
  summarySheet.addRow(["Branch", branchName]);
  summarySheet.addRow(["Total Records", rows.length]);
  summarySheet.addRow([
    "Present",
    rows.filter((r) => r.status === "PRESENT").length,
  ]);
  summarySheet.addRow(["Late", rows.filter((r) => r.status === "LATE").length]);
  summarySheet.addRow([
    "Absent",
    rows.filter((r) => r.status === "ABSENT").length,
  ]);
  summarySheet.addRow(["Generated At", new Date().toISOString()]);

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
