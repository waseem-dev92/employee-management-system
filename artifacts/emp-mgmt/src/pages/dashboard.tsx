import {
  Users,
  Building2,
  TrendingUp,
  UserCheck,
  UserPlus,
  Clock,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import {
  useGetDashboardStats,
  useGetDepartmentBreakdown,
  useGetSalaryByDepartment,
  useGetRecentEmployees,
  useGetStatusBreakdown,
} from "@workspace/api-client-react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Legend,
} from "recharts";

const PIE_COLORS = ["#3b82f6", "#f59e0b", "#ef4444"];

function StatCard({
  title,
  value,
  icon: Icon,
  sub,
  color,
}: {
  title: string;
  value: string | number;
  icon: React.ComponentType<{ className?: string }>;
  sub?: string;
  color?: string;
}) {
  return (
    <Card data-testid={`card-stat-${title.toLowerCase().replace(/\s/g, "-")}`}>
      <CardContent className="pt-6">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-sm font-medium text-muted-foreground">{title}</p>
            <p className="text-3xl font-bold mt-1">{value}</p>
            {sub && <p className="text-xs text-muted-foreground mt-1">{sub}</p>}
          </div>
          <div className={`h-12 w-12 rounded-xl flex items-center justify-center ${color ?? "bg-primary/10"}`}>
            <Icon className={`h-6 w-6 ${color ? "text-white" : "text-primary"}`} />
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

function StatusBadge({ status }: { status: string }) {
  const map: Record<string, string> = {
    active: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
    inactive: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
    on_leave: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
  };
  const labels: Record<string, string> = {
    active: "Active",
    inactive: "Inactive",
    on_leave: "On Leave",
  };
  return (
    <span className={`inline-flex items-center px-2 py-0.5 rounded text-xs font-medium ${map[status] ?? ""}`}>
      {labels[status] ?? status}
    </span>
  );
}

export default function DashboardPage() {
  const { data: stats, isLoading: statsLoading } = useGetDashboardStats();
  const { data: deptBreakdown } = useGetDepartmentBreakdown();
  const { data: salaryData } = useGetSalaryByDepartment();
  const { data: recentEmployees } = useGetRecentEmployees();
  const { data: statusBreakdown } = useGetStatusBreakdown();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-foreground">Dashboard</h1>
        <p className="text-sm text-muted-foreground mt-1">Overview of your workforce</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statsLoading ? (
          Array.from({ length: 6 }).map((_, i) => (
            <Card key={i}><CardContent className="pt-6"><Skeleton className="h-20 w-full" /></CardContent></Card>
          ))
        ) : (
          <>
            <StatCard title="Total Employees" value={stats?.totalEmployees ?? 0} icon={Users} />
            <StatCard title="Active" value={stats?.activeEmployees ?? 0} icon={UserCheck} color="bg-emerald-500" />
            <StatCard title="On Leave" value={stats?.onLeave ?? 0} icon={Clock} color="bg-amber-500" />
            <StatCard title="Departments" value={stats?.totalDepartments ?? 0} icon={Building2} color="bg-violet-500" />
            <StatCard
              title="Avg Salary"
              value={`$${Number(stats?.avgSalary ?? 0).toLocaleString(undefined, { maximumFractionDigits: 0 })}`}
              icon={TrendingUp}
              color="bg-blue-500"
            />
            <StatCard title="New This Month" value={stats?.newThisMonth ?? 0} icon={UserPlus} color="bg-rose-500" />
          </>
        )}
      </div>

      {/* Charts row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Dept breakdown bar */}
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Employees by Department</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={deptBreakdown ?? []} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                <XAxis dataKey="departmentName" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <YAxis tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
                <Tooltip
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                  cursor={{ fill: "hsl(var(--muted))" }}
                />
                <Bar dataKey="count" fill="hsl(var(--primary))" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>

        {/* Status pie */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Status Breakdown</CardTitle>
          </CardHeader>
          <CardContent>
            <ResponsiveContainer width="100%" height={220}>
              <PieChart>
                <Pie
                  data={statusBreakdown ?? []}
                  dataKey="count"
                  nameKey="status"
                  cx="50%"
                  cy="50%"
                  outerRadius={70}
                  strokeWidth={2}
                >
                  {(statusBreakdown ?? []).map((_, idx) => (
                    <Cell key={idx} fill={PIE_COLORS[idx % PIE_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(v, n) => [v, n === "active" ? "Active" : n === "inactive" ? "Inactive" : "On Leave"]}
                  contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                />
                <Legend formatter={(v) => v === "active" ? "Active" : v === "inactive" ? "Inactive" : "On Leave"} />
              </PieChart>
            </ResponsiveContainer>
          </CardContent>
        </Card>
      </div>

      {/* Salary chart */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Average Salary by Department</CardTitle>
        </CardHeader>
        <CardContent>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={salaryData ?? []} margin={{ top: 0, right: 0, left: 10, bottom: 0 }}>
              <XAxis dataKey="departmentName" tick={{ fontSize: 11 }} tickLine={false} axisLine={false} />
              <YAxis
                tick={{ fontSize: 11 }}
                tickLine={false}
                axisLine={false}
                tickFormatter={(v) => `$${(v / 1000).toFixed(0)}k`}
              />
              <Tooltip
                formatter={(v: number) => [`$${v.toLocaleString()}`, "Avg Salary"]}
                contentStyle={{ background: "hsl(var(--card))", border: "1px solid hsl(var(--border))", borderRadius: 8, fontSize: 12 }}
                cursor={{ fill: "hsl(var(--muted))" }}
              />
              <Bar dataKey="avgSalary" fill="hsl(var(--chart-2))" radius={[4, 4, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </CardContent>
      </Card>

      {/* Recent employees */}
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Recently Joined</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {(recentEmployees ?? []).map((emp) => (
              <div
                key={emp.id}
                data-testid={`row-recent-employee-${emp.id}`}
                className="flex items-center justify-between py-2 border-b border-border last:border-0"
              >
                <div className="flex items-center gap-3">
                  <div className="h-9 w-9 rounded-full bg-primary/10 flex items-center justify-center text-primary font-semibold text-sm">
                    {emp.fullName.charAt(0)}
                  </div>
                  <div>
                    <p className="text-sm font-medium">{emp.fullName}</p>
                    <p className="text-xs text-muted-foreground">{emp.designation ?? "—"} · {emp.departmentName ?? "—"}</p>
                  </div>
                </div>
                <StatusBadge status={emp.status} />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
