import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation, useParams } from "wouter";
import { ArrowLeft } from "lucide-react";
import {
  useCreateEmployee,
  useUpdateEmployee,
  useGetEmployee,
  useListDepartments,
  getListEmployeesQueryKey,
  getGetEmployeeQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

const employeeSchema = z.object({
  fullName: z.string().min(1, "Full name is required"),
  email: z.string().email("Invalid email"),
  phone: z.string().optional(),
  departmentId: z.string().optional(),
  designation: z.string().optional(),
  salary: z.string().optional(),
  joiningDate: z.string().optional(),
  address: z.string().optional(),
  status: z.enum(["active", "inactive", "on_leave"]),
  profileImage: z.string().optional(),
});

type EmployeeFormValues = z.infer<typeof employeeSchema>;

export default function EmployeeFormPage() {
  const params = useParams<{ id?: string }>();
  const empId = params.id ? Number(params.id) : null;
  const isEdit = empId !== null;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: existing, isLoading: loadingExisting } = useGetEmployee(
    empId!,
    { query: { enabled: isEdit, queryKey: getGetEmployeeQueryKey(empId!) } }
  );

  const { data: departments } = useListDepartments();
  const { mutate: createEmployee, isPending: creating } = useCreateEmployee();
  const { mutate: updateEmployee, isPending: updating } = useUpdateEmployee();

  const form = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      departmentId: "",
      designation: "",
      salary: "",
      joiningDate: "",
      address: "",
      status: "active",
      profileImage: "",
    },
  });

  useEffect(() => {
    if (existing) {
      form.reset({
        fullName: existing.fullName,
        email: existing.email,
        phone: existing.phone ?? "",
        departmentId: existing.departmentId ? String(existing.departmentId) : "",
        designation: existing.designation ?? "",
        salary: existing.salary != null ? String(existing.salary) : "",
        joiningDate: existing.joiningDate ?? "",
        address: existing.address ?? "",
        status: existing.status as "active" | "inactive" | "on_leave",
        profileImage: existing.profileImage ?? "",
      });
    }
  }, [existing, form]);

  const onSubmit = (values: EmployeeFormValues) => {
    const payload = {
      fullName: values.fullName,
      email: values.email,
      phone: values.phone || undefined,
      departmentId: values.departmentId ? Number(values.departmentId) : undefined,
      designation: values.designation || undefined,
      salary: values.salary ? Number(values.salary) : undefined,
      joiningDate: values.joiningDate || undefined,
      address: values.address || undefined,
      status: values.status,
      profileImage: values.profileImage || undefined,
    };

    if (isEdit) {
      updateEmployee(
        { id: empId, data: payload },
        {
          onSuccess: () => {
            toast.success("Employee updated");
            queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetEmployeeQueryKey(empId) });
            setLocation("/employees");
          },
          onError: () => toast.error("Failed to update employee"),
        }
      );
    } else {
      createEmployee(
        { data: payload },
        {
          onSuccess: () => {
            toast.success("Employee created");
            queryClient.invalidateQueries({ queryKey: getListEmployeesQueryKey() });
            setLocation("/employees");
          },
          onError: () => toast.error("Failed to create employee"),
        }
      );
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="space-y-6 max-w-2xl">
        <Skeleton className="h-8 w-48" />
        <Card><CardContent className="pt-6 space-y-4">
          {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}
        </CardContent></Card>
      </div>
    );
  }

  const isPending = creating || updating;

  return (
    <div className="space-y-6 max-w-2xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/employees")} data-testid="button-back">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? "Edit Employee" : "Add Employee"}</h1>
          <p className="text-sm text-muted-foreground">{isEdit ? "Update employee information" : "Create a new employee record"}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal Information</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="fullName">Full Name *</Label>
                <Input id="fullName" placeholder="Jane Smith" data-testid="input-fullName" {...form.register("fullName")} />
                {form.formState.errors.fullName && (
                  <p className="text-xs text-destructive">{form.formState.errors.fullName.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="email">Email *</Label>
                <Input id="email" type="email" placeholder="jane@company.com" data-testid="input-email" {...form.register("email")} />
                {form.formState.errors.email && (
                  <p className="text-xs text-destructive">{form.formState.errors.email.message}</p>
                )}
              </div>
              <div className="space-y-2">
                <Label htmlFor="phone">Phone</Label>
                <Input id="phone" placeholder="+1-555-0100" data-testid="input-phone" {...form.register("phone")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="joiningDate">Joining Date</Label>
                <Input id="joiningDate" type="date" data-testid="input-joiningDate" {...form.register("joiningDate")} />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label htmlFor="departmentId">Department</Label>
                <Select
                  value={form.watch("departmentId") ?? ""}
                  onValueChange={(v) => form.setValue("departmentId", v)}
                >
                  <SelectTrigger data-testid="select-department">
                    <SelectValue placeholder="Select department" />
                  </SelectTrigger>
                  <SelectContent>
                    {(departments ?? []).map((d) => (
                      <SelectItem key={d.id} value={String(d.id)}>{d.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-2">
                <Label htmlFor="designation">Designation</Label>
                <Input id="designation" placeholder="Software Engineer" data-testid="input-designation" {...form.register("designation")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="salary">Salary (USD)</Label>
                <Input id="salary" type="number" placeholder="85000" data-testid="input-salary" {...form.register("salary")} />
              </div>
              <div className="space-y-2">
                <Label htmlFor="status">Status *</Label>
                <Select
                  value={form.watch("status")}
                  onValueChange={(v) => form.setValue("status", v as "active" | "inactive" | "on_leave")}
                >
                  <SelectTrigger data-testid="select-status">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="active">Active</SelectItem>
                    <SelectItem value="inactive">Inactive</SelectItem>
                    <SelectItem value="on_leave">On Leave</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="space-y-2">
              <Label htmlFor="address">Address</Label>
              <Textarea id="address" placeholder="123 Main St, City, State" rows={2} data-testid="input-address" {...form.register("address")} />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profileImage">Profile Image URL</Label>
              <Input id="profileImage" placeholder="https://..." data-testid="input-profileImage" {...form.register("profileImage")} />
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={isPending} data-testid="button-submit">
                {isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {isEdit ? "Saving..." : "Creating..."}
                  </span>
                ) : (
                  isEdit ? "Save Changes" : "Create Employee"
                )}
              </Button>
              <Button type="button" variant="outline" onClick={() => setLocation("/employees")} data-testid="button-cancel">
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
