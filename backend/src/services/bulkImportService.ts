import bcrypt from "bcryptjs";
import ExcelJS from "exceljs";
import { z } from "zod";
import { getPrisma } from "../lib/prisma.js";

export interface ParsedStudentRow {
  rowNumber: number;
  fullName: string;
  email: string;
  rollNumber?: string | undefined;
  className?: string | undefined;
  departmentCode?: string | undefined;
  password?: string | undefined;
  subjectCodes: string[];
}

export interface BulkImportRowError {
  rowNumber: number;
  email?: string;
  error: string;
}

export interface BulkImportResult {
  totalRows: number;
  importedCount: number;
  skippedCount: number;
  enrollmentsCreated: number;
  errors: BulkImportRowError[];
}

const rowSchema = z.object({
  fullName: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(255),
  rollNumber: z.string().trim().min(1).max(40).optional(),
  className: z.string().trim().min(1).max(40).optional(),
  departmentCode: z.string().trim().min(1).max(24).optional(),
  password: z.string().min(8).max(128).optional(),
});

function normalizeHeader(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

function cellToString(value: ExcelJS.CellValue): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean") {
    return String(value).trim();
  }
  if (value instanceof Date) return value.toISOString();
  if (typeof value === "object") {
    if ("text" in value && typeof value.text === "string") {
      return value.text.trim();
    }
    if ("richText" in value && Array.isArray(value.richText)) {
      return value.richText.map((part) => part.text).join("").trim();
    }
    if ("result" in value && value.result !== undefined) {
      return String(value.result).trim();
    }
  }
  return "";
}

export async function parseStudentsWorkbook(
  buffer: Buffer,
): Promise<{ rows: ParsedStudentRow[]; parseErrors: BulkImportRowError[] }> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(
    buffer as unknown as Parameters<typeof workbook.xlsx.load>[0],
  );

  const sheet = workbook.worksheets[0];
  if (!sheet) {
    throw new Error("Uploaded workbook does not contain any worksheet");
  }

  const headerRow = sheet.getRow(1);
  const colIndexByField = new Map<string, number>();

  headerRow.eachCell((cell, colNumber) => {
    const key = normalizeHeader(cellToString(cell.value));
    if (key === "fullname" || key === "name" || key === "studentname") {
      colIndexByField.set("fullName", colNumber);
    } else if (key === "email" || key === "emailaddress") {
      colIndexByField.set("email", colNumber);
    } else if (key === "rollnumber" || key === "rollno" || key === "roll") {
      colIndexByField.set("rollNumber", colNumber);
    } else if (key === "class" || key === "classname" || key === "classgroup") {
      colIndexByField.set("className", colNumber);
    } else if (
      key === "department" ||
      key === "departmentcode" ||
      key === "dept"
    ) {
      colIndexByField.set("departmentCode", colNumber);
    } else if (key === "password") {
      colIndexByField.set("password", colNumber);
    } else if (key === "subjects" || key === "subjectcodes") {
      colIndexByField.set("subjectCodes", colNumber);
    }
  });

  if (!colIndexByField.has("fullName") || !colIndexByField.has("email")) {
    throw new Error(
      "Excel header row must include at least 'fullName' and 'email' columns",
    );
  }

  const rows: ParsedStudentRow[] = [];
  const parseErrors: BulkImportRowError[] = [];

  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    const getField = (name: string): string => {
      const idx = colIndexByField.get(name);
      return idx ? cellToString(row.getCell(idx).value) : "";
    };

    const fullName = getField("fullName");
    const email = getField("email").toLowerCase();
    const rollNumber = getField("rollNumber");
    const className = getField("className");
    const departmentCode = getField("departmentCode");
    const password = getField("password");
    const subjectCodesRaw = getField("subjectCodes");

    // Skip completely empty rows
    if (!fullName && !email && !rollNumber && !className) {
      continue;
    }

    const validated = rowSchema.safeParse({
      fullName,
      email,
      ...(rollNumber ? { rollNumber } : {}),
      ...(className ? { className } : {}),
      ...(departmentCode ? { departmentCode } : {}),
      ...(password ? { password } : {}),
    });

    if (!validated.success) {
      parseErrors.push({
        rowNumber: r,
        ...(email ? { email } : {}),
        error: validated.error.issues.map((i) => i.message).join("; "),
      });
      continue;
    }

    const subjectCodes = subjectCodesRaw
      ? subjectCodesRaw
          .split(",")
          .map((s) => s.trim().toUpperCase())
          .filter(Boolean)
      : [];

    rows.push({
      rowNumber: r,
      fullName: validated.data.fullName,
      email: validated.data.email.toLowerCase(),
      rollNumber: validated.data.rollNumber,
      className: validated.data.className,
      departmentCode: validated.data.departmentCode,
      password: validated.data.password,
      subjectCodes,
    });
  }

  return { rows, parseErrors };
}

