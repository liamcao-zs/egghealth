// Minimal Edge/CDP smoke test. It does NOT replace the manual interaction checklist.
// Requires Node 22+ (global WebSocket), Edge, and a locally running app on :8080.
import { spawn } from "node:child_process";
import { mkdir, writeFile } from "node:fs/promises";
import os from "node:os";
import path from "node:path";

const EDGE = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe";
const APP = "http://localhost:8080";
const PORT = 9222;
const OUT = path.resolve("qa-screenshots");
const profile = path.join(os.tmpdir(), `healthtrace-edge-${Date.now()}`);
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

async function endpoint() {
  for (let i = 0; i < 60; i += 1) {
    try {
      const response = await fetch(`http://127.0.0.1:${PORT}/json/list`);
      if (response.ok) return await response.json();
    } catch {
      // Edge is still starting.
    }
    await sleep(250);
  }
  throw new Error("Edge DevTools endpoint did not start");
}

async function main() {
  await mkdir(OUT, { recursive: true });
  const edge = spawn(
    EDGE,
    [
      `--remote-debugging-port=${PORT}`,
      "--remote-allow-origins=*",
      `--user-data-dir=${profile}`,
      "--headless=new",
      "--disable-gpu",
      "--no-first-run",
      "--no-default-browser-check",
      "--window-size=1280,900",
      "about:blank",
    ],
    { stdio: "ignore" },
  );

  let ws;
  try {
    const targets = await endpoint();
    const page = targets.find((target) => target.type === "page");
    assert(page, "No Edge page target");
    ws = new WebSocket(page.webSocketDebuggerUrl);
    await new Promise((resolve, reject) => {
      ws.addEventListener("open", resolve, { once: true });
      ws.addEventListener("error", reject, { once: true });
    });

    let nextId = 1;
    const pending = new Map();
    const events = new Map();
    const exceptions = [];
    ws.addEventListener("message", (message) => {
      const payload = JSON.parse(message.data);
      if (payload.id) {
        const entry = pending.get(payload.id);
        if (!entry) return;
        pending.delete(payload.id);
        if (payload.error) entry.reject(new Error(payload.error.message));
        else entry.resolve(payload.result);
        return;
      }
      if (payload.method === "Runtime.exceptionThrown") {
        const details = payload.params.exceptionDetails;
        exceptions.push(
          details?.exception?.description ??
            details?.text ??
            "unknown exception",
        );
      }
      const listeners = events.get(payload.method);
      if (listeners?.length) {
        for (const listener of listeners.splice(0)) listener(payload.params);
      }
    });

    const send = (method, params = {}) =>
      new Promise((resolve, reject) => {
        const id = nextId++;
        const timer = setTimeout(() => {
          pending.delete(id);
          reject(new Error(`${method} timed out`));
        }, 15000);
        pending.set(id, {
          resolve: (value) => {
            clearTimeout(timer);
            resolve(value);
          },
          reject: (error) => {
            clearTimeout(timer);
            reject(error);
          },
        });
        ws.send(JSON.stringify({ id, method, params }));
      });
    const waitEvent = (method, timeout = 8000) =>
      new Promise((resolve, reject) => {
        const timer = setTimeout(() => reject(new Error(`${method} timeout`)), timeout);
        const listener = (params) => {
          clearTimeout(timer);
          resolve(params);
        };
        const list = events.get(method) ?? [];
        list.push(listener);
        events.set(method, list);
      });
    const evaluate = async (expression) => {
      const result = await send("Runtime.evaluate", {
        expression,
        awaitPromise: true,
        returnByValue: true,
      });
      return result.result?.value;
    };
    const navigate = async (url, settle = 1800) => {
      const loaded = waitEvent("Page.loadEventFired").catch(() => null);
      await send("Page.navigate", { url });
      await loaded;
      await sleep(settle);
    };
    const viewport = async (width, height, mobile) => {
      await send("Emulation.setDeviceMetricsOverride", {
        width,
        height,
        deviceScaleFactor: 1,
        mobile,
      });
    };
    const screenshot = async (name) => {
      await send("Page.bringToFront").catch(() => undefined);
      let result;
      try {
        result = await send("Page.captureScreenshot", { format: "png" });
      } catch {
        // Headless Edge occasionally drops the surface capture on long runs.
        await sleep(500);
        result = await send("Page.captureScreenshot", {
          format: "png",
          fromSurface: false,
        });
      }
      await writeFile(path.join(OUT, `${name}.png`), Buffer.from(result.data, "base64"));
    };
    const bodyText = async () => (await evaluate("document.body.innerText")) ?? "";
    const checks = [];
    const check = async (name, expected, text) => {
      const ok = expected.every((item) => text.includes(item));
      checks.push({ name, expected, ok });
      assert(ok, `${name} missing: ${expected.filter((item) => !text.includes(item)).join(", ")}`);
    };

    await send("Page.enable");
    await send("Runtime.enable");
    await send("Network.enable");
    await send("Log.enable");

    console.log("browser-smoke: CDP connected");
    await viewport(1280, 900, false);
    await navigate(`${APP}/login`);
    await check("desktop login", ["EggHealth", "登录", "用户名"], await bodyText());
    await screenshot("desktop-01-login");

    const loginResponse = await fetch(`${APP}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "demo", password: "Demo@2026" }),
    });
    assert(loginResponse.ok, "demo login failed");
    const session = await loginResponse.json();

    await evaluate(`sessionStorage.setItem("healthtrace_token", ${JSON.stringify(session.accessToken)});
      sessionStorage.setItem("healthtrace_user", ${JSON.stringify(JSON.stringify(session.user))});`);
    const membersResponse = await fetch(`${APP}/api/v1/members`, {
      headers: { Authorization: `Bearer ${session.accessToken}` },
    });
    assert(membersResponse.ok, "members request failed");
    const members = await membersResponse.json();
    const memberId = members.items[0].id;

    const pages = [
      ["desktop-02-overview", "/", ["概览", "最新报告", "最新风险"]],
      ["desktop-03-members", "/members", ["家庭档案", "陈默", "家庭横向对比"]],
      ["desktop-04-reports", `/members/${memberId}/reports`, ["报告", "2026-10-12"]],
      ["desktop-05-trends", `/members/${memberId}/trends`, ["指标趋势", "空腹血糖", "参考区间"]],
      ["desktop-06-risk", `/members/${memberId}/risk`, ["风险分级", "复查", "查看判定依据"]],
      ["desktop-07-plan", `/members/${memberId}/plan`, ["健康计划", "注意事项"]],
      ["desktop-08-knowledge", "/knowledge", ["科普知识", "甘油三酯"]],
    ];
    for (const [name, route, expected] of pages) {
      console.log(`browser-smoke: ${name}`);
      await navigate(`${APP}${route}`, name.includes("trends") ? 2500 : 1800);
      await check(name, expected, await bodyText());
      await screenshot(name);
    }

    await viewport(375, 812, true);
    await evaluate("sessionStorage.clear()");
    await navigate(`${APP}/login`);
    await check("mobile-01-login", ["EggHealth", "登录"], await bodyText());
    await screenshot("mobile-01-login");
    await evaluate(`sessionStorage.setItem("healthtrace_token", ${JSON.stringify(session.accessToken)});
      sessionStorage.setItem("healthtrace_user", ${JSON.stringify(JSON.stringify(session.user))});`);
    for (const [name, route, expected] of [
      ["mobile-02-overview", "/", ["概览", "EggHealth"]],
      ["mobile-03-risk", `/members/${memberId}/risk`, ["风险分级"]],
      ["mobile-04-plan", `/members/${memberId}/plan`, ["健康计划"]],
    ]) {
      await navigate(`${APP}${route}`, 1800);
      await check(name, expected, await bodyText());
      await screenshot(name);
    }

    await viewport(1280, 900, false);
    const adminResponse = await fetch(`${APP}/api/v1/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: "admin", password: "Admin@2026" }),
    });
    assert(adminResponse.ok, "admin login failed");
    const adminSession = await adminResponse.json();
    await evaluate(`sessionStorage.setItem("healthtrace_token", ${JSON.stringify(adminSession.accessToken)});
      sessionStorage.setItem("healthtrace_user", ${JSON.stringify(JSON.stringify(adminSession.user))});`);
    await navigate(`${APP}/admin/indicators`, 1800);
    await check("desktop-09-admin-indicators", ["指标库", "空腹血糖"], await bodyText());
    await screenshot("desktop-09-admin-indicators");
    await navigate(`${APP}/knowledge`);
    await check("admin cannot read knowledge as user", ["没有访问权限"], await bodyText());

    const report = {
      mode: "Edge headless + CDP page-load smoke; not a full interaction E2E",
      executedAt: new Date().toISOString(),
      app: APP,
      checks,
      exceptions,
      screenshots: OUT,
      note: "Login interaction was exercised via API/session injection, not by typing the form. Use MANUAL_QA_CHECKLIST.md for full click-through.",
    };
    await writeFile(path.join(OUT, "browser-smoke.json"), JSON.stringify(report, null, 2));
    console.log(JSON.stringify(report, null, 2));
    // Browser.close often closes the socket without a response; do not await it.
    ws.send(JSON.stringify({ id: nextId++, method: "Browser.close" }));
    await sleep(500);
  } finally {
    ws?.close();
    edge.kill();
    await sleep(300);
  }
}

main().catch((error) => {
  console.error(error.stack ?? error.message);
  process.exitCode = 1;
});
