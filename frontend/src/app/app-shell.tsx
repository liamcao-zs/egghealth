import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/ui/icon";
import { MemberSwitcher } from "../components/domain/common";
import { cn } from "../lib/utils";
import { useAuth } from "./auth-context";
import { useMember } from "./member-context";

type NavItem = {
  label: string;
  path: string;
  icon: "overview" | "reports" | "trends" | "risk" | "knowledge" | "family" | "plan" | "admin";
  memberScoped?: boolean;
  mobile?: boolean;
};

const userNav: NavItem[] = [
  { label: "概览", path: "/", icon: "overview", mobile: true },
  { label: "报告", path: "/reports", icon: "reports", memberScoped: true, mobile: true },
  { label: "指标趋势", path: "/trends", icon: "trends", memberScoped: true, mobile: true },
  { label: "风险分级", path: "/risk", icon: "risk", memberScoped: true, mobile: true },
  { label: "科普知识", path: "/knowledge", icon: "knowledge" },
  { label: "家庭档案", path: "/members", icon: "family", mobile: true },
  { label: "健康计划", path: "/plan", icon: "plan", memberScoped: true },
];

const adminNav: NavItem[] = [
  { label: "指标库", path: "/admin/indicators", icon: "admin", mobile: true },
  { label: "规则集", path: "/admin/rules", icon: "risk", mobile: true },
  { label: "建议文案", path: "/admin/advice", icon: "knowledge", mobile: true },
  { label: "审计日志", path: "/admin/audit", icon: "reports", mobile: true },
];

export function pathWithMember(path: string, memberId: string | null): string {
  if (!path.includes("/reports") && !path.includes("/trends") && !path.includes("/risk") && !path.includes("/plan")) {
    return path;
  }
  if (!memberId) return "/members";
  return `/members/${memberId}${path}`;
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { members, currentMemberId, currentMember, setCurrentMemberId } = useMember();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);

  const nav = user?.role === "ADMIN" ? adminNav : userNav;
  const mobileNav = nav.filter((item) => item.mobile);

  const resolvePath = (item: NavItem) =>
    item.memberScoped ? pathWithMember(item.path, currentMemberId) : item.path;

  const switchMember = (id: string) => {
    setCurrentMemberId(id);
    const match = location.pathname.match(/^\/members\/[^/]+\/(reports|trends|risk|plan)(\/.*)?$/);
    const currentSection = match ? `/${match[1]}${match[2] ?? ""}` : null;
    if (currentSection) navigate(`/members/${id}${currentSection}`);
    else if (user?.role === "USER") navigate(`/members/${id}/reports`);
  };

  const handleLogout = async () => {
    setSigningOut(true);
    await logout();
    queryClient.clear();
    navigate("/login", { replace: true });
  };

  return (
    <div className="min-h-screen bg-bg">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[232px] border-r border-line bg-bg md:flex md:flex-col">
        <div className="px-5 pb-4 pt-6">
          <p className="text-base font-semibold text-text">康迹</p>
          <p className="mt-0.5 text-2xs text-text-3">体检报告追踪与风险提示</p>
        </div>
        <nav className="flex-1 space-y-0.5 px-3" aria-label="主导航">
          {nav.map((item) => (
            <NavLink
              key={item.path}
              to={resolvePath(item)}
              end={item.path === "/"}
              className={({ isActive }) =>
                cn(
                  "flex h-9 items-center gap-2.5 rounded px-3 text-sm transition-colors",
                  isActive
                    ? "bg-bg-subtle font-semibold text-text"
                    : "text-text-2 hover:bg-bg-subtle hover:text-text",
                )
              }
            >
              <Icon name={item.icon} size={17} />
              <span>{item.label}</span>
            </NavLink>
          ))}
        </nav>
        {user?.role === "USER" ? (
          <div className="border-t border-line p-3">
            <MemberSwitcher
              members={members}
              currentId={currentMemberId}
              onSelect={switchMember}
            />
          </div>
        ) : null}
        <div className="border-t border-line p-3">
          <div className="mb-2 flex items-center gap-2 px-1">
            <span className="flex h-7 w-7 items-center justify-center rounded-full bg-bg-subtle text-xs text-text-2">
              {(user?.displayName ?? user?.username ?? "·").slice(0, 1)}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-text">{user?.displayName ?? user?.username}</p>
              <p className="text-2xs text-text-3">{user?.role === "ADMIN" ? "管理员" : "家庭账号"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="flex h-8 w-full items-center gap-2 rounded px-2 text-sm text-text-2 hover:bg-bg-subtle hover:text-text disabled:text-text-3"
          >
            <Icon name="logout" size={16} />
            {signingOut ? "退出中…" : "退出登录"}
          </button>
        </div>
      </aside>

      <div className="md:pl-[232px]">
        <header className="sticky top-0 z-20 flex h-12 items-center justify-between border-b border-line bg-bg px-4 md:hidden">
          <div>
            <p className="text-base font-semibold text-text">康迹</p>
          </div>
          <div className="flex items-center gap-2">
            {currentMember ? (
              <span className="text-sm text-text-2">{currentMember.name}</span>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="flex h-9 w-9 items-center justify-center rounded text-text-2"
              aria-label="退出登录"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>
        <main className="mx-auto w-full max-w-[1120px] px-4 pb-24 pt-6 md:px-8 md:pb-10 md:pt-8">
          <Outlet />
        </main>
      </div>

      <nav
        className="fixed inset-x-0 bottom-0 z-30 flex border-t border-line bg-bg pb-[env(safe-area-inset-bottom)] md:hidden"
        aria-label="移动端主导航"
      >
        {mobileNav.map((item) => (
          <NavLink
            key={item.path}
            to={resolvePath(item)}
            end={item.path === "/"}
            className={({ isActive }) =>
              cn(
                "flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-2xs",
                isActive ? "font-medium text-text" : "text-text-3",
              )
            }
          >
            <Icon name={item.icon} size={20} />
            {item.label}
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
