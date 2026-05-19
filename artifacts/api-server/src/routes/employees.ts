import { Router, type IRouter } from "express";
import { eq, ilike, and, sql, type SQL } from "drizzle-orm";
import multer from "multer";
import { db, employeesTable, departmentsTable } from "@workspace/db";
import {
  CreateEmployeeBody,
  UpdateEmployeeBody,
  GetEmployeeParams,
  UpdateEmployeeParams,
  DeleteEmployeeParams,
  ListEmployeesQueryParams,
} from "@workspace/api-zod";

const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 5 * 1024 * 1024 } });

const router: IRouter = Router();

function formatEmployee(
  emp: typeof employeesTable.$inferSelect,
  departmentName?: string | null
) {
  return {
    id: emp.id,
    fullName: emp.fullName,
    email: emp.email,
    phone: emp.phone ?? null,
    departmentId: emp.departmentId ?? null,
    departmentName: departmentName ?? null,
    designation: emp.designation ?? null,
    salary: emp.salary != null ? Number(emp.salary) : null,
    joiningDate: emp.joiningDate ?? null,
    address: emp.address ?? null,
    status: emp.status,
    profileImage: emp.profileImage ?? null,
    createdAt: emp.createdAt.toISOString(),
    updatedAt: emp.updatedAt.toISOString(),
  };
}

// ─── CSV Export ──────────────────────────────────────────────────────────────
// Must be registered BEFORE /employees/:id to avoid "export" being parsed as id

router.get("/employees/export", async (req, res): Promise<void> => {
  const rows = await db
    .select({ emp: employeesTable, deptName: departmentsTable.name })
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .orderBy(employeesTable.fullName);

  const headers = [
    "id", "fullName", "email", "phone", "departmentId", "departmentName",
    "designation", "salary", "joiningDate", "address", "status",
  ];

  function csvCell(value: unknown): string {
    if (value == null) return "";
    const str = String(value);
    if (str.includes(",") || str.includes('"') || str.includes("\n")) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  }

  const lines = [
    headers.join(","),
    ...rows.map((r) =>
      [
        r.emp.id,
        r.emp.fullName,
        r.emp.email,
        r.emp.phone ?? "",
        r.emp.departmentId ?? "",
        r.deptName ?? "",
        r.emp.designation ?? "",
        r.emp.salary != null ? Number(r.emp.salary) : "",
        r.emp.joiningDate ?? "",
        r.emp.address ?? "",
        r.emp.status,
      ]
        .map(csvCell)
        .join(",")
    ),
  ];

  res.setHeader("Content-Type", "text/csv");
  res.setHeader("Content-Disposition", "attachment; filename=\"employees.csv\"");
  res.send(lines.join("\r\n"));
});

// ─── CSV Import ───────────────────────────────────────────────────────────────

router.post(
  "/employees/import",
  upload.single("file"),
  async (req, res): Promise<void> => {
    if (!req.file) {
      res.status(400).json({ error: "No file uploaded" });
      return;
    }

    const text = req.file.buffer.toString("utf-8");
    const lines = text
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length < 2) {
      res.status(400).json({ error: "File is empty or has no data rows" });
      return;
    }

    function parseRow(line: string): string[] {
      const result: string[] = [];
      let current = "";
      let inQuotes = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (ch === '"') {
          if (inQuotes && line[i + 1] === '"') {
            current += '"';
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (ch === "," && !inQuotes) {
          result.push(current);
          current = "";
        } else {
          current += ch;
        }
      }
      result.push(current);
      return result;
    }

    const headerLine = lines[0].toLowerCase();
    const headers = parseRow(headerLine);
    const idx = (name: string) => headers.indexOf(name);

    const fnIdx = idx("fullname");
    const emailIdx = idx("email");
    const statusIdx = idx("status");

    if (fnIdx === -1 || emailIdx === -1) {
      res.status(400).json({ error: "CSV must have 'fullName' and 'email' columns" });
      return;
    }

    let inserted = 0;
    let skipped = 0;
    const errors: string[] = [];

    for (let i = 1; i < lines.length; i++) {
      const cols = parseRow(lines[i]);
      const fullName = cols[fnIdx]?.trim();
      const email = cols[emailIdx]?.trim();

      if (!fullName || !email) {
        skipped++;
        errors.push(`Row ${i + 1}: missing fullName or email`);
        continue;
      }

      const phone = idx("phone") !== -1 ? cols[idx("phone")]?.trim() || null : null;
      const deptIdRaw = idx("departmentid") !== -1 ? cols[idx("departmentid")]?.trim() : "";
      const departmentId = deptIdRaw && !isNaN(Number(deptIdRaw)) ? Number(deptIdRaw) : null;
      const designation = idx("designation") !== -1 ? cols[idx("designation")]?.trim() || null : null;
      const salaryRaw = idx("salary") !== -1 ? cols[idx("salary")]?.trim() : "";
      const salary = salaryRaw && !isNaN(Number(salaryRaw)) ? String(Number(salaryRaw)) : null;
      const joiningDate = idx("joiningdate") !== -1 ? cols[idx("joiningdate")]?.trim() || null : null;
      const address = idx("address") !== -1 ? cols[idx("address")]?.trim() || null : null;
      const statusRaw = statusIdx !== -1 ? cols[statusIdx]?.trim() : "";
      const status = ["active", "inactive", "on_leave"].includes(statusRaw) ? statusRaw : "active";

      try {
        await db.insert(employeesTable).values({
          fullName,
          email,
          phone,
          departmentId,
          designation,
          salary,
          joiningDate,
          address,
          status,
        });
        inserted++;
      } catch (err) {
        skipped++;
        const msg = err instanceof Error ? err.message : String(err);
        errors.push(`Row ${i + 1} (${email}): ${msg.includes("unique") ? "duplicate email" : "insert failed"}`);
      }
    }

    res.json({ inserted, skipped, errors });
  }
);

