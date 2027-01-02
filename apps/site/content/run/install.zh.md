---
title: 安装
description: 把 HotHR 装在自己的服务器上，用自己的 PostgreSQL，并随服务器自动启动。
---

HotHR 运行在你自己的服务器上，使用自己的 PostgreSQL，并随服务器自动启动。

你需要一台带 systemd 的 Linux 服务器、4 GB 内存、5 GB 可用磁盘空间，以及管理员权限（`sudo`）。下面每一步都在 Ubuntu 24.04 上试过。用其他 Linux 时，安装软件包的命令不同。

每次复制一段命令，并且一直用同一个终端窗口。有些网页终端只运行一段命令的第一行，遇到这种情况，请一行一行地复制。

## 1. PostgreSQL 和 Node.js

```bash
sudo apt update
sudo apt install -y git curl xz-utils openssl locales nano postgresql
sudo locale-gen en_US.UTF-8
sudo systemctl restart postgresql
```

Ubuntu 自带的 Node.js 太旧，所以 Node.js 24 从 [nodejs.org](https://nodejs.org) 下载。带 `sha256sum` 的那一行必须显示 `OK`：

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
node -v   # 显示 v24 开头的版本号
```

## 2. 用户和空的数据库

HotHR 在服务器上有自己的用户 `hothr`，主目录是 `/opt/hothr`。PostgreSQL 直接认这个 Linux 用户，所以数据库没有需要你保管的密码。

```bash
sudo useradd --create-home --home-dir /opt/hothr --shell /bin/bash hothr
sudo -u postgres createuser hothr
sudo -u postgres createdb --owner=hothr --encoding=UTF8 --locale=en_US.UTF-8 --template=template0 hothr
```

## 3. HotHR

切换到这个用户：

```bash
sudo -iu hothr
```

下载 HotHR 0.2.0。Git 会提示 *detached HEAD*，这里就应该是这样。这个版本有什么、还不能做什么，见[版本说明](https://github.com/objectstack-ai/hothr/blob/main/CHANGELOG.md)（英文）。

```bash
git clone --branch v0.2.0 https://github.com/objectstack-ai/hothr.git app
cd app
```

生成设置和密钥。⚠️ **请先看币种**：公司的币种如果不是人民币，把 `OS_LOCALIZATION_CURRENCY` 这一行的 `CNY` 换成你的币种，例如 `EUR` 或 `USD`。HotHR 里的所有金额都用这一种货币，以后再改也不会换算：100.00 元会直接变成 100.00 欧元。

```bash
(umask 077; cat > .env <<END
NODE_ENV=production
OS_DATABASE_URL=postgres://hothr@localhost/hothr?host=/var/run/postgresql
OS_AUTH_SECRET=$(openssl rand -hex 32)
OS_SECRET_KEY=$(openssl rand -hex 32)
OS_BASE_URL=http://localhost:4010
OS_LOCALIZATION_CURRENCY=CNY
OS_SANDBOX_HOOK_TIMEOUT_MS=2000
END
)
```

- **密钥只生成一次**，并保管好 `.env` 文件。不要再次运行这条命令：新的密钥打不开已有数据库里加密保存的内容。
- **网址。** 大家只能在 `OS_BASE_URL` 写的网址登录。如果不用 `http://localhost:4010`，而是用别的网址，例如 `http://hr.example.internal:4010`，现在就用 `nano .env` 写进去。只要是从服务器以外的电脑上使用，就需要这样改。
- **每一步有两秒。** `OS_SANDBOX_HOOK_TIMEOUT_MS=2000` 让 HotHR 自动完成的每一步最多用两秒，例如撤回报销单后把其中的费用改回草稿。没有这一行，上限只有四分之一秒，服务器忙的时候，一步可能做到一半就被中断。
- **开发专用：** ⚠️ 绝不要在这个目录里运行 `pnpm dev`。用它启动的 HotHR 有一个密码公开的管理员。

构建 HotHR，用不了一分钟，然后回到你自己的用户。快结束时会显示 *Build complete*。后面让你运行 `os deploy` 的提示是给开发者看的。

```bash
pnpm install --frozen-lockfile
pnpm build
```

```bash
exit
```

## 4. 随服务器启动

⚠️ **服务器能从互联网访问吗？请先关闭 4010 端口**，在云服务商或服务器的防火墙上设置。从这一步开始，谁能连到这个端口，HotHR 就会回应谁，而且不加密；第一个注册的人就拥有这套系统。请只在你们自己的网络里开放它。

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

服务器重启之后，或者 HotHR 因为任何原因退出之后，它都会自动重新启动。大约十几秒后，下面的命令会返回 `"status":"ready"`：

```bash
curl http://localhost:4010/api/v1/ready
```

如果没有，HotHR 最后的几条消息会说明原因：

```bash
sudo journalctl -u hothr -n 50 --no-pager
```

然后在你的网址后面加上 `/_console/` 打开，例如 <http://localhost:4010/_console/>。

## 5. 录入第一笔费用之前

1. **马上注册**，点**创建所有者账户**。第一个注册的人拥有这套系统，也是它的管理员。注册时要填的组织名称，就是你的公司。
2. **设置公司的时区和语言。** 注册之后你就在**系统设置**里。在**公司设置** › **语言与区域**里填写**默认时区**，例如 `Asia/Shanghai`，选择**默认语言**，再点**保存更改**。同一页上还能看到币种，它由服务器上的设置决定。
3. **让同事加入。** 在**用户与组织** › **用户**里，为每位同事点一次**创建用户**，并按下面的表选择**岗位**。密码留空：HotHR 会生成一个，并且只显示一次。同事第一次登录时会设置自己的密码。
4. **写明谁是谁的上级。** 在**用户**里打开每个人，点**设置经理**。上级决定他的报销单和出差申请。没有上级时，由财务主管决定。
5. **换掉示例标准。** 在**人事**应用的**费用标准**里，有六条示例，名称以 *Sample:* 开头。它们不是你们公司的规定，但检查费用的 AI 助手会把它们当成规定。请逐条打开，点**编辑**，写上你们自己的规定，或者取消勾选**启用**。

| 岗位 | 给谁 |
| --- | --- |
| **员工** | 每个为公司花钱或出差的人，包括上级 |
| **财务主管** | 审批合计达到**人事设置**里所设金额（起初为 2,000）的报销单，以及没有上级的人的报销单的人 |
| **报销会计** | 把钱付给员工，并把报销单标记为已付款的人 |
| **人事** | 维护[员工档案](/zh-Hans/docs/employee/keeping)和休假的人。不要交给同时审批或支付报销的人 |

一个人可以有几个岗位。要再加一个，请在**访问与共享** › **岗位**里打开那个岗位，选择**成员** › **添加成员**。你自己也有费用要报销时，也给自己分配一个。

**一个人试用？** 你需要第二个人。没有人能审批自己的报销单，管理员也一样。请再创建一个用户，把他设为你的上级，然后在另一个浏览器里用他的账号登录并审批。

**要使用休假**，还要先做两件事：为每个人建立员工档案，并建立带有节假日的[工作日历](/zh-Hans/docs/leave/calendar)。之后由人事[发放天数](/zh-Hans/docs/leave/for-hr)。

其他人从[录入费用、提交报销单](/zh-Hans/docs/expense/recording)开始。
