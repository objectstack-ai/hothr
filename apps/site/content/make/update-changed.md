---
title: Update a HotHR That You Changed
description: Take in the newest state and keep your own changes, tried on your computer first and then on the server.
---

You changed HotHR, for example with [Your First Change](/docs/make/first-change), and want its newest state without losing that. Git puts the two together. Whether your
rules still hold afterwards, you find out on your own computer, before the server.

## 1. Keep your changes on a branch of your own

One branch, here `company`, holds all your changes, each as a commit of its own, and `main` stays as it comes from us. Commit what is not committed yet. Then, in the directory
`hothr` on your computer:

```bash
git switch -c company main
git merge cost-center            # each branch that has a change of yours
git branch -f main origin/main   # commits of yours on main are on company now
```

Put the branch in a repository of your own: an empty one that your computer and the server can both read. `own` is its name here:

```bash
git remote add own https://github.com/your-company/hothr.git   # your address
git push -u own company
```

**Did you change HotHR on the server itself?** Then begin there, as the user `hothr` in `/opt/hothr/app`: `git switch -c company`, commit,
`git branch -f main origin/main`, and the two commands with `own`. On your computer, add the same `own`, then `git fetch own` and `git switch company`.

## 2. Write a test for each rule of your own

Git does not know what your rule is for, and neither do our tests. The test below belongs to a rule that asks for a cost center from 1,000 on. It is a new file,
`test/company-cost-center.test.ts`:

```ts
import { expect, it } from 'vitest';
import { hothrStack, signUpPerson } from './helpers/verify-stack';

it('an expense of 1,000 needs a cost center', async () => {
  const hothr = await hothrStack();
  const { token } = await signUpPerson(hothr, 'ann@company.test', { positions: ['hr_employee'] });
  const save = async (values: object) =>
    (await hothr.apiAs(token, 'POST', '/data/hr_expense', { name: 'Hotel', category: 'lodging', expense_date: '2026-11-02', ...values })).status;

  expect(await save({ amount: 1000 })).toBe(400); // refused
  expect(await save({ amount: 1000, cost_center: 'C-7' })).toBe(201); // saved
}, 180_000);
```

`pnpm vitest run test/company-cost-center.test.ts` runs it alone. Commit it on `company`.

## 3. Try the update on your computer

First note which tests fail before the update. A rule that refuses more, like the one above, also refuses what some of our tests enter:

```bash
git switch company
pnpm verify > ../before.txt 2>&1
```

Then take in the newest state:

```bash
git fetch origin
git merge origin/main
```

Does it end with *Automatic merge failed*? Then you and the update changed the same place, often because both added something there. In each file that it names, keep both, take out the lines with
`<<<<<<<`, `=======` and `>>>>>>>`, and look whether a closing `},` is missing between the two. `git merge --abort` goes back to before the merge.

```bash
pnpm install --frozen-lockfile
pnpm validate    # names the file and the line of a mistake
```

When that finds no mistake and the merge had failed, finish it with `git add src` and `git commit --no-edit`. Then run everything:

```bash
pnpm verify > ../after.txt 2>&1
tail -n 20 ../after.txt
comm -13 <(grep ' FAIL ' ../before.txt | sort -u) <(grep ' FAIL ' ../after.txt | sort -u)
```

The second command has to show the number of tests. If it does not, a mistake stopped `pnpm verify` before them. The third lists the tests that fail now and did not
before. Each is a question:

- **Does your rule refuse what the test enters?** Then the test does not fit your company. Change what it enters, or remember it for next time.
- **Did the update undo your rule?** Your own test answers that.

## 4. No conflict does not mean no clash

⚠️ Read the notes of the update for everything that you changed yourself. This lists them after the merge, one file for each change:

```bash
git diff --name-only --diff-filter=A ORIG_HEAD HEAD -- .changeset
```

An example that we tried: a company had changed the amount from which finance decides, in the code, from 2,000 to 5,000. Then an update made this amount a setting. Git saw no
conflict there, and a report of 3,000 went to finance again.

**When HotHR has a setting for it now, take your change back and use the setting.** The first command lists your own commits, the second takes one back:

```bash
git log --oneline --no-merges origin/main..company
git revert --no-edit 1a2b3c4   # the one to take back
```

After the update of the server, an administrator enters the value: here 5,000 in the **HR** app, under **HR Settings**, as **Finance Decides From**. A report that was sent before the
update, and still waits, goes to finance from 2,000 on.

Run `pnpm verify` again when you changed something, and look at your change in HotHR with `pnpm dev`. Then:

```bash
git push own company
```

## 5. Update the server

Follow [Update](/docs/run/update), with its backup. Only the first block of its step 4 is this one instead, because the server gets your branch and not `main`:

```bash
cd app
git remote add own https://github.com/your-company/hothr.git   # the first time only
git fetch own
git switch company
git pull --ff-only
pnpm install --frozen-lockfile
pnpm build
```

At the end, try your own rule too: enter an expense that it has to refuse.

A backup now belongs to a commit of yours. To [restore](/docs/run/backup#restore) it on another machine, clone your own repository there and not ours.

## Not tried yet

- changes made on the screen, in Studio
- an update over several months, or to another version of the platform, ObjectStack
- a field that HotHR adds later under the name of yours. A name that begins with your company, such as `acme_cost_center`, avoids that.

Others use your changed HotHR over a network? Then read [what the licence asks](/docs/change).
