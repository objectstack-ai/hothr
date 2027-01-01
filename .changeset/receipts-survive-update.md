---
"hothr": patch
---

With `docker-compose.yml`, receipts and other attachments now stay when the app container is replaced, by an update for example. Before, they were deleted with it. Set `OS_BASE_URL` in `.env` to the address people open HotHR at, because sign-in is refused at any other. Without it, the address is `http://localhost:8080`.

The database is now named `hothr` instead of `myapp`. If you tried HotHR with this file already, do this to keep your data. **Keep this order: step 4 deletes every attachment that you did not save in step 2.**

1. Stop the app, so that nobody adds anything: `docker compose stop app`
2. Save the attachments: `docker compose cp app:/srv/app/.objectstack/data/uploads - > ../uploads.tar`. If the answer is `Could not find the file`, there are none: go on, and leave out step 5.
3. Rename the database: `docker compose exec db psql -U objectstack -d postgres -c "ALTER DATABASE myapp RENAME TO hothr"`
4. Update the files and run `docker compose up -d --build`.
5. Put the attachments back: `docker compose exec -T app tar -xf - -C /srv/app/.objectstack/data < ../uploads.tar`
