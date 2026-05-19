import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useLocation, useParams } from "wouter";
import { ArrowLeft } from "lucide-react";
import {
  useCreateDepartment,
  useUpdateDepartment,
  useGetDepartment,
  getListDepartmentsQueryKey,
  getGetDepartmentQueryKey,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Skeleton } from "@/components/ui/skeleton";

const deptSchema = z.object({
  name: z.string().min(1, "Department name is required"),
  description: z.string().optional(),
});

type DeptFormValues = z.infer<typeof deptSchema>;

export default function DepartmentFormPage() {
  const params = useParams<{ id?: string }>();
  const deptId = params.id ? Number(params.id) : null;
  const isEdit = deptId !== null;
  const [, setLocation] = useLocation();
  const queryClient = useQueryClient();

  const { data: existing, isLoading: loadingExisting } = useGetDepartment(
    deptId!,
    { query: { enabled: isEdit, queryKey: getGetDepartmentQueryKey(deptId!) } }
  );

  const { mutate: createDept, isPending: creating } = useCreateDepartment();
  const { mutate: updateDept, isPending: updating } = useUpdateDepartment();

  const form = useForm<DeptFormValues>({
    resolver: zodResolver(deptSchema),
    defaultValues: { name: "", description: "" },
  });

  useEffect(() => {
    if (existing) {
      form.reset({
        name: existing.name,
        description: existing.description ?? "",
      });
    }
  }, [existing, form]);

  const onSubmit = (values: DeptFormValues) => {
    const payload = {
      name: values.name,
      description: values.description || undefined,
    };

    if (isEdit) {
      updateDept(
        { id: deptId, data: payload },
        {
          onSuccess: () => {
            toast.success("Department updated");
            queryClient.invalidateQueries({ queryKey: getListDepartmentsQueryKey() });
            queryClient.invalidateQueries({ queryKey: getGetDepartmentQueryKey(deptId) });
            setLocation("/departments");
          },
          onError: () => toast.error("Failed to update department"),
        }
      );
    } else {
      createDept(
        { data: payload },
        {
          onSuccess: () => {
            toast.success("Department created");
            queryClient.invalidateQueries({ queryKey: getListDepartmentsQueryKey() });
            setLocation("/departments");
          },
          onError: () => toast.error("Failed to create department"),
        }
      );
    }
  };

  if (isEdit && loadingExisting) {
    return (
      <div className="space-y-6 max-w-xl">
        <Skeleton className="h-8 w-48" />
        <Card><CardContent className="pt-6 space-y-4">
          <Skeleton className="h-10 w-full" />
          <Skeleton className="h-24 w-full" />
        </CardContent></Card>
      </div>
    );
  }

  const isPending = creating || updating;

  return (
    <div className="space-y-6 max-w-xl">
      <div className="flex items-center gap-3">
        <Button variant="ghost" size="icon" onClick={() => setLocation("/departments")} data-testid="button-back">
          <ArrowLeft className="h-4 w-4" />
        </Button>
        <div>
          <h1 className="text-2xl font-bold">{isEdit ? "Edit Department" : "Add Department"}</h1>
          <p className="text-sm text-muted-foreground">{isEdit ? "Update department details" : "Create a new department"}</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Department Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
            <div className="space-y-2">
              <Label htmlFor="name">Department Name *</Label>
              <Input id="name" placeholder="Engineering" data-testid="input-name" {...form.register("name")} />
              {form.formState.errors.name && (
                <p className="text-xs text-destructive">{form.formState.errors.name.message}</p>
              )}
            </div>

            <div className="space-y-2">
              <Label htmlFor="description">Description</Label>
              <Textarea
                id="description"
                placeholder="Brief description of the department..."
                rows={3}
                data-testid="input-description"
                {...form.register("description")}
              />
            </div>

            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={isPending} data-testid="button-submit">
                {isPending ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 animate-spin rounded-full border-2 border-current border-t-transparent" />
                    {isEdit ? "Saving..." : "Creating..."}
                  </span>
                ) : (
                  isEdit ? "Save Changes" : "Create Department"
                )}
              </Button>
              <Button type="button" variant="outline" onClick={() => setLocation("/departments")} data-testid="button-cancel">
                Cancel
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
