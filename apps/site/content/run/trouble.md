---
title: When Something Is Wrong
description: What to look at first when HotHR does not start, somebody cannot sign in, or a report waits for nobody.
---

Start with these commands, on the server:

```bash
systemctl status hothr postgresql --no-pager    # are both active?
sudo journalctl -u hothr -n 100 --no-pager      # what did HotHR say last?
curl http://localhost:4010/api/v1/ready
```

The last command answers `"status":"ready"` when HotHR and its database work. After a start this takes about a quarter of a minute.

| What you see | What to do |
| --- | --- |
| Signing in is refused, and the page names another address | Open HotHR at that address, or change the one it knows: see [Address and HTTPS](/docs/run/address). |
| *Too many requests* when signing in | Wait ten seconds and try again. HotHR allows three attempts in ten seconds from one address. |
| Signing in fails for one person | Under **Users** in **Setup**, look whether they are banned. If not, set a [new password](/docs/run/people#someone-forgot-the-password). |
| A report or travel request waits and nobody decides | In **Setup**, under **Routing & Approvals** › **Requests**, **Waiting On** names who is asked. When that person has left, [hand it on](/docs/run/people#someone-leaves). |
| HotHR does not open, and the log says again and again `Port 4010 is already in use` | Another program holds the port, or HotHR was started a second time by hand. `sudo ss -ltnp` shows which. Stop it: HotHR then starts by itself. |
| The last command answers *Data driver unavailable* | PostgreSQL has stopped: `sudo systemctl start postgresql`. HotHR finds it again by itself. |
| HotHR is away for a quarter of a minute and comes back | It ended, and the server started it again. See in the log what stands before the start, and tell us. |
| Every amount suddenly has the sign of another currency | `OS_LOCALIZATION_CURRENCY` in `/opt/hothr/app/.env` was changed. It converts nothing: put the old currency back, then run `sudo systemctl restart hothr`. |
| A receipt is listed, and opening it says *The preview could not be loaded* | The files lie in `/opt/hothr/app/.objectstack/data/uploads`. When that folder was deleted or HotHR was installed anew, bring them back from the [backup](/docs/run/backup). |

## Start Afresh

With an empty database, for example after trying HotHR out. ⚠️ This deletes everything that was entered, the receipts too, for good:

```bash
sudo systemctl stop hothr
sudo -u postgres dropdb hothr
sudo -u postgres createdb --owner=hothr --encoding=UTF8 --locale=en_US.UTF-8 --template=template0 hothr
sudo rm -rf /opt/hothr/app/.objectstack/data/uploads
sudo systemctl start hothr
```

Register again at once, as under [Install](/docs/install): whoever registers first owns the installation.

## Ask Us

If this does not help, open an [issue](https://github.com/objectstack-ai/hothr/issues) with the lines from the log. Everybody can read it, so take out names, addresses and
passwords first.
