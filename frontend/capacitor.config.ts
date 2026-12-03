import type { CapacitorConfig } from "@capacitor/cli";

/*
 * 安卓联调两种模式：
 * 1) 默认：APK 加载 dist 静态包（正式演示）；
 * 2) 实时：设置 CAP_DEV_URL 后 WebView 直接加载 Vite 开发地址，改前端手机端秒级刷新。
 *    例（PowerShell）：$env:CAP_DEV_URL="http://192.168.1.10:5173"; npx cap run android
 * shortcut: 只支持 http 局域网地址；HTTPS 自签证书要另配。
 */
const env = (
  globalThis as { process?: { env?: Record<string, string | undefined> } }
).process?.env;
const devUrl = env?.CAP_DEV_URL?.trim();

const config: CapacitorConfig = {
  appId: "com.egghealth.app",
  appName: "EggHealth",
  webDir: "dist",
  server: {
    androidScheme: "http",
    cleartext: true,
    ...(devUrl ? { url: devUrl } : {}),
  },
  android: {
    allowMixedContent: true,
    webContentsDebuggingEnabled: true,
  },
};

export default config;
