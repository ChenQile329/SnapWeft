# VibeLens · 本地网页开发时间线

[版本记录](CHANGELOG.md) · [贡献指南](CONTRIBUTING.md)

## 开始体验

在 VibeLens 目录运行。首次安装使用 Node 22.23.2、Chrome 和 `npm.cmd ci --ignore-scripts`。当前工作区已安装依赖。Node 22 的 SQLite 实验性警告不影响本次测试。

1. 运行 `npm.cmd run demo`，在浏览器打开终端输出的完整私有链接。链接含访问凭据，不要分享。
2. 点击「预览页面」并检查右上角头像遮罩，点击「确认并开始记录」。此前不会写入预览图片。
3. 回到终端输入 2 并回车，等时间线出现新快照，再依次尝试 3、4、5。演示会改写专用的 artifacts/demo/board/index.html，历史保存在 artifacts/demo/data。端口 4174 需要空闲。
4. 选择左侧缩略图或按左右键回看，点「最新」恢复跟随。按「暂停」停止采集，「恢复」会保存一张基线。「立即捕获」允许保留相同画面。输入 q 回车退出演示。

## 连接本地开发项目

先自行启动可信的本地测试站点，再在 VibeLens 目录执行以下命令，替换目录和地址。可选参数 --mask 指定一个必须唯一命中且可见的 CSS 选择器。

```powershell
npm.cmd run lens -- --root "D:\项目\我的看板" --url "http://127.0.0.1:5173/"
npm.cmd run lens -- --root "D:\项目\我的看板" --url "http://localhost:5173/dashboard" --mask ".user-avatar"
```

每次启动使用终端显示的新链接，Ctrl+C 停止，关标签页不会停止。只支持单个本机页面，不带查询参数、锚点或跳转。采集使用全新浏览器上下文，不继承登录状态，固定 1280×720，只加载同源资源，阻止 WebSocket。动态应用、外部字体、跨端口 API 或依赖热更新连接的站点可能无法正确呈现。工具会重复访问页面，请勿连接真实敏感数据或有副作用的站点。遮罩只能保护指定区域，不能替代数据脱敏。

保存源码后静默约 1.2 秒触发采集。忽略隐藏路径和常见构建目录，稳定后保存，画面近似相同会补拍一次再跳过。画面不稳定、遮罩失效或服务不可达时自动暂停，排除故障后手动恢复。每 850ms 刷新列表状态，每次加载 40 张，可查看更早记录。

实用模式默认把图片、缩略图、时间和采集原因放在 %LOCALAPPDATA%/VibeLens/projects 下的 SQLite 数据库，具体位置显示在页脚。相同根目录、完整网址和遮罩才显示同一历史。单项目上限约 1 GB，关闭程序后可自行备份归档。存储未加密，不保存源码，快照不能恢复文件。项目控制台目前仅支持回看，尚未接入下方的短片导出。

## 自动验收

`npm.cmd run test:lens` 单独创建含空格与中文路径的临时样例，自动验证未授权访问、预览、20 次连续写入、重复帧、手动捕获、暂停恢复、遮罩像素、遮罩失效、重启与历史回看。运行产物位于 artifacts 下。该测试使用本机 Chrome。

## D1–D2 独立短片技术验证

用合成课程看板验证“网页 → 快照 → 可交互对比页和短片”。当前版本仅供本地验证。无需 API Key、账号或额外业务站点。

## 运行

在 VibeLens 目录打开 PowerShell。当前验证环境为 Windows、Node 22.23.2、npm 10.9.8、Chrome 159、FFmpeg 与 ffprobe 7.1.1。需要可用的 libx264、xfade 和 ssim。首次安装依赖需要联网。

```powershell
npm.cmd ci --ignore-scripts
npm.cmd test
```

已安装依赖时只运行第二条。测试会编译 TypeScript，在随机回环端口启动样例，用 Playwright 创建独立的无头浏览器并逐一访问五种状态，完成后关闭浏览器和服务器。默认使用已安装的 Google Chrome。若改用 Edge，先执行 `$env:VIBELENS_BROWSER = 'msedge'`，再跑测试。Edge 尚未验证。

打开终端输出的 `artifacts/技术验证 样例/run-xxxxxx/index.html`，拖动分割线或用方向键调节，点击“播放 6 秒短片”查看视频。保留同目录下的五张 PNG、comparison.mp4 和 report.json。每次运行创建新目录。产物、编译输出和 node_modules 不入库。

## 手动检查样例

运行 `npm.cmd start` 后访问 http://127.0.0.1:4173/ ，底部切换空白、列表、侧栏遮挡、修复、深色。在桌面宽度的遮挡状态，右侧计划栏会刻意覆盖新建按钮。修复状态下按钮可点击，会打开演示提示。按 Ctrl+C 停止。

## 验证与失败处理

- src/server.ts 只服务指定样例和样式。src/verify.ts 检查卡片数量、侧栏、按钮中心实际命中对象、修复后的点击和截图尺寸。视频前三分之一展示遮挡，随后两秒从右向左擦除，最后两秒展示修复。
- ffprobe 解码计数，核对 H.264、yuv420p、1280×720、30 fps、180 帧和 6 秒。FFmpeg 在第 1 秒、第 5 秒将画面与对应 PNG 对比，要求 SSIM 大于 0.97。SSIM 用于检查编码还原程度，不能衡量修复是否正确。
- 仅成功时打印 PASS 并写入 report.json。失败退出码非零，保留截图和可能存在的 partial 文件。浏览器未找到时先确认 Chrome 安装；编码失败时运行 `ffmpeg -version`、`ffprobe -version`、`ffmpeg -encoders` 检查 PATH 和 libx264。若手动运行提示 4173 被占用，可先单独运行使用随机端口的测试。
- 本地对比页需要能播放 H.264 的浏览器。复制时带上整个运行目录。没有读取个人浏览器配置、连接业务站或发布产物的步骤。

## 本次记录

初始化使用 git init -b main、npm.cmd init -y、npm.cmd install 安装 Playwright、TypeScript 与 Node 类型，随后用 npm.cmd test 完整执行两次。两次均通过，图像尺寸、视频参数及 SSIM 一致。第二次生成了附带交互页的 run-XrVzy8。另用独立 Playwright 会话确认本地文件页的方向键可调节分隔比例、视频可播放并可切回对比。

上述短片脚本独立使用合成样例，不用于存放个人数据。其他系统和真实业务站点尚未实测。