export async function bulkImportStudentsFromXlsx(params: {
  branchId: string;
  buffer: Buffer;
  defaultClassId?: string;
  defaultPassword?: string;
}): Promise<BulkImportResult> {
  const prisma = getPrisma();
  const { rows, parseErrors } = await parseStudentsWorkbook(params.buffer);

  const [classGroups, subjects, departments] = await Promise.all([
    prisma.classGroup.findMany({
      where: { branchId: params.branchId },
      select: { id: true, name: true, departmentId: true },
    }),
    prisma.subject.findMany({
      where: { branchId: params.branchId },
      select: { id: true, code: true, classId: true },
    }),
    prisma.department.findMany({
      where: { branchId: params.branchId },
      select: { id: true, code: true },
    }),
  ]);

  const classByName = new Map(
    classGroups.map((c) => [c.name.trim().toLowerCase(), c]),
  );
  const classById = new Map(classGroups.map((c) => [c.id, c]));
  const deptByCode = new Map(
    departments.map((d) => [d.code.trim().toLowerCase(), d.id]),
  );

  const errors: BulkImportRowError[] = [...parseErrors];
  let importedCount = 0;
  let enrollmentsCreated = 0;

  const fallbackHash = await bcrypt.hash(
    params.defaultPassword ?? "Student@123",
    10,
  );

  for (const row of rows) {
    const existing = await prisma.user.findUnique({
      where: { email: row.email },
      select: { id: true },
    });

    if (existing) {
      errors.push({
        rowNumber: row.rowNumber,
        email: row.email,
        error: "Email already exists",
      });
      continue;
    }

    const resolvedClass = row.className
      ? classByName.get(row.className.toLowerCase())
      : params.defaultClassId
        ? classById.get(params.defaultClassId)
        : undefined;

    if (row.className && !resolvedClass) {
      errors.push({
        rowNumber: row.rowNumber,
        email: row.email,
        error: `ClassGroup '${row.className}' not found in this branch`,
      });
      continue;
    }

    const resolvedDepartmentId =
      (row.departmentCode
        ? deptByCode.get(row.departmentCode.toLowerCase())
        : undefined) ??
      resolvedClass?.departmentId ??
      null;

    const passwordHash = row.password
      ? await bcrypt.hash(row.password, 10)
      : fallbackHash;

    const targetSubjectIds =
      row.subjectCodes.length > 0
        ? subjects
            .filter(
              (s) =>
                row.subjectCodes.includes(s.code.toUpperCase()) &&
                (!resolvedClass || s.classId === resolvedClass.id),
            )
            .map((s) => s.id)
        : resolvedClass
          ? subjects
              .filter((s) => s.classId === resolvedClass.id)
              .map((s) => s.id)
          : [];

    try {
      const createdEnrollments = await prisma.$transaction(async (tx) => {
        const createdUser = await tx.user.create({
          data: {
            branchId: params.branchId,
            email: row.email,
            passwordHash,
            fullName: row.fullName,
            role: "STUDENT",
            rollNumber: row.rollNumber ?? null,
            departmentId: resolvedDepartmentId,
            classId: resolvedClass?.id ?? null,
            isVerified: true,
          },
          select: { id: true },
        });

        if (targetSubjectIds.length === 0) {
          return 0;
        }

        const res = await tx.enrollment.createMany({
          data: targetSubjectIds.map((subjectId) => ({
            branchId: params.branchId,
            studentId: createdUser.id,
            subjectId,
          })),
          skipDuplicates: true,
        });
        return res.count;
      });

      importedCount += 1;
      enrollmentsCreated += createdEnrollments;
    } catch (err) {
      errors.push({
        rowNumber: row.rowNumber,
        email: row.email,
        error:
          err instanceof Error
            ? "Database constraint conflict (duplicate roll number or invalid reference)"
            : "Failed to import student",
      });
    }
  }

  return {
    totalRows: rows.length + parseErrors.length,
    importedCount,
    skippedCount: errors.length,
    enrollmentsCreated,
    errors,
  };
}
