---
title: 出问题时
description: HotHR 启动不了、有人登录不了，或者报销单没有人审批时，先看什么。
---

先在服务器上运行这些命令：

```bash
systemctl status hothr postgresql --no-pager    # 两个都是 active 吗？
sudo journalctl -u hothr -n 100 --no-pager      # HotHR 最后说了什么？
curl http://localhost:4010/api/v1/ready
```

HotHR 和它的数据库都正常时，最后一条命令返回 `"status":"ready"`。刚启动时需要等十几秒。

| 你看到的 | 怎么办 |
| --- | --- |
| 不能登录，页面给出了另一个网址 | 用那个网址打开 HotHR，或者修改 HotHR 知道的网址：见[网址和 HTTPS](/zh-Hans/docs/run/address)。 |
| 登录时显示 *Too many requests* | 等十秒再试。HotHR 允许同一个地址在十秒内尝试登录三次。 |
| 只有一个人登录不了 | 在**系统设置**的**用户**里，看他是不是被封禁了。如果没有，请设置[新密码](/zh-Hans/docs/run/people#有人忘记密码)。 |
| 报销单或出差申请一直在等，没有人审批 | 在**系统设置**的**分派与审批** › **审批申请**里，**等待审批人**写着在等谁。如果那个人已经离职，请[转交给别人](/zh-Hans/docs/run/people#有人离开)。 |
| HotHR 打不开，日志反复显示 `Port 4010 is already in use` | 另一个程序占用了端口，或者有人手动又启动了一次 HotHR。`sudo ss -ltnp` 会显示是哪个程序。停掉它，HotHR 就会自动启动。 |
| 最后一条命令返回 *Data driver unavailable* | PostgreSQL 停了：`sudo systemctl start postgresql`。HotHR 会自动重新连上。 |
| HotHR 停了十几秒又恢复 | 它退出了，服务器又把它启动起来。请看日志里启动之前写了什么，并告诉我们。 |
| 所有金额突然变成另一种货币的符号 | `/opt/hothr/app/.env` 里的 `OS_LOCALIZATION_CURRENCY` 被改过。它不会换算金额：请改回原来的币种，再运行 `sudo systemctl restart hothr`。 |
| 票据列在那里，打开时却说无法加载预览 | 这些文件在 `/opt/hothr/app/.objectstack/data/uploads` 里。如果这个文件夹被删除，或者重新安装过 HotHR，请从[备份](/zh-Hans/docs/run/backup)恢复。 |

## 从头开始

换成空的数据库，例如试用结束之后。⚠️ 这会永久删除录入的全部内容，包括票据：

```bash
sudo systemctl stop hothr
sudo -u postgres dropdb hothr
sudo -u postgres createdb --owner=hothr --encoding=UTF8 --locale=en_US.UTF-8 --template=template0 hothr
sudo rm -rf /opt/hothr/app/.objectstack/data/uploads
sudo systemctl start hothr
```

马上重新注册，见[安装](/zh-Hans/docs/install)：第一个注册的人拥有这套系统。

## 向我们求助

如果还是解决不了，请提交一个 [issue](https://github.com/objectstack-ai/hothr/issues)，附上日志里的内容。所有人都能看到它，所以请先去掉姓名、地址和密码。
