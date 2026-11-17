import { zodResolver } from "@hookform/resolvers/zod";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { z } from "zod";
import { Button, Field, InlineError, Input } from "../components/ui";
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
    <main className="flex min-h-screen items-start justify-center bg-bg px-4 pt-[16vh] sm:items-center sm:pt-0">
      <section className="w-full max-w-[360px] rounded-card border border-line px-6 py-8">
        <div className="mb-7">
          <h1 className="text-xl font-medium text-text">康迹</h1>
          <p className="mt-1 text-sm text-text-2">体检报告追踪与风险提示</p>
        </div>
        <form onSubmit={onSubmit} className="space-y-4" noValidate>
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
          {native ? (
            <Field
              label="服务器地址"
              htmlFor="server-url"
              hint="Windows 后端地址，含 /api/v1。模拟器默认 10.0.2.2；真机填电脑局域网 IP。"
            >
              <Input
                id="server-url"
                type="url"
                inputMode="url"
                autoCapitalize="none"
                spellCheck={false}
                value={serverUrl}
                onChange={(event) => setServerUrl(event.target.value)}
                placeholder="http://192.168.1.10:8080/api/v1"
              />
            </Field>
          ) : null}
          <Button
            type="submit"
            variant="primary"
            loading={isSubmitting}
            className="w-full"
          >
            登录
          </Button>
        </form>
        {import.meta.env.DEV ? (
          <p className="mt-6 text-xs leading-5 text-text-3">
            演示账号：demo / Demo@2026（普通用户）
            <br />
            管理员：admin / Admin@2026（仅开发环境显示）
          </p>
        ) : null}
      </section>
    </main>
  );
}
