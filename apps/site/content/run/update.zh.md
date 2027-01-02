---
title: 更新
description: 先做备份，再把 HotHR 更新到新版本。
---

⚠️ HotHR 目前是预览版，没有人保证更新后你的数据还在。本页说明怎样从更早的版本，或者从第一个版本发布之前的状态，更新到 0.2.0，也就是本页所描述的版本。

⚠️ **你改过 HotHR 的代码吗？** 请先看[改过之后怎么升级](/zh-Hans/docs/make/update-changed)。下面的命令取得的是不带你的改动的版本，或者会中途停下。

请在没有人使用 HotHR 时更新：它会停用几分钟。

1. 看看你现在用的是哪个版本，以及有哪些版本。如果显示的不是版本号，而只是一串字母和数字，说明你用的是 0.1.0 之前的状态：

   ```bash
   sudo -iu hothr git -C app fetch --tags
   sudo -iu hothr git -C app describe --tags --always
   sudo -iu hothr git -C app tag --list 'v*' --sort=-version:refname
   ```

   每个版本有什么新内容、更新后要做什么，写在[版本说明](https://github.com/objectstack-ai/hothr/blob/main/CHANGELOG.md)（英文）里。比你的版本新的每一个版本都要看。
2. 停止 HotHR 并做一份备份。这要用到[备份和恢复](/zh-Hans/docs/run/backup)里的程序，还没有设置的话请先设置。最后一条命令必须显示 *Backup written*，并且是刚才的时间：

   ```bash
   sudo systemctl stop hothr
   sudo systemctl start hothr-backup
   sudo journalctl -u hothr-backup -n 5 --no-pager
   ```

3. 切换到 HotHR 的用户：

   ```bash
   sudo -iu hothr
   ```

4. 取得新版本并构建：

   ```bash
   cd app
   git checkout v0.2.0
   pnpm install --frozen-lockfile
   pnpm build
   ```

   如果 `git checkout` 停下，并显示 *would be overwritten by checkout*，说明这台服务器上有你自己的改动。HotHR 还是原来的状态：请按第 5 步重新启动它，再看[改过之后怎么升级](/zh-Hans/docs/make/update-changed)。如果它列出了前面带 `M` 的文件，也是这样，但要先用 `git checkout -` 退回去。

   快结束时会显示 *Build complete*。如果没有，请不要启动 HotHR，而是按下面的说明退回原来的版本。

   如果你是在 2027 年 1 月 3 日之前安装的，设置里还缺一行，它让[每一步有两秒](/zh-Hans/docs/install)。下面的命令会补上这一行；已经有的话，什么也不会改：

   ```bash
   grep -q '^OS_SANDBOX_HOOK_TIMEOUT_MS=' .env || printf '\nOS_SANDBOX_HOOK_TIMEOUT_MS=2000\n' >> .env
   ```
5. 启动：

   ```bash
   exit
   ```

   ```bash
   sudo systemctl start hothr
   ```

6. 大约十几秒后登录，看一张报销单，再打开其中一笔费用的票据。

**0.2.0 新增了休假。** 更新后菜单里就有，但要等管理员建好[工作日历](/zh-Hans/docs/leave/calendar)、人事[发放天数](/zh-Hans/docs/leave/for-hr)之后才能使用。申请休假的人必须有员工档案。全部步骤见[版本说明](https://github.com/objectstack-ai/hothr/blob/main/CHANGELOG.md)（英文）。

如果新版本不能用，请用备份退回原来的版本：见[在同一台机器上退回](/zh-Hans/docs/run/backup#在同一台机器上退回)。⛔ 不要在新版本已经改过的数据库上直接启动旧版本。
