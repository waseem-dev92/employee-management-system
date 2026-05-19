import { Switch, Route, Router as WouterRouter, Redirect } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ThemeProvider } from "@/components/theme-provider";
import { Toaster } from "sonner";
import { AuthProvider, RequireAuth } from "@/lib/auth";
import { Layout } from "@/components/layout";
import LoginPage from "@/pages/login";
import DashboardPage from "@/pages/dashboard";
import EmployeesPage from "@/pages/employees/index";
import EmployeeFormPage from "@/pages/employees/form";
import DepartmentsPage from "@/pages/departments/index";
import DepartmentFormPage from "@/pages/departments/form";
import NotFound from "@/pages/not-found";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error: unknown) => {
        // Don't retry on 401 (unauthenticated) or 403 (forbidden)
        const status = (error as { status?: number })?.status;
        if (status === 401 || status === 403) return false;
        return failureCount < 1;
      },
      staleTime: 30_000,
    },
  },
});

function AuthenticatedLayout({ children }: { children: React.ReactNode }) {
  return (
    <RequireAuth>
      <Layout>{children}</Layout>
    </RequireAuth>
  );
}

function AppRoutes() {
  return (
    <Switch>
      <Route path="/login" component={LoginPage} />

      <Route path="/">
        <AuthenticatedLayout>
          <DashboardPage />
        </AuthenticatedLayout>
      </Route>

      <Route path="/employees">
        <AuthenticatedLayout>
          <EmployeesPage />
        </AuthenticatedLayout>
      </Route>

      <Route path="/employees/new">
        <AuthenticatedLayout>
          <EmployeeFormPage />
        </AuthenticatedLayout>
      </Route>

      <Route path="/employees/:id/edit">
        <AuthenticatedLayout>
          <EmployeeFormPage />
        </AuthenticatedLayout>
      </Route>

      <Route path="/departments">
        <AuthenticatedLayout>
          <DepartmentsPage />
        </AuthenticatedLayout>
      </Route>

      <Route path="/departments/new">
        <AuthenticatedLayout>
          <DepartmentFormPage />
        </AuthenticatedLayout>
      </Route>

      <Route path="/departments/:id/edit">
        <AuthenticatedLayout>
          <DepartmentFormPage />
        </AuthenticatedLayout>
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider>
        <TooltipProvider>
          <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
            <AuthProvider>
              <AppRoutes />
            </AuthProvider>
          </WouterRouter>
          <Toaster richColors position="top-right" />
        </TooltipProvider>
      </ThemeProvider>
    </QueryClientProvider>
  );
}

export default App;
