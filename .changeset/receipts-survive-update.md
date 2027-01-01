---
"hothr": patch
---

With `docker-compose.yml`, receipts and other attachments now stay when the app container is replaced, by an update for example. Before, they were deleted with it. Set `OS_BASE_URL` in `.env` to the address people open HotHR at, because sign-in is refused at any other. Without it, the address is `http://localhost:8080`.

The database is now named `hothr` instead of `myapp`. If you tried HotHR with this file already, do this to keep your data:

1. Before you update, save the attachments, if there are any: `docker compose exec -T app tar -cf - -C /srv/app/.objectstack/data uploads > uploads.tar`
2. Stop the app and rename the database: `docker compose stop app`, then `docker compose exec db psql -U objectstack -d postgres -c "ALTER DATABASE myapp RENAME TO hothr"`
3. Update the files and run `docker compose up -d --build`.
4. Put the attachments back: `docker compose exec -T app tar -xf - -C /srv/app/.objectstack/data < uploads.tar`
