# Android 交付 Agent 提示词

> 复制本文件给 Android 构建 Agent。项目根：`F:\RJGCkeshe`。

## 背景

HealthTrace Lite 是软件工程课程设计。老师已确认用户端必须是安卓；采用 Capacitor 7 包现有 React，用户端与 Windows 后台、FastAPI/SQLite 后端共用。现有 Capacitor 工程、JDK 21、Android SDK 35 均已就绪，debug APK 已构建；仍需真机/模拟器安装与局域网联调。

## 先读

- `PROJECT_STRUCTURE.md`
- `ANDROID_BUILD.md`
- `NIGHT_RUN_REPORT.md`
- `CLAUDE.md`
- `frontend/capacitor.config.ts`
- `frontend/src/lib/server-config.ts`
- `frontend/src/pages/login-page.tsx`
- `app/main.py` 的 CORS

## 责任边界

只做：
- Android SDK/JDK 环境配置；
- Capacitor 同步/Android manifest/网络配置；
- `assembleDebug`、模拟器/真机安装；
- 登录服务器地址与局域网联调。

不做：
- 重写后端/规则/加密；
- 改 React 业务逻辑；
- 引入第二个 OCR 引擎；
- 伪造 APK 或真机结果；
- 改 `docs/`、PDF、`题目8.txt`、`前端提示词.txt`。

## 任务

1. 检查 JDK 21：`C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot`。
2. 检查 Android SDK 35 / build-tools 35.0.0：`C:\Users\c\AppData\Local\Android\Sdk`；设置 `JAVA_HOME`、`ANDROID_HOME`。
3. 检查 `AndroidManifest.xml` 已包含 `android:usesCleartextTraffic="true"`（仅内网 HTTP 演示）。
4. 保持 `frontend/capacitor.config.ts`：`appId=com.healthtrace.app`、`appName=康迹`、`androidScheme=http`、`cleartext=true`。
5. 执行：
   ```powershell
   cd F:\RJGCkeshe\frontend
   npm install
   npm run build
   npx cap sync android
   cd android
   .\gradlew.bat assembleDebug
   ```
6. 启动后端：
   ```powershell
   cd F:\RJGCkeshe
   .\.venv\Scripts\Activate.ps1
   uvicorn app.main:app --host 0.0.0.0 --port 8080
   ```
7. 模拟器地址 `http://10.0.2.2:8080/api/v1`；真机地址 `http://<电脑局域网IP>:8080/api/v1`。确认防火墙放行 8080。
8. 在模拟器/真机安装 APK，实际测试：登录 → 成员 → 报告 → 趋势 → 风险 → 计划 → 科普；OCR 不可用时显示手工录入；无后端时错误提示。
9. 记录实际 APK 路径、设备/模拟器型号、Android 版本、每条测试结果、耗时、失败截图/日志。

## 验收

- APK 真实存在；
- 模拟器/真机可安装启动；
- demo 登录成功；
- 局域网 API 成功（不是只测本机）；
- 6 个核心页面可用；
- 失败有原因和下一步；
- 未把 Web 截图当 APK 结果；
- 未提交 APK 到 Git（交付文件单独给用户）。

## 输出

- 修改文件清单；
- SDK/JDK 版本；
- APK 路径；
- 真实测试记录；
- BLOCKED 项；
- 跳过了什么/没检查什么/风险。
