---
title: 改过之后怎么升级
description: 取得 HotHR 的最新状态，又保留自己的改动：先在自己的电脑上试，再更新服务器。
---

你改过 HotHR，比如照着[第一处改动](/zh-Hans/docs/make/first-change)做过，现在想更新到最新状态，又不丢掉自己的改动。两边的代码由 Git 合并。合并之后你的规则是否仍然有效，要先在自己的电脑上查清楚，再动服务器。

## 1. 把改动放在自己的分支上

用一个分支（这里叫 `company`）放你的全部改动，每处改动一个提交；`main` 保持我们发布的样子。先把还没有提交的改动提交好，然后在自己电脑上的 `hothr` 目录里：

```bash
git switch -c company main
git merge cost-center            # 每个有你的改动的分支
git branch -f main origin/main   # 你在 main 上的提交，现在已经在 company 上
```

再把这个分支放进你们自己的仓库：新建一个空仓库，你的电脑和服务器都要能读取它。这里给它取名 `own`：

```bash
git remote add own https://github.com/your-company/hothr.git   # 换成你们的地址
git push -u own company
```

**你是直接在服务器上改的？** 那就从服务器开始，以用户 `hothr` 的身份在 `/opt/hothr/app` 里操作：`git switch -c company`，提交，`git branch -f main origin/main`，再执行上面两条带 `own` 的命令。然后在你的电脑上同样添加 `own`，再执行 `git fetch own` 和 `git switch company`。

## 2. 给自己的每条规则写一个测试

Git 不知道你的规则是做什么用的，我们的测试也不知道。下面的测试对应这样一条规则：1,000 及以上的费用必须填写成本中心。它是一个新文件 `test/company-cost-center.test.ts`：

```ts
import { expect, it } from 'vitest';
import { hothrStack, signUpPerson } from './helpers/verify-stack';

it('an expense of 1,000 needs a cost center', async () => {
  const hothr = await hothrStack();
  const { token } = await signUpPerson(hothr, 'ann@company.test', { positions: ['hr_employee'] });
  const save = async (values: object) =>
    (await hothr.apiAs(token, 'POST', '/data/hr_expense', { name: 'Hotel', category: 'lodging', expense_date: '2026-11-02', ...values })).status;

  expect(await save({ amount: 1000 })).toBe(400); // 被拒绝
  expect(await save({ amount: 1000, cost_center: 'C-7' })).toBe(201); // 已保存
}, 180_000);
```

`pnpm vitest run test/company-cost-center.test.ts` 只运行这一个测试。把它提交到 `company`。

## 3. 先在自己的电脑上更新

先记下更新之前就不通过的测试。像上面这样限制更严的规则，也会拒绝我们一些测试里填的内容：

```bash
git switch company
pnpm verify > ../before.txt 2>&1
```

然后取得最新状态：

```bash
git fetch origin
git merge origin/main
```

最后显示 *Automatic merge failed* 吗？说明你和这次更新改了同一个地方，常见的情况是两边都在那里加了内容。打开它列出的每个文件，两边的内容都留下，删掉带 `<<<<<<<`、`=======` 和 `>>>>>>>` 的行，再看看两段之间是不是少了一个结尾的 `},`。`git merge --abort` 可以回到合并之前。

```bash
pnpm install --frozen-lockfile
pnpm validate    # 有错误时，会写明文件和行号
```

没有错误之后，如果刚才合并失败过，用 `git add src` 和 `git commit --no-edit` 完成合并。然后运行全部检查：

```bash
pnpm verify > ../after.txt 2>&1
tail -n 20 ../after.txt
comm -13 <(grep ' FAIL ' ../before.txt | sort -u) <(grep ' FAIL ' ../after.txt | sort -u)
```

第二条命令必须显示测试的数量；没有的话，说明前面有错误，`pnpm verify` 没有运行到测试。第三条命令列出以前没有失败、现在失败的测试。每一个都是一个问题：

- **是你的规则拒绝了测试里填的内容吗？** 那么这个测试不适合你们公司。改掉它填的内容，或者记下来，下次不必再查。
- **是这次更新让你的规则失效了吗？** 你自己的测试会回答。

## 4. 没有合并冲突，不等于没有矛盾

⚠️ 凡是你自己改过的地方，都要看看更新说明里有没有提到。合并之后，下面的命令会列出这些说明，每个改动一个文件，内容是英文：

```bash
git diff --name-only --diff-filter=A ORIG_HEAD HEAD -- .changeset
```

我们试过一个例子：一家公司在代码里把“从多少金额起由财务审批”从 2,000 改成了 5,000，后来的一次更新把这个金额做成了设置。Git 在这里没有发现冲突，而 3,000 的报销单又送到了财务那里。

**HotHR 已经有了对应的设置，就撤回自己的改动，改用设置。** 第一条命令列出你自己的提交，第二条撤回其中一个：

```bash
git log --oneline --no-merges origin/main..company
git revert --no-edit 1a2b3c4   # 要撤回的那一个
```

服务器更新之后，由管理员填写这个值：在这个例子里，是在**人事**应用的**人事设置**里，把**财务审批起点**设为 5,000。更新之前已经提交、还在等待审批的报销单，仍然从 2,000 起送到财务。

又改了什么的话，请再运行一次 `pnpm verify`，并用 `pnpm dev` 在 HotHR 里看看你的改动。然后：

```bash
git push own company
```

## 5. 更新服务器

按照[更新](/zh-Hans/docs/run/update)一步步做，包括备份。只有第 4 步的第一段命令换成下面这一段，因为服务器要取得的是你的分支，而不是 `main`：

```bash
cd app
git remote add own https://github.com/your-company/hothr.git   # 只在第一次
git fetch own
git switch company
git pull --ff-only
pnpm install --frozen-lockfile
pnpm build
```

最后也试一试你自己的规则：填一笔它应当拒绝的费用。

从现在起，备份对应的是你自己的提交。要在另一台机器上[恢复](/zh-Hans/docs/run/backup#恢复)，请在那里克隆你们自己的仓库，而不是我们的。

## 还没有试过的

- 在屏幕上用 Studio 做的改动
- 一次跨越几个月的更新，或者换到平台 ObjectStack 的另一个版本
- HotHR 后来加了一个与你的字段同名的字段。用公司名开头的名字，比如 `acme_cost_center`，可以避免。

别人会通过网络使用你改过的 HotHR？请先看[许可证有什么要求](/zh-Hans/docs/change)。
