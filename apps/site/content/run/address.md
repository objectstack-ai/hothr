---
title: Address and HTTPS
description: Give HotHR a name in your network or on the internet, and encrypt the connection.
---

After the [installation](/docs/install) HotHR listens on port 4010 of your server. Two things decide whether others can use it: the address
it knows, and the connection.

## The Address

People can sign in only at the address that HotHR knows. Anywhere else the page opens, refuses to sign them in, and names the right address.

It is the line `OS_BASE_URL` in the settings of HotHR, without a slash at the end:

```text
OS_BASE_URL=http://hr.example.lan:4010
```

Change the line, save with Ctrl+O and Enter, leave with Ctrl+X, and start HotHR again:

```bash
sudo nano /opt/hothr/app/.env
sudo systemctl restart hothr
```

HotHR is away for about a quarter of a minute. When you change the address later, tell people the new one: the old one no longer lets them in.

## HTTPS

Over `http://` everything, passwords and receipts included, crosses the network unencrypted. In a closed network of your own you may decide that this is
acceptable. ⚠️ Never open HotHR to the internet that way.

HotHR does not encrypt by itself. A web server in front of it does. With [Caddy](https://caddyserver.com), which gets the certificate too:

1. Have the name, such as `hr.example.com`, point to your server, and let ports 80 and 443 reach it.
2. Install Caddy on the server, on Ubuntu with `sudo apt install -y caddy`, and replace what stands in `/etc/caddy/Caddyfile` with this:

   ```text
   hr.example.com {
       reverse_proxy localhost:4010
   }
   ```

3. Start it again: `sudo systemctl restart caddy`.
4. Put `OS_BASE_URL=https://hr.example.com` into `.env`, without a port, and start HotHR again, as above.
5. Keep port 4010 closed to the outside, in the firewall of the server, of your router or of your provider. HotHR answers on it to everybody who
   reaches it, and unencrypted.

### With nginx Instead of Caddy

nginx does not get a certificate by itself, so you need one for the name, with its key. Steps 1, 4 and 5 are the same as above. In place of 2 and 3:

1. Install nginx, on Ubuntu with `sudo apt install -y nginx`, and write this into `/etc/nginx/conf.d/hothr.conf`, with your name and your two files. Without the line
   `client_max_body_size`, nginx refuses every receipt over 1 MB:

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

2. Have nginx pass on the address of each person. Add this line below `proxy_set_header Host`:

   ```text
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
   ```

   Without it, everybody shares one sign-in limit, as the next section says.
3. Check it and start nginx again: `sudo nginx -t && sudo systemctl restart nginx`.

### Three Attempts to Sign In

HotHR allows three attempts to sign in within ten seconds from one address. After that it says *Too many requests*, and trying again after ten seconds helps.
Each person has a limit of their own when the web server runs on the same machine as HotHR and passes their address on. Caddy does so by itself, nginx with the line above.

HotHR does not trust a web server on another machine or in another container. Everybody behind it shares one limit, so the fourth person within ten seconds has to wait.
