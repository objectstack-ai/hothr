---
title: Install
description: On your own server, with your own PostgreSQL, started together with the server.
---

HotHR runs on a server of your own, with its own PostgreSQL, and starts by itself with the server.

You need a server with Linux and systemd, 4 GB of memory, 5 GB of free disk, and the rights of its administrator (`sudo`). Every step below was tried on
Ubuntu 24.04. On another Linux the packages are installed with other commands.

Copy one block at a time, and stay in the same terminal. Where only the first line of a block runs, which happens in some terminals of a browser, copy its lines
one by one.

## 1. PostgreSQL and Node.js

```bash
sudo apt update
sudo apt install -y git curl xz-utils openssl locales nano postgresql
sudo locale-gen en_US.UTF-8
sudo systemctl restart postgresql
```

Node.js 24 comes from [nodejs.org](https://nodejs.org), because the one of Ubuntu is too old. The line with `sha256sum` has to answer `OK`:

```bash
cd /tmp
curl -fsSLO https://nodejs.org/dist/latest-v24.x/SHASUMS256.txt
node_file=$(grep -o "node-v.*-linux-$(dpkg --print-architecture | sed s/amd64/x64/).tar.xz" SHASUMS256.txt)
curl -fsSLO "https://nodejs.org/dist/latest-v24.x/$node_file"
sha256sum --check --ignore-missing SHASUMS256.txt
```

```bash
sudo tar -xJf "$node_file" -C /usr/local --strip-components=1 --no-same-owner
sudo npm install -g pnpm@10
node -v   # v24, and a number behind it
```

## 2. A user and an empty database

HotHR gets a user of its own on the server, `hothr`, with the home `/opt/hothr`. PostgreSQL knows this user from Linux, so the database has no password that
you would have to keep.

```bash
sudo useradd --create-home --home-dir /opt/hothr --shell /bin/bash hothr
sudo -u postgres createuser hothr
sudo -u postgres createdb --owner=hothr --encoding=UTF8 --locale=en_US.UTF-8 --template=template0 hothr
```

## 3. HotHR

Become that user:

```bash
sudo -iu hothr
```

Get HotHR, version 0.2.0. Git remarks on a *detached HEAD*: that is as it should be. What is in the version, and what it cannot do yet, is in the [notes](https://github.com/objectstack-ai/hothr/blob/main/CHANGELOG.md).

```bash
git clone --branch v0.2.0 https://github.com/objectstack-ai/hothr.git app
cd app
```

Create its settings and its secrets. ⚠️ **First put the currency of your company** in place of `USD` in the line `OS_LOCALIZATION_CURRENCY`, such as `EUR` or `CNY`.
Every amount in HotHR is in this one currency, and changing it later converts nothing: 100.00 US dollars would become 100.00 euros.

```bash
(umask 077; cat > .env <<END
NODE_ENV=production
OS_DATABASE_URL=postgres://hothr@localhost/hothr?host=/var/run/postgresql
OS_AUTH_SECRET=$(openssl rand -hex 32)
OS_SECRET_KEY=$(openssl rand -hex 32)
OS_BASE_URL=http://localhost:4010
OS_LOCALIZATION_CURRENCY=USD
OS_SANDBOX_HOOK_TIMEOUT_MS=2000
END
)
```

- **Create the secrets once** and keep the file `.env`. Do not run this command again: new secrets no longer open what is stored encrypted in the existing database.
- **The address.** People can sign in only at the address in `OS_BASE_URL`. If they will use another one than `http://localhost:4010`, such as
  `http://hr.example.internal:4010`, write it there now, with `nano .env`. When you work on other computers than the server itself, that is always so.
- **Two seconds for each step.** `OS_SANDBOX_HOOK_TIMEOUT_MS=2000` gives a step that HotHR does by itself, such as setting the expenses of a recalled report back
  to Draft, two seconds. Without it the limit is a quarter of a second, and a busy server can cut a step off in the middle.
- **Only for development:** ⚠️ never run `pnpm dev` in this directory. It starts HotHR with an administrator whose password is public.

Build HotHR, which takes less than a minute, and go back to your own user. Near the end stands *Build complete*. The advice after it, to run `os deploy`, is for developers.

```bash
pnpm install --frozen-lockfile
pnpm build
```

```bash
exit
```

## 4. Start it with the server

⚠️ **Can your server be reached from the internet? Then close port 4010 first**, in the firewall of your provider or of the server. From here on HotHR answers on
it to everybody, unencrypted, and whoever registers first owns the installation. Open it only in a network of your own.

```bash
sudo tee /etc/systemd/system/hothr.service > /dev/null <<'END'
[Unit]
Description=HotHR
After=network-online.target postgresql.service
Wants=network-online.target

[Service]
User=hothr
WorkingDirectory=/opt/hothr/app
ExecStart=/opt/hothr/app/node_modules/.bin/objectstack start -p 4010
Restart=always
RestartSec=5

[Install]
WantedBy=multi-user.target
END
sudo systemctl daemon-reload
sudo systemctl enable --now hothr
```

It starts again by itself after the server was restarted, and when it ended for whatever reason. After about a quarter of a minute this answers `"status":"ready"`:

```bash
curl http://localhost:4010/api/v1/ready
```

When it does not, the last messages of HotHR say why:

```bash
sudo journalctl -u hothr -n 50 --no-pager
```

Then open `/_console/` at your address, for example <http://localhost:4010/_console/>.

## 5. Before the first expense

1. **Register at once**, with **Create the owner account**. Whoever registers first owns the installation and is its administrator. The organization you are asked for is your
   company.
2. **Set the time zone and the language** of your company. After registering you are in **Setup**; there, under **Company Settings** › **Language & Region**,
   fill in **Default timezone**, such as `Europe/Paris`, and **Default language**, and choose **Save changes**. The same page shows the currency, which the server sets.
3. **Bring in your colleagues.** Under **Users & Organization** › **Users** choose **Create User** for each of them, with their **Position** from the table below. Leave the password empty:
   HotHR then makes one and shows it once. They choose their own when they first sign in.
4. **Say who is whose manager.** Open each person in **Users** and choose **Set Manager**. The manager decides on their expense reports and travel requests. Without a
   manager, a Finance Manager does.
5. **Replace the sample standards.** In the **HR** app, under **Expense Standards**, are six samples, whose names begin with *Sample:*. They are not the policy of your company, but
   an AI assistant that checks expenses reads them as if they were. Open each one, choose **Edit**, and write your own rule, or untick **Active**.

| Position | For |
| --- | --- |
| **Employee** | everybody who spends money for the company or travels for it, managers included |
| **Finance Manager** | whoever signs off reports from the total set in **HR Settings** on (2,000 at first), and those of people without a manager |
| **Expense Accountant** | whoever pays the money back and marks the reports as paid |
| **HR** | whoever keeps the [employee records](/docs/employee/keeping) and leave. Not for somebody who also approves or pays expenses |

Somebody can hold several. Add another one under **Access & Sharing** › **Positions**: open the position, then **Members** › **Add members**. Give yourself one
too when you have expenses of your own.

**Trying it alone?** You need a second person. Nobody approves their own report, the administrator included. Create a second user, make them your manager, and sign in as them in another browser to approve.

**For leave**, two more things come first: an employee record for everybody, and the [working calendar](/docs/leave/calendar) with your holidays. HR then [grants the days](/docs/leave/for-hr).

Everybody else begins with [Recording an Expense and Sending a Report](/docs/expense/recording).
