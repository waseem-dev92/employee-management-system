import { Router, type IRouter } from "express";
import { eq, ilike, and, sql, type SQL } from "drizzle-orm";
import { db, employeesTable, departmentsTable } from "@workspace/db";
import {
  CreateEmployeeBody,
  UpdateEmployeeBody,
  GetEmployeeParams,
  UpdateEmployeeParams,
  DeleteEmployeeParams,
  ListEmployeesQueryParams,
} from "@workspace/api-zod";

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
