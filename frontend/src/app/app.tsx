import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./app-shell";
import { useAuth } from "./auth-context";
import { MemberProvider } from "./member-context";
import { AdminAdvicePage } from "../pages/admin-advice-page";
import { AdminAuditPage } from "../pages/admin-audit-page";
import { AdminIndicatorsPage } from "../pages/admin-indicators-page";
import { AdminRulesPage } from "../pages/admin-rules-page";
import { ArticlePage } from "../pages/article-page";
import { KnowledgePage } from "../pages/knowledge-page";
import { LoginPage } from "../pages/login-page";
import { PlanPage } from "../pages/plan-page";
import { MembersPage } from "../pages/members-page";
import { OcrPage } from "../pages/ocr-page";
import { OverviewPage } from "../pages/overview-page";
import { ReportDetailPage } from "../pages/report-detail-page";
import { ReportNewPage } from "../pages/report-new-page";
import { ReportsPage } from "../pages/reports-page";
import { RiskPage } from "../pages/risk-page";

const TrendsPage = lazy(() =>
  import("../pages/trends-page").then((module) => ({ default: module.TrendsPage })),
);
import { ForbiddenPage, NotFoundPage } from "../pages/placeholder-page";

function RequireAuth({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center text-sm text-text-2">
        正在恢复登录状态…
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

function UserOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role === "ADMIN") return <ForbiddenPage />;
  return <>{children}</>;
}

function AdminOnly({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  if (user?.role !== "ADMIN") return <ForbiddenPage />;
  return <>{children}</>;
}

function RoleHome() {
  const { user } = useAuth();
  if (user?.role === "ADMIN") return <Navigate to="/admin/indicators" replace />;
  return <OverviewPage />;
}

export function App() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center text-sm text-text-2">
          正在加载页面…
        </div>
      }
    >
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <MemberProvider>
              <AppShell />
            </MemberProvider>
          </RequireAuth>
        }
      >
        <Route index element={<RoleHome />} />
        <Route
          path="members"
          element={
            <UserOnly>
              <MembersPage />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/reports"
          element={
            <UserOnly>
              <ReportsPage />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/reports/new"
          element={
            <UserOnly>
              <ReportNewPage />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/reports/ocr"
          element={
            <UserOnly>
              <OcrPage />
            </UserOnly>
          }
        />
        <Route
          path="reports/:reportId"
          element={
            <UserOnly>
              <ReportDetailPage />
            </UserOnly>
          }
        />
        <Route
          path="reports/:reportId/edit"
          element={
            <UserOnly>
              <ReportNewPage />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/trends"
          element={
            <UserOnly>
              <TrendsPage />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/risk"
          element={
            <UserOnly>
              <RiskPage />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/plan"
          element={
            <UserOnly>
              <PlanPage />
            </UserOnly>
          }
        />
        <Route
          path="knowledge"
          element={
            <UserOnly>
              <KnowledgePage />
            </UserOnly>
          }
        />
        <Route
          path="knowledge/:slug"
          element={
            <UserOnly>
              <ArticlePage />
            </UserOnly>
          }
        />
        <Route
          path="admin/indicators"
          element={
            <AdminOnly>
              <AdminIndicatorsPage />
            </AdminOnly>
          }
        />
        <Route
          path="admin/rules"
          element={
            <AdminOnly>
              <AdminRulesPage />
            </AdminOnly>
          }
        />
        <Route
          path="admin/advice"
          element={
            <AdminOnly>
              <AdminAdvicePage />
            </AdminOnly>
          }
        />
        <Route
          path="admin/audit"
          element={
            <AdminOnly>
              <AdminAuditPage />
            </AdminOnly>
          }
        />
        <Route path="403" element={<ForbiddenPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
      </Routes>
    </Suspense>
  );
}
