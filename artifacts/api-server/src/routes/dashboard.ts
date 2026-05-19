import { Router, type IRouter } from "express";
import { eq, sql } from "drizzle-orm";
import { db, employeesTable, departmentsTable } from "@workspace/db";

const router: IRouter = Router();

router.get("/dashboard/stats", async (_req, res): Promise<void> => {
  const now = new Date();
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1).toISOString();

  const [[empStats], [deptCount]] = await Promise.all([
    db.select({
      total: sql<number>`count(*)::int`,
      active: sql<number>`count(*) filter (where ${employeesTable.status} = 'active')::int`,
      onLeave: sql<number>`count(*) filter (where ${employeesTable.status} = 'on_leave')::int`,
      avgSalary: sql<number>`round(avg(${employeesTable.salary}::numeric), 2)`,
      newThisMonth: sql<number>`count(*) filter (where ${employeesTable.createdAt} >= ${startOfMonth}::timestamptz)::int`,
    }).from(employeesTable),
    db.select({ count: sql<number>`count(*)::int` }).from(departmentsTable),
  ]);

  res.json({
    totalEmployees: empStats.total ?? 0,
    activeEmployees: empStats.active ?? 0,
    totalDepartments: deptCount.count ?? 0,
    avgSalary: empStats.avgSalary ?? 0,
    newThisMonth: empStats.newThisMonth ?? 0,
    onLeave: empStats.onLeave ?? 0,
  });
});

router.get("/dashboard/department-breakdown", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      departmentName: departmentsTable.name,
      count: sql<number>`count(${employeesTable.id})::int`,
    })
    .from(departmentsTable)
    .leftJoin(employeesTable, eq(employeesTable.departmentId, departmentsTable.id))
    .groupBy(departmentsTable.id, departmentsTable.name)
    .orderBy(departmentsTable.name);

  res.json(rows);
});

router.get("/dashboard/salary-by-department", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      departmentName: departmentsTable.name,
      avgSalary: sql<number>`round(avg(${employeesTable.salary}::numeric), 2)`,
    })
    .from(departmentsTable)
    .leftJoin(employeesTable, eq(employeesTable.departmentId, departmentsTable.id))
    .groupBy(departmentsTable.id, departmentsTable.name)
    .orderBy(departmentsTable.name);

  res.json(
    rows.map((r) => ({
      departmentName: r.departmentName,
      avgSalary: r.avgSalary ?? 0,
    }))
  );
});

router.get("/dashboard/recent-employees", async (_req, res): Promise<void> => {
  const rows = await db
    .select({ emp: employeesTable, deptName: departmentsTable.name })
    .from(employeesTable)
    .leftJoin(departmentsTable, eq(employeesTable.departmentId, departmentsTable.id))
    .orderBy(sql`${employeesTable.createdAt} desc`)
    .limit(5);

  res.json(
    rows.map((r) => ({
      id: r.emp.id,
      fullName: r.emp.fullName,
      email: r.emp.email,
      phone: r.emp.phone ?? null,
      departmentId: r.emp.departmentId ?? null,
      departmentName: r.deptName ?? null,
      designation: r.emp.designation ?? null,
      salary: r.emp.salary != null ? Number(r.emp.salary) : null,
      joiningDate: r.emp.joiningDate ?? null,
      address: r.emp.address ?? null,
      status: r.emp.status,
      profileImage: r.emp.profileImage ?? null,
      createdAt: r.emp.createdAt.toISOString(),
      updatedAt: r.emp.updatedAt.toISOString(),
    }))
  );
});

router.get("/dashboard/status-breakdown", async (_req, res): Promise<void> => {
  const rows = await db
    .select({
      status: employeesTable.status,
      count: sql<number>`count(*)::int`,
    })
    .from(employeesTable)
    .groupBy(employeesTable.status);

  res.json(rows);
});

export default router;
