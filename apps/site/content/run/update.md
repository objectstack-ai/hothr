---
title: Update
description: Move HotHR to a newer version, with a backup first.
---

⚠️ HotHR is a preview version, and nobody promises that your data survives an update. This page leads from any older version, or a state from before the
first one, to 0.2.0, the version that this page describes.

⚠️ **Did you change HotHR yourself**, in its code? Then first read [Update a HotHR That You Changed](/docs/make/update-changed). The commands below bring our version without your
changes, or stop.

Do it when nobody works in HotHR: it is away for some minutes.

1. Look which version you have, and which there are. In place of a version, letters and numbers alone mean a state from before 0.1.0:

   ```bash
   sudo -iu hothr git -C app fetch --tags
   sudo -iu hothr git -C app describe --tags --always
   sudo -iu hothr git -C app tag --list 'v*' --sort=-version:refname
   ```

   What is new in each, and what you have to do after the update, is in the [notes](https://github.com/objectstack-ai/hothr/blob/main/CHANGELOG.md). Read those of every version after yours.
2. Stop HotHR and make a backup. This needs the program of [Back Up and Restore](/docs/run/backup): set it up first if you have not. The last command has to say *Backup written*, with the time of now:

   ```bash
   sudo systemctl stop hothr
   sudo systemctl start hothr-backup
   sudo journalctl -u hothr-backup -n 5 --no-pager
   ```

3. Become the user of HotHR:

   ```bash
   sudo -iu hothr
   ```

4. Get the new version and build it:

   ```bash
   cd app
   git checkout v0.2.0
   pnpm install --frozen-lockfile
   pnpm build
   ```

   Does `git checkout` stop, with *would be overwritten by checkout*? Then there are changes of your own on this server. HotHR is still in its old state: start it
   again with step 5, and go on with [Update a HotHR That You Changed](/docs/make/update-changed). The same holds when it lists files with an `M` in front; but then go back first, with `git checkout -`.

   Near the end stands *Build complete*. If it does not, do not start HotHR: go back to the old version, as below.

   If you installed HotHR before January 3, 2027, a line is missing in its settings that gives each step [two seconds](/docs/install). This adds it, and changes nothing when it is there:

   ```bash
   grep -q '^OS_SANDBOX_HOOK_TIMEOUT_MS=' .env || printf '\nOS_SANDBOX_HOOK_TIMEOUT_MS=2000\n' >> .env
   ```
5. Start it:

   ```bash
   exit
   ```

   ```bash
   sudo systemctl start hothr
   ```

6. After about a quarter of a minute, sign in, and look at an expense report and at the receipt of one of its expenses.

**New in 0.2.0 is leave.** It is in the menu at once, and can be used after an administrator has created the [working calendar](/docs/leave/calendar) and HR has [granted the days](/docs/leave/for-hr). Whoever
asks for leave needs an employee record. The [notes](https://github.com/objectstack-ai/hothr/blob/main/CHANGELOG.md) have all the steps.

If the new version does not work, go back to the old one with the backup: see [Go Back on the Same Machine](/docs/run/backup#go-back-on-the-same-machine).
⛔ Not by starting the old version on the database that the new one has changed.
