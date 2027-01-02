---
"hothr": patch
---

Behind a web server on the same machine, such as Caddy or nginx, each person has their own sign-in limit. Until now the whole company shared one: when everybody signed in on the first morning, the fourth colleague within ten seconds read "Too many requests", with the right password too.

- The limit itself is the same: three attempts in ten seconds from one address.
- The web server has to pass on the address of the person in `X-Forwarded-For`. Caddy does so by itself; nginx needs `proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;`.
- A web server on **another** machine is not trusted, and everybody behind it still shares one limit.
