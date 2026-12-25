import ExcelJS from "exceljs";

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
  distanceMeters: number | null;
  markedAt: string;
}

export async function buildAttendanceWorkbookBuffer(
  branchName: string,
  rows: AttendanceExportRow[],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "QR Smart Attendance System";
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
    { header: "Distance (m)", key: "distanceMeters", width: 14 },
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
