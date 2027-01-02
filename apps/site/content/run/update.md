---
title: Update
description: Move HotHR to a newer state, with a backup first.
---

⚠️ HotHR is a preview version, and nobody promises that your data survives an update. No version is released yet, so an update takes the newest state of
the development, the branch `main`, as the [installation](/docs/install) did.

Do it when nobody works in HotHR: it is away for some minutes.

1. Look at what is new. This lists the changes since your last update:

   ```bash
   sudo -iu hothr git -C app fetch
   sudo -iu hothr git -C app log --oneline HEAD..origin/main
   ```

   What they mean for you, and what you have to do after the update, is in the notes in [`.changeset`](https://github.com/objectstack-ai/hothr/tree/main/.changeset), one file for each change.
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

4. Get the new state and build it:

   ```bash
   cd app
   git checkout main
   git pull --ff-only
   pnpm install --frozen-lockfile
   pnpm build
   ```

   Near the end stands *Build complete*. If it does not, do not start HotHR: go back to the old state, as below.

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

If the new state does not work, go back to the old one with the backup: see [Go Back on the Same Machine](/docs/run/backup#go-back-on-the-same-machine).
⛔ Not by starting the old state on the database that the new one has changed.
