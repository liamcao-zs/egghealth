# Android 用户端构建与联调（Capacitor）

> 更新：2026-11-17
> 目标：Android 用户端 APK；Windows 上的 FastAPI/SQLite 作为后端。
> 状态：**Capacitor 工程已生成；JDK 21、Android SDK 35、Build-Tools 35.0.0 已安装；debug APK 已构建；已在 Android 15 x86_64 模拟器安装、登录并浏览概览/报告/风险/计划。**

---

## 1. 已完成的工程配置

- 前端：`frontend/`
- Capacitor 配置：[frontend/capacitor.config.ts](frontend/capacitor.config.ts)
  - `appId`: `com.egghealth.app`
  - `appName`: `EggHealth`
  - `webDir`: `dist`
  - `androidScheme: "http"`、`cleartext: true`
- Android 工程：[frontend/android/](frontend/android/)
- 依赖：`@capacitor/core@7.6.x`、`@capacitor/cli@7.6.x`、`@capacitor/android@7.6.x`
- 登录页在原生壳中显示“服务器地址”输入框；Web 端不显示。
- API 请求地址支持运行时覆盖：`frontend/src/lib/server-config.ts`。

### 后端地址规则

| 场景 | 地址 |
|---|---|
| Android 模拟器 | `http://10.0.2.2:8080/api/v1` |
| Android 真机（同一 Wi-Fi） | `http://<Windows电脑局域网IP>:8080/api/v1` |
| Windows 浏览器 / 管理 EXE | 同源 `/api/v1` 或 `http://127.0.0.1:8080/api/v1` |

> 手机与电脑必须在同一局域网；Windows 防火墙放行 TCP 8080；后端必须监听 `0.0.0.0`，不能只监听 `127.0.0.1`。

---

## 2. 当前机器状态

| 工具 | 状态 |
|---|---|
| JDK 21 | 已安装：`C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot` |
| Java 命令 | 当前 shell 的 PATH 里可能还没有；构建时设置 `JAVA_HOME` |
| Android SDK 35 | 已安装：`C:\Users\c\AppData\Local\Android\Sdk` |
| Build-Tools 35.0.0 / Platform-Tools | 已安装 |
| APK | **已生成 debug**：`release/EggHealth-1.0-debug.apk`（约 5.4MB） |

### 已执行的安装方式

使用 Android command-line tools + SDK Manager 完成安装。下面保留 Android Studio 方式作为备选：

1. 安装 Android Studio。
2. SDK Manager 安装：
   - Android SDK Platform 35（或 Capacitor 7 模板要求的版本）
   - Android SDK Build-Tools 35.0.0
   - Android SDK Platform-Tools
   - Android SDK Command-line Tools
3. 设置：
   ```powershell
   $env:JAVA_HOME="C:\Program Files\Eclipse Adoptium\jdk-21.0.13.9-hotspot"
   $env:ANDROID_HOME="$env:LOCALAPPDATA\Android\Sdk"
   $env:Path="$env:JAVA_HOME\bin;$env:ANDROID_HOME\platform-tools;$env:Path"
   ```
4. 接受 license：
   ```powershell
   sdkmanager --licenses
   ```

也可以只用 command-line tools 安装，不必启动 Android Studio GUI。

---

## 3. 构建 APK

```powershell
cd F:\RJGCkeshe\frontend

# 1) 构建 React 静态文件
npm install
npm run build

# 2) 同步到 Android 工程（会生成 assets/public，已 gitignore）
npx cap sync android

# 3) 编译 debug APK
cd android
.\gradlew.bat assembleDebug

# 或使用 package.json 快捷命令：
# npm run cap:sync
# npm run android:debug
```

产物：

```text
frontend/android/app/build/outputs/apk/debug/app-debug.apk
```

> 该 APK 是 debug 版，仅课程演示；不要用于公开分发。正式发布需要签名，课程 P0 不要求。

### 如果 Gradle 找不到 Java

在 `frontend/android/local.properties` 写入 SDK 路径：

```properties
sdk.dir=C\:\\Users\\c\\AppData\\Local\\Android\\Sdk
```

如果仍找不到 JDK，在 `frontend/android/gradle.properties` 增加：

```properties
org.gradle.java.home=C\:\\Program Files\\Eclipse Adoptium\\jdk-21.0.13.9-hotspot
```

---

## 4. Android 明文 HTTP 配置（已完成）

课程演示使用 HTTP 局域网 API，`AndroidManifest.xml` 已加入：

