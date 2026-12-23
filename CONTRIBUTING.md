# 参与 VibeLens

先按 [README](README.md) 配置 Node 22、Chrome、FFmpeg 和 ffprobe。在干净的检出目录执行 `npm ci --ignore-scripts`。Windows PowerShell 可使用 `npm.cmd`。

## 开发与提交

1. 通过 Issue 或 PR 描述要解决的问题、复现步骤和验收条件。使用合成数据，隐藏本地路径、访问链接、账号及其他隐私。
2. 从最新 main 创建短期分支，例如 `git switch -c feat/visual-diff` 或 `git switch -c fix/capture-timeout`。
3. 按功能补测试。运行 `npm test` 验证截图与编码，运行 `npm run test:lens` 验证采集与历史回看。测试在 artifacts 下创建独立目录。
4. 用 `git add -- <文件路径>` 选择相关改动，检查 `git diff --cached` 和 `git diff --cached --check`。一个提交说明一个完整意图，例如 `fix: discard late captures after pause`。
5. 有远程仓库时通过 PR 合并到 main，写明改动、验证结果与遗留风险。纯本地开发可在审核和测试后用 `git merge --ff-only 分支名` 合并。

## 版本与发布

维护者发布前同步 package.json 和 package-lock.json 的版本号，整理 CHANGELOG.md，复跑测试，再创建带说明的版本标签。公开发布前确认项目名称、开源许可、第三方依赖和提交邮箱。未经授权请勿上传用户项目或私有测试数据。
