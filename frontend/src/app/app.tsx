import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "./app-shell";
import { useAuth } from "./auth-context";
import { MemberProvider } from "./member-context";
import {
  AdminAdvicePage,
  AdminAuditPage,
  AdminIndicatorsPage,
  AdminRulesPage,
} from "../pages/admin-placeholder";
import { LoginPage } from "../pages/login-page";
import { MembersPage } from "../pages/members-page";
import { OverviewPage } from "../pages/overview-page";
import { ReportDetailPage } from "../pages/report-detail-page";
import { ReportNewPage } from "../pages/report-new-page";
import { ReportsPage } from "../pages/reports-page";
import {
  ForbiddenPage,
  NotFoundPage,
  PlaceholderPage,
} from "../pages/placeholder-page";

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
              <PlaceholderPage
                title="拍照识别"
                description="上传 JPG/PNG/PDF，识别后人工校对。"
              />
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
              <PlaceholderPage
                title="指标趋势"
                description="折线趋势、参考区间带与异常点。"
              />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/risk"
          element={
            <UserOnly>
              <PlaceholderPage
                title="风险分级"
                description="关注/复查/就医三级，附解释、建议与判定依据。"
              />
            </UserOnly>
          }
        />
        <Route
          path="members/:memberId/plan"
          element={
            <UserOnly>
              <PlaceholderPage
                title="健康计划"
                description="依据最新评估生成 7 天饮食与运动计划。"
              />
            </UserOnly>
          }
        />
        <Route
          path="knowledge"
          element={
            <PlaceholderPage
              title="科普知识"
              description="与体检指标相关的阅读材料，不构成诊断建议。"
            />
          }
        />
        <Route
          path="knowledge/:slug"
          element={
            <PlaceholderPage
              title="科普文章"
              description="阅读指标解释、常见误区与复查建议。"
            />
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
  );
}