```xml
<application
    android:usesCleartextTraffic="true"
    ... >
```

文件：[frontend/android/app/src/main/AndroidManifest.xml](frontend/android/app/src/main/AndroidManifest.xml)

> 已构建 APK 的 manifest 已验证 `android:usesCleartextTraffic=true`。只允许内网 HTTP 演示；不要用于公网生产。

---

## 5. 启动后端并联调

### Windows 上启动后端

```powershell
cd F:\RJGCkeshe
.\.venv\Scripts\Activate.ps1
uvicorn app.main:app --host 0.0.0.0 --port 8080
```

- 本机浏览器：`http://127.0.0.1:8080`
- 手机/模拟器：`http://<电脑IP>:8080`
- 账号：`demo / Demo@2026`、`admin / Admin@2026`
- 健康检查：`/api/v1/health`

### 网络地址

```powershell
ipconfig
# 找 IPv4，例如 192.168.1.23
```

Android 登录页填写：

```text
http://192.168.1.23:8080/api/v1
```

模拟器可保留默认：

```text
http://10.0.2.2:8080/api/v1
```

### CORS

后端已允许：

```text
http://localhost
https://localhost
capacitor://localhost
http://localhost:5173
```

不需要改成 `*`。

---

## 6. 安卓实时预览（live-reload）

用途：改前端后手机端秒级刷新，不必每次 `build + sync + assembleDebug`。

前提：手机与电脑同一 Wi-Fi；后端监听 `0.0.0.0:8080`；防火墙放行 `node.exe` 的 TCP 5173。

```powershell
# 1) 终端 A：启动后端
.\.venv\Scripts\uvicorn app.main:app --host 0.0.0.0 --port 8080

# 2) 终端 B：启动 Vite（vite.config.ts 已设 host: true）
cd F:\RJGCkeshe\frontend
npm run dev
# 记下 Network 地址，例如 http://192.168.1.10:5173

# 3) 终端 C：把 WebView 指向 Vite 后安装到手机
$env:CAP_DEV_URL="http://192.168.1.10:5173"
npx cap run android
```

说明：

- 设置 `CAP_DEV_URL` 后 `capacitor.config.ts` 会把 `server.url` 指向该地址，App 直接跑 Vite 页面；
  不设置则仍加载 `dist` 静态包（正式演示方式）。
- API 走同源 `/api/v1`：Vite 开发服务器把 `/api` 代理到电脑的 `localhost:8080`，
  因此手机端不受后端 CORS 限制（`server-config.ts` 已在非 localhost 来源时返回相对路径）。
- 只想在手机上看静态原型（不接后端）：`$env:CAP_DEV_URL="http://192.168.1.10:5173/paper-prototype/"`。
- 改完正式构建前先清掉该环境变量，再 `npm run build && npx cap sync android`。

---

## 7. 验收清单

- [x] `npx cap sync android` 成功
- [x] `assembleDebug` 成功
- [x] 模拟器安装 app-debug.apk
- [x] 登录页可填写服务器地址（默认 `10.0.2.2`）
- [x] demo 登录成功
- [x] 概览、报告、风险、计划可打开（模拟器实测）
- [ ] 拍照/文件上传在模拟器实测（后端 OCR 已单独验证）
- [ ] 真机同一局域网 + 8080 可访问（需接手机）
- [x] 手机视口 390×844 不破版
- [x] 无明文 token/数据日志
- [ ] 断开后端时有错误提示和下一步（手工/录屏兜底）

> 模拟器环境：Android 15（API 35）Google APIs x86_64；`adb install`、`am start`、CDP 截图均通过。`adb screencap` 的顶部偶发叠影是模拟器合成层残留，WebView 内容截图（CDP）正常。

---

## 8. 风险与限制

- **模拟器已验证，真机未接**：登录、概览、报告、风险、计划通过；真机网络、相机、PDF 选择仍需在手机复测。
- Gradle wrapper 已切换为腾讯镜像 `gradle-8.11.1-bin.zip`（官方源在本机下载中断）。
- **HTTP 明文**：只适合课程局域网演示；公网必须 HTTPS。
- **Capacitor 7 + JDK 21**：版本匹配需在 SDK 安装后实际构建确认。
- **OCR 真机**：后端 PaddleOCR 已在本机 A/B/C 验证；Android 端只负责上传和轮询，不本地跑模型。
- **管理员不应在 Android 用户端操作后台**：Android 只面向 USER；Windows 后台单独交付。
