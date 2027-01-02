---
title: 更新
description: 先做备份，再把 HotHR 更新到最新状态。
---

⚠️ HotHR 目前是预览版，没有人保证更新后你的数据还在。目前还没有发布任何版本，所以更新取得的是开发中的最新状态，也就是 `main` 分支，和[安装](/zh-Hans/docs/install)时一样。

⚠️ **你改过 HotHR 的代码吗？** 请先看[改过之后怎么升级](/zh-Hans/docs/make/update-changed)。下面的命令取得的是不带你的改动的版本，或者会中途停下。

请在没有人使用 HotHR 时更新：它会停用几分钟。

1. 看看有什么新内容。下面的命令列出你上次更新之后的改动：

   ```bash
   sudo -iu hothr git -C app fetch
   sudo -iu hothr git -C app log --oneline HEAD..origin/main
   ```

   这些改动对你有什么影响、更新后要做什么，写在 [`.changeset`](https://github.com/objectstack-ai/hothr/tree/main/.changeset) 里，每个改动一个文件，内容是英文。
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

4. 取得最新状态并构建：

   ```bash
   cd app
   git checkout main
   git pull --ff-only
   pnpm install --frozen-lockfile
   pnpm build
   ```

   如果 `git pull` 停下，并显示 *Not possible to fast-forward* 或 *would be overwritten by merge*，说明这台服务器上有你自己的改动。HotHR 还是原来的状态：请按第 5 步重新启动它，再看[改过之后怎么升级](/zh-Hans/docs/make/update-changed)。

   快结束时会显示 *Build complete*。如果没有，请不要启动 HotHR，而是按下面的说明退回原来的状态。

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

如果新的状态不能用，请用备份退回原来的状态：见[在同一台机器上退回](/zh-Hans/docs/run/backup#在同一台机器上退回)。⛔ 不要在新状态已经改过的数据库上直接启动旧状态。
