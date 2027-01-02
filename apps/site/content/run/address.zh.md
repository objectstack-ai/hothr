---
title: 网址和 HTTPS
description: 给 HotHR 一个在公司网络或互联网上使用的网址，并加密连接。
---

[安装](/zh-Hans/docs/install)之后，HotHR 在服务器的 4010 端口上运行。别人能不能用，取决于两件事：HotHR 知道的网址，以及连接方式。

## 网址

大家只能在 HotHR 知道的那个网址登录。用别的网址能打开页面，但不能登录，页面会告诉你正确的网址。

它写在 HotHR 的设置里，就是 `OS_BASE_URL` 这一行，末尾不要加斜杠：

```text
OS_BASE_URL=http://hr.example.lan:4010
```

修改这一行，按 Ctrl+O 和回车保存，按 Ctrl+X 退出，然后重新启动 HotHR：

```bash
sudo nano /opt/hothr/app/.env
sudo systemctl restart hothr
```

HotHR 会停用十几秒。以后更换网址时，请把新网址告诉大家：旧网址不能再登录。

## HTTPS

使用 `http://` 时，所有内容都不加密，包括密码和票据。如果是你自己的封闭网络，你可以决定接受这一点。⚠️ 绝不要这样把 HotHR 开放到互联网。

HotHR 自己不做加密，由它前面的 Web 服务器来做。以 [Caddy](https://caddyserver.com) 为例，它还会自动申请证书：

1. 让域名（例如 `hr.example.com`）指向你的服务器，并让外面能访问它的 80 和 443 端口。
2. 在服务器上安装 Caddy，Ubuntu 上用 `sudo apt install -y caddy`，再把 `/etc/caddy/Caddyfile` 的内容换成：

   ```text
   hr.example.com {
       reverse_proxy localhost:4010
   }
   ```

3. 重新启动它：`sudo systemctl restart caddy`。
4. 把 `OS_BASE_URL=https://hr.example.com` 写进 `.env`，不带端口，再像上面那样重新启动 HotHR。
5. 不要让外面访问 4010 端口，请在服务器、路由器或云服务商的防火墙上关闭它。谁能连到这个端口，HotHR 就会回应谁，而且不加密。

### 用 nginx 代替 Caddy

nginx 不会自动申请证书，所以你需要自备这个域名的证书和密钥。第 1、4、5 步和上面相同，第 2、3 步换成：

1. 安装 nginx，Ubuntu 上用 `sudo apt install -y nginx`，再把下面的内容写进 `/etc/nginx/conf.d/hothr.conf`，换成你的域名和你的两个文件。没有 `client_max_body_size` 这一行，nginx 会拒绝所有超过 1 MB 的票据：

   ```text
   server {
       listen 443 ssl;
       server_name hr.example.com;
       ssl_certificate     /etc/ssl/certs/hr.example.com.pem;
       ssl_certificate_key /etc/ssl/private/hr.example.com.key;
       client_max_body_size 50m;

       location / {
           proxy_pass http://localhost:4010;
           proxy_set_header Host $host;
       }
   }
   ```

2. 让 nginx 传递每个人的地址。在 `proxy_set_header Host` 下面加上这一行：

   ```text
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   ```

   没有这一行，所有人会共用一个登录次数限制，见下一节。
3. 检查并重新启动 nginx：`sudo nginx -t && sudo systemctl restart nginx`。

### 十秒内可以尝试登录三次

HotHR 允许同一个地址在十秒内尝试登录三次。超过之后会显示 *Too many requests*，等十秒再试就可以。如果 Web 服务器和 HotHR 在同一台机器上，并且会传递每个人的地址，那么每个人各算各的。Caddy 会自动传递，nginx 要加上面那一行。

HotHR 不信任另一台机器上或另一个容器里的 Web 服务器。它后面的所有人共用一个限制，所以十秒内的第四个人需要等一等。
