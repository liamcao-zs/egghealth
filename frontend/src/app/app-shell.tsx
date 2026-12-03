import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { Link, NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { Icon } from "../components/ui/icon";
import logoEgg from "../assets/logo-egg.png";
import { MemberAvatar, MemberSwitcher } from "../components/domain/common";
import { cn } from "../lib/utils";
import { useAuth } from "./auth-context";
import { useMember } from "./member-context";

type NavItem = {
  label: string;
  path: string;
  icon: "overview" | "reports" | "trends" | "risk" | "knowledge" | "family" | "plan" | "admin" | "ocr";
  memberScoped?: boolean;
  mobile?: boolean;
  end?: boolean;
};

const userNav: NavItem[] = [
  { label: "概览", path: "/", icon: "overview", mobile: true, end: true },
  { label: "报告", path: "/reports", icon: "reports", memberScoped: true, mobile: true, end: true },
  { label: "拍照识别", path: "/reports/ocr", icon: "ocr", memberScoped: true },
  { label: "指标趋势", path: "/trends", icon: "trends", memberScoped: true, mobile: true },
  { label: "风险分级", path: "/risk", icon: "risk", memberScoped: true, mobile: true },
  { label: "健康计划", path: "/plan", icon: "plan", memberScoped: true, mobile: true },
  { label: "科普知识", path: "/knowledge", icon: "knowledge" },
  { label: "家庭档案", path: "/members", icon: "family", end: true },
];

const adminNav: NavItem[] = [
  { label: "指标库", path: "/admin/indicators", icon: "admin", mobile: true, end: true },
  { label: "规则集", path: "/admin/rules", icon: "risk", mobile: true, end: true },
  { label: "建议文案", path: "/admin/advice", icon: "knowledge", mobile: true, end: true },
  { label: "审计日志", path: "/admin/audit", icon: "reports", mobile: true, end: true },
];

const SECTION_TITLES: Record<string, string> = {
  reports: "检查报告",
  trends: "指标趋势",
  risk: "风险提示",
  plan: "健康计划",
};

export function pathWithMember(path: string, memberId: string | null): string {
  if (
    !path.includes("/reports") &&
    !path.includes("/trends") &&
    !path.includes("/risk") &&
    !path.includes("/plan")
  ) {
    return path;
  }
  if (!memberId) return "/members";
  return `/members/${memberId}${path}`;
}

function useSectionTitle(pathname: string): { parent: string; title: string } {
  if (pathname.startsWith("/admin/")) {
    const map: Record<string, string> = {
      "/admin/indicators": "指标库",
      "/admin/rules": "规则集",
      "/admin/advice": "建议文案",
      "/admin/audit": "审计日志",
    };
    return { parent: "管理", title: map[pathname] ?? "后台工作台" };
  }
  if (pathname === "/") return { parent: "家庭档案", title: "概览" };
  if (pathname === "/members") return { parent: "家庭档案", title: "家庭成员" };
  if (pathname === "/knowledge") return { parent: "家庭档案", title: "科普知识" };
  if (pathname.startsWith("/knowledge/")) return { parent: "科普知识", title: "文章" };
  if (pathname.startsWith("/reports/")) {
    if (pathname.endsWith("/new")) return { parent: "检查报告", title: "录入报告" };
    if (pathname.endsWith("/report")) return { parent: "检查报告", title: "报告详情" };
    return { parent: "检查报告", title: "报告详情" };
  }
  const match = pathname.match(/^\/members\/[^/]+\/([^/]+)/);
  if (match) {
    const section = match[1];
    if (section === "reports") {
      if (pathname.endsWith("/ocr")) return { parent: "家庭档案", title: "拍照识别" };
      if (pathname.endsWith("/new")) return { parent: "家庭档案", title: "录入报告" };
      return { parent: "家庭档案", title: "检查报告" };
    }
    return { parent: "家庭档案", title: SECTION_TITLES[section] ?? "概览" };
  }
  return { parent: "家庭档案", title: "EggHealth" };
}

export function AppShell() {
  const { user, logout } = useAuth();
  const { members, currentMemberId, currentMember, setCurrentMemberId } = useMember();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const [signingOut, setSigningOut] = useState(false);
  const [stuck, setStuck] = useState(false);

  const isAdmin = user?.role === "ADMIN";
  const nav = isAdmin ? adminNav : userNav;
  const mobileNav = nav.filter((item) => item.mobile);
  const { parent, title } = useSectionTitle(location.pathname);

  useEffect(() => {
    const onScroll = () => setStuck(window.scrollY > 4);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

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

  const alertActive =
    !isAdmin && currentMember?.latestLevel === "SEE_DOCTOR";

  return (
    <div className="eh-shell">
      <aside className="eh-rail" aria-label="侧栏">
        <Link to={isAdmin ? "/admin/indicators" : "/"} className="eh-brand">
          <img src={logoEgg} alt="" aria-hidden="true" className="eh-brand-logo" />
          <span>
            <span className="eh-brand-name">EggHealth</span>
            <span className="eh-brand-sub block">
              {isAdmin ? "后台工作台" : "家庭健康档案"}
            </span>
          </span>
        </Link>

        <nav aria-label="主导航" className="grid gap-5">
          {!isAdmin ? (
            <div className="eh-rail-group">
              <p className="eh-rail-label">家庭档案</p>
              {nav.slice(0, 6).map((item) => (
                <NavLink
                  key={item.path}
                  to={resolvePath(item)}
                  end={item.end}
                  className={({ isActive }) =>
                    cn("eh-rail-link", isActive && "is-active")
                  }
                >
                  <Icon name={item.icon} size={18} />
                  <span>{item.label}</span>
                  {item.icon === "risk" && alertActive ? (
                    <span className="eh-count" aria-label="有就医级提示">
                      !
                    </span>
                  ) : null}
                </NavLink>
              ))}
            </div>
          ) : null}
          <div className="eh-rail-group">
            {!isAdmin ? <p className="eh-rail-label">阅读与成员</p> : <p className="eh-rail-label">管理</p>}
            {nav.slice(isAdmin ? 0 : 6).map((item) => (
              <NavLink
                key={item.path}
                to={resolvePath(item)}
                end={item.end}
                className={({ isActive }) =>
                  cn("eh-rail-link", isActive && "is-active")
                }
              >
                <Icon name={item.icon} size={18} />
                <span>{item.label}</span>
              </NavLink>
            ))}
          </div>
        </nav>

        <div className="eh-rail-foot">
          {!isAdmin ? (
            <MemberSwitcher
              members={members}
              currentId={currentMemberId}
              onSelect={switchMember}
            />
          ) : null}
          <div className="flex items-center gap-2 px-1">
            <MemberAvatar name={user?.displayName ?? user?.username ?? "·"} size={28} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm text-text">
                {user?.displayName ?? user?.username}
              </p>
              <p className="text-2xs text-text-3">{isAdmin ? "管理员" : "家庭账号"}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            disabled={signingOut}
            className="eh-rail-signout"
          >
            <Icon name="logout" size={16} />
            {signingOut ? "退出中…" : "退出登录"}
          </button>
        </div>
      </aside>

      <div className="eh-work">
        <header className={cn("eh-topbar", stuck && "is-stuck")}>
          <Link to={isAdmin ? "/admin/indicators" : "/"} className="eh-mobile-only" aria-label="EggHealth 首页">
            <img src={logoEgg} alt="" className="h-9 w-9 rounded-full border border-line bg-paper p-0.5" />
          </Link>
          <div className="eh-topbar-title">
            <p className="eyebrow">
              {parent} / {title}
            </p>
            <h1>{title}</h1>
          </div>
          <div className="eh-topbar-tools">
            {!isAdmin && currentMember ? (
              <Link
                to="/members"
                className="eh-member-chip"
                aria-label={`当前成员 ${currentMember.name}，打开家庭成员`}
              >
                <MemberAvatar name={currentMember.name} size={28} />
                <span className="eh-member-chip-name">{currentMember.name}</span>
                <Icon name="chevron" size={14} />
              </Link>
            ) : null}
            <button
              type="button"
              onClick={handleLogout}
              className="eh-icon-btn eh-mobile-only"
              aria-label="退出登录"
            >
              <Icon name="logout" size={18} />
            </button>
          </div>
        </header>

        <main className="eh-main">
          <div
            key={location.pathname}
            className="eh-view"
            data-enter="paper"
          >
            <Outlet />
          </div>
        </main>
      </div>

      <nav className="eh-tabbar" aria-label="移动端主导航">
        <div className="eh-tabbar-inner">
          {mobileNav.map((item) => (
            <NavLink
              key={item.path}
              to={resolvePath(item)}
              end={item.end}
              className={({ isActive }) => cn(isActive && "is-active")}
            >
              <Icon name={item.icon} size={21} />
              {item.label}
            </NavLink>
          ))}
        </div>
      </nav>
    </div>
  );
}
