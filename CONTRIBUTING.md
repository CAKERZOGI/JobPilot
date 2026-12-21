# 贡献指南（Contributing）

非常欢迎你一起完善 **JobPilot**！这是作者（非计算机专业学生）的第一个开源项目，无论是一个错别字、一次新招聘网站的适配，还是 Bug 修复与功能改进，都非常感谢。

## 1. 反馈问题或新网站适配
请直接前往 [Issues](https://github.com/CAKERZOUJIE/JobPilot/issues) 选择对应模板提交：
- **Bug 反馈**：说明 JobPilot 版本号、出问题的招聘平台与具体字段，附上报错提示或脱敏截图。
- **新平台适配 / 功能建议**：说明目标招聘平台（如某家自研网申或特定 ATS 系统）以及期待的行为。

> **隐私提醒**：提交 Issue 或上传截图前，请务必遮挡姓名、手机号、邮箱、身份证号、学校、公司等个人隐私信息。

## 2. 提交 Pull Request（PR）
1. Fork 本仓库并创建新分支（如 `fix/moka-date-picker`）。
2. 完成修改后做基本校验：
   - JS 语法检查：`node --check ext/<file>.js`
   - Python 语法检查：`python -m py_compile host/<file>.py`
3. 确认未误提交本机文件（如 `host/host.json`、`host/cli.txt`、`host/start.cmd` 或任何真实网申页面与备份 JSON）。
4. 提交简洁清晰的 Commit，发起 Pull Request 并说明改动原因与验证情况。

## 3. 代码约定
- 扩展端保持原生 JS + CSS（零第三方前端框架依赖）。
- 涉及 AI 调用前须保留隐私脱敏逻辑，不引入任何开发者云端后端或数据上报。
- 涉及浅/深双主题的样式改动，请同时确认两种模式下的可读性。
