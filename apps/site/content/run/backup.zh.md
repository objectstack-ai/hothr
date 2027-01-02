---
title: 备份和恢复
description: 一个文件夹装下全部内容，包括票据；怎样每晚自动备份，以及怎样恢复。
---

本页的步骤适用于按[安装](/zh-Hans/docs/install)装好的 HotHR。

一份备份是一个文件夹，里面有四个文件。⚠️ 票据是文件，不在数据库里：只复制数据库，不算备份。

| 文件 | 内容 |
| --- | --- |
| `database.dump` | 数据库：你们录入的全部内容 |
| `files.tar.gz` | 票据和其他附件 |
| `env` | HotHR 的设置和密钥。没有它，加密保存的内容谁也打不开 |
| `version.txt` | 做这份备份的 HotHR 版本 |

## 备份

安装之后做一次即可。第一条命令写出一个小程序：它在 HotHR 照常运行时做一份备份，然后删除超过 14 天的旧备份：

```bash
sudo tee /usr/local/bin/hothr-backup > /dev/null <<'END'
#!/bin/bash
set -euo pipefail   # 有内容写不出来就报错停止，也不会删除旧备份
umask 077           # 文件里有你的数据和密钥：只有用户 hothr 能读
cd /opt/hothr/app
to=/opt/hothr/backup/$(date +%F-%H%M%S)
rm -rf /opt/hothr/backup/*.part   # 没有做完的备份留下的
mkdir -p "$to.part" .objectstack/data/uploads
git rev-parse HEAD > "$to.part/version.txt"
cp .env "$to.part/env"
pg_dump --format=custom --file="$to.part/database.dump" hothr
tar -czf "$to.part/files.tar.gz" -C .objectstack/data uploads || [ $? -eq 1 ]   # 1：备份期间有文件增减，没有影响
mv "$to.part" "$to"
find /opt/hothr/backup -mindepth 1 -maxdepth 1 -mtime +14 -exec rm -rf {} +
echo "Backup written: $to"
END
sudo chmod 755 /usr/local/bin/hothr-backup
```

下一条命令让它每天凌晨三点半运行，以服务器的时钟为准：

```bash
sudo tee /etc/systemd/system/hothr-backup.service > /dev/null <<'END'
[Unit]
Description=Backup of HotHR

[Service]
Type=oneshot
User=hothr
ExecStart=/usr/local/bin/hothr-backup
END
sudo tee /etc/systemd/system/hothr-backup.timer > /dev/null <<'END'
[Unit]
Description=Backup of HotHR every night

[Timer]
OnCalendar=*-*-* 03:30
Persistent=true

[Install]
WantedBy=timers.target
END
sudo systemctl daemon-reload
sudo systemctl enable --now hothr-backup.timer
```

现在就做第一份备份，并看一看：

```bash
sudo systemctl start hothr-backup
sudo journalctl -u hothr-backup -n 5 --no-pager   # Backup written: /opt/hothr/backup/…
sudo ls -lR /opt/hothr/backup
```

- **每天把这些文件夹复制到另一台机器。** 放在同一块硬盘上的备份，会和硬盘一起丢失。请把副本放在只有你能读的地方：里面有个人资料、银行账户和密钥。每个月留一份，保存更久：如果丢了数据 14 天都没人发现，这台服务器上的每份备份里就都没有它了。只有 `hothr` 和管理员能读这些文件夹，所以用下面的命令发送一份，它会放进你在另一台机器上的主目录：

  ```bash
  sudo tar -C /opt/hothr/backup -cf - 2027-01-02-033000 | ssh you@other-machine 'umask 077; tar -xf -'   # 你的文件夹，你的机器
  ```

- **时不时看一下昨晚的备份在不在。** 名称以 `.part` 结尾的，是没有做完的备份；`sudo journalctl -u hothr-backup` 会说明原因。
- **先在另一台机器上试着恢复一次**，再依靠它。

## 恢复

在新机器上，先做[安装](/zh-Hans/docs/install)的第 1 步和第 2 步：PostgreSQL、Node.js、用户和空的数据库。它的 PostgreSQL 版本必须和旧机器相同，或者更新。不要生成新的密钥。然后把备份文件夹复制到新机器，例如放进你自己的主目录，再交给 HotHR，放在 `/opt/hothr/restore`：

```bash
sudo mv ~/2027-01-02-033000 /opt/hothr/restore   # 你的文件夹名称
sudo chown -R hothr: /opt/hothr/restore
sudo -iu hothr
```

下载做这份备份时的 HotHR 版本。要更新，请等恢复之后再做：

```bash
git clone https://github.com/objectstack-ai/hothr.git app
cd app
git checkout "$(cat ~/restore/version.txt)"
```

恢复设置、数据和文件，然后构建：

```bash
(umask 077; cp ~/restore/env .env)
pg_restore --no-owner --exit-on-error --single-transaction --dbname=hothr ~/restore/database.dump
mkdir -p .objectstack/data
tar -xzf ~/restore/files.tar.gz -C .objectstack/data
pnpm install --frozen-lockfile
pnpm build
```

```bash
exit
```

如果新机器的网址不同，请在 `.env` 里[修改](/zh-Hans/docs/run/address#网址)。然后做[安装](/zh-Hans/docs/install)的第 4 步，用原来的密码登录，打开一张已付款的报销单，再打开其中一笔费用的票据看一看。给新机器也设置好备份，并删除 `/opt/hothr/restore`。

⚠️ **如果只是试一试恢复**，这个副本会像原来的系统一样工作：它会运行后台任务；如果原来的系统会发邮件，它也会发。看完之后请停掉它：`sudo systemctl disable --now hothr`。

### 在同一台机器上退回

这会丢掉备份之后录入的全部内容。例如更新出了问题时：

```bash
sudo systemctl stop hothr
sudo ls /opt/hothr/backup   # 选一份
```

```bash
sudo rm -rf /opt/hothr/restore
sudo cp -a /opt/hothr/backup/2027-01-02-033000 /opt/hothr/restore &&   # 你的文件夹名称
sudo -u hothr pg_restore --file=/dev/null /opt/hothr/restore/database.dump &&   # 能读出来吗？
sudo -u postgres dropdb hothr &&   # ⚠️ 删除 HotHR 的数据库
sudo -u postgres createdb --owner=hothr --encoding=UTF8 --locale=en_US.UTF-8 --template=template0 hothr &&
sudo -iu hothr
```

其中一行报错时，后面的行不会运行。请先排除原因，例如名称写错，再继续。一切顺利时，命令提示符以 `hothr@` 开头：

```bash
cd app
mv .objectstack/data/uploads ".objectstack/data/uploads-$(date +%F-%H%M%S)"
git checkout "$(cat ~/restore/version.txt)"
```

接着做上面的“恢复设置、数据和文件，然后构建”，`exit` 之后启动 HotHR：`sudo systemctl start hothr`。备份之后才登录的人需要重新登录。确认内容都在之后，删除 `/opt/hothr/restore`，以及 `/opt/hothr/app/.objectstack/data` 里的 `uploads-…` 文件夹。
