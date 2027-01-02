---
title: 修改 HotHR
description: 怎样检查一处改动，规则写在哪里。
english: '094481a971a2'
---

```bash
pnpm verify      # 校验、代码检查、翻译、类型、构建、测试
pnpm changeset   # 写明这处改动对管理员意味着什么；没有影响时用 --empty
```

[第一处改动](/zh-Hans/docs/make/first-change)从想法一直走到屏幕，[改过之后怎么升级](/zh-Hans/docs/make/update-changed)说明更新时怎样保留它，[API](/zh-Hans/docs/make/api) 用来连接其他系统。

让别人通过网络使用改过的 HotHR，就要向他们提供它的源代码：这是 AGPL-3.0 的要求，以[许可证原文](https://github.com/objectstack-ai/hothr/blob/main/LICENSE)（英文）为准。

给贡献者和 AI 编程助手的规则在 [AGENTS.md](https://github.com/objectstack-ai/hothr/blob/main/AGENTS.md)（英文）里。
