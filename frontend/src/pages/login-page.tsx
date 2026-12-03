import { zodResolver } from "@hookform/resolvers/zod";
import { useState, type CSSProperties } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button, Field, InlineError, Input } from "../components/ui";
import logoEgg from "../assets/logo-egg.png";
import nightScene from "../assets/login-night.svg";
import { ApiError } from "../lib/api";
import { getApiBase, isNativeApp, setApiBase } from "../lib/server-config";
import { useAuth } from "../app/auth-context";

const schema = z.object({
  username: z.string().trim().min(1, "请输入用户名"),
  password: z.string().min(1, "请输入密码"),
});

type LoginForm = z.infer<typeof schema>;

export function LoginPage() {
  const { user, loading, login } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const [serverError, setServerError] = useState<string | null>(null);
  const native = isNativeApp();
  const [serverUrl, setServerUrl] = useState(() => getApiBase());
  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<LoginForm>({
    resolver: zodResolver(schema),
    defaultValues: { username: "", password: "" },
  });

  if (!loading && user) {
    const redirect = params.get("redirect");
    if (redirect?.startsWith("/")) return <Navigate to={redirect} replace />;
    return <Navigate to={user.role === "ADMIN" ? "/admin/indicators" : "/"} replace />;
  }

  const onSubmit = handleSubmit(async (values) => {
    setServerError(null);
    try {
      if (native) setApiBase(serverUrl);
      const loggedIn = await login(values.username, values.password);
      const redirect = params.get("redirect");
      navigate(
        redirect?.startsWith("/")
          ? redirect
          : loggedIn.role === "ADMIN"
            ? "/admin/indicators"
            : "/",
        { replace: true },
      );
    } catch (error) {
      setServerError(
        error instanceof ApiError ? error.problem.detail : "登录失败，请稍后重试。",
      );
    }
  });

  return (
    <main className="login-page">
      <section className="login-art" aria-hidden="true">
        <img src={nightScene} alt="" />
        <div
          className="login-art-copy torn"
          style={{ "--tear": "var(--paper)" } as CSSProperties}
        >
          <p className="kicker">EggHealth · 家庭健康档案</p>
          <p className="line">
            体检报告，
            <br />
            收进一本小册子。
          </p>
        </div>
      </section>
      <div className="login-panel">
        <section
          className="login-card torn"
          style={{ "--tear": "var(--paper-raised)" } as CSSProperties}
        >
          <span className="tape" aria-hidden="true" />
          <div className="login-brand">
            <img
              src={logoEgg}
              alt=""
              aria-hidden="true"
              className="login-brand-logo"
            />
            <h1 className="font-cream login-brand-name">EggHealth</h1>
          </div>
          <form onSubmit={onSubmit} className="login-form" noValidate>
            {serverError ? <InlineError message={serverError} /> : null}
            <Field label="用户名" htmlFor="username" error={errors.username?.message}>
              <Input
                id="username"
                autoComplete="username"
                autoFocus
                aria-invalid={Boolean(errors.username)}
                {...register("username")}
              />
            </Field>
            <Field label="密码" htmlFor="password" error={errors.password?.message}>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                aria-invalid={Boolean(errors.password)}
                {...register("password")}
              />
            </Field>
            <Button
              type="submit"
              variant="primary"
              loading={isSubmitting}
              className="login-submit"
            >
              登录
            </Button>
          </form>
          {native ? (
            <details className="server-box">
              <summary>服务器地址（家庭部署）</summary>
              <div className="server-inner">
                <Input
                  id="server-url"
                  type="url"
                  inputMode="url"
                  autoCapitalize="none"
                  spellCheck={false}
                  aria-label="服务器地址"
                  value={serverUrl}
                  onChange={(event) => setServerUrl(event.target.value)}
                  placeholder="http://192.168.1.10:8080/api/v1"
                />
                <p className="server-hint">
                  Windows 后端地址，含 /api/v1。模拟器默认 10.0.2.2；真机填电脑局域网 IP。
                </p>
              </div>
            </details>
          ) : null}
          {import.meta.env.DEV ? (
            <p className="login-demo-hint">
              演示账号：demo / Demo@2026（普通用户）
              <br />
              管理员：admin / Admin@2026（仅开发环境显示）
            </p>
          ) : null}
        </section>
      </div>
    </main>
  );
}
