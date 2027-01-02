---
title: 在你的电脑上试用
description: 在自己的电脑上启动 HotHR，四处看看。
english: '6f7f0e9dccb0'
---

这里的步骤用来在自己的电脑上试用和开发 HotHR。

你需要 [Node.js](https://nodejs.org) 24，以及 [pnpm](https://pnpm.io) 10.15 或更高版本。

```bash
git clone https://github.com/objectstack-ai/hothr.git
cd hothr
pnpm install
pnpm dev
```

打开 `http://localhost:3000/_console/`，用开发用的管理员账号 `admin@objectos.ai` / `admin123` 登录。要试用审批，请在**系统设置**里添加几个人，给每个人分配一个岗位，例如**员工**，并为提交的人设置上级。
