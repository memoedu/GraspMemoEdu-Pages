# GraspMemoEdu 发布仓库

- 遵守 CONTRIBUTING.md。业务源码在 memoedu/GraspMemoEdu，使用其导出及发布检查；本仓库只接收经验证的静态产物。
- 保留 restore.html、origin-transfer.js 和旧域名兼容入口；不得清除浏览器身份或重置服务器学习进度。
- 禁止上传课程私密正文、答案、数据库、邀请码、Cookie、凭据和个人运行配置。仓库 Admin 不等于服务器访问权。

## 合并前验证

向 `main` 的改动通过 PR 提交。从候选文件启动隔离 HTTP 服务，运行 `.github/ci/test_pages.cjs` 核对公开配置、同版资产和入口页面。 仅在当前候选提交的 GitHub Actions 检查 `pr-gate` 成功、没有冲突或有效的变更请求时合并。更新候选提交后重新验证。