// ─── List & Create ────────────────────────────────────────────────────────────

router.get("/employees", async (req, res): Promise<void> => {
  const parsed = ListEmployeesQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { search, departmentId, status, page = 1, limit = 10 } = parsed.data;

  const conditions: SQL[] = [];
  if (search) {
    conditions.push(ilike(employeesTable.fullName, `%${search}%`));
  }
  if (departmentId) {
    conditions.push(eq(employeesTable.departmentId, departmentId));
  }
  if (status) {
    conditions.push(eq(employeesTable.status, status));
  }

  const whereClause = conditions.length > 0 ? and(...conditions) : undefined;

  const [{ total }] = await db
    .select({ total: sql<number>`count(*)::int` })
    .from(employeesTable)
    .where(whereClause);

  const offset = (page - 1) * limit;
  const rows = await db
    .select({
      emp: employeesTable,
      deptName: departmentsTable.name,
    })
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .where(whereClause)
    .orderBy(employeesTable.createdAt)
    .limit(limit)
    .offset(offset);

  res.json({
    data: rows.map((r) => formatEmployee(r.emp, r.deptName)),
    total,
    page,
    limit,
    totalPages: Math.ceil(total / limit),
  });
});

router.post("/employees", async (req, res): Promise<void> => {
  const parsed = CreateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { salary, ...rest } = parsed.data;
  const [emp] = await db
    .insert(employeesTable)
    .values({ ...rest, salary: salary != null ? String(salary) : null })
    .returning();

  res.status(201).json(formatEmployee(emp));
});

router.get("/employees/:id", async (req, res): Promise<void> => {
  const params = GetEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [row] = await db
    .select({ emp: employeesTable, deptName: departmentsTable.name })
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .where(eq(employeesTable.id, params.data.id));

  if (!row) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }

  res.json(formatEmployee(row.emp, row.deptName));
});

router.patch("/employees/:id", async (req, res): Promise<void> => {
  const params = UpdateEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const parsed = UpdateEmployeeBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { salary, ...rest } = parsed.data;
  const updateData: Record<string, unknown> = { ...rest };
  if (salary !== undefined) {
    updateData.salary = salary != null ? String(salary) : null;
  }

  const [emp] = await db
    .update(employeesTable)
    .set(updateData)
    .where(eq(employeesTable.id, params.data.id))
    .returning();

  if (!emp) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }

  const [row] = await db
    .select({ deptName: departmentsTable.name })
    .from(departmentsTable)
    .where(eq(departmentsTable.id, emp.departmentId ?? -1));

  res.json(formatEmployee(emp, row?.deptName));
});

router.delete("/employees/:id", async (req, res): Promise<void> => {
  const params = DeleteEmployeeParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }

  const [emp] = await db
    .delete(employeesTable)
    .where(eq(employeesTable.id, params.data.id))
    .returning();

  if (!emp) {
    res.status(404).json({ error: "Employee not found" });
    return;
  }

  res.sendStatus(204);
});

export default router;
