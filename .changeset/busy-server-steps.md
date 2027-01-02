---
"hothr": patch
---

On a busy server, a recalled expense report no longer stays **Submitted** because the step that sets it back to Draft was cut off after a quarter of a second. Such a step now has two seconds, by the setting `OS_SANDBOX_HOOK_TIMEOUT_MS=2000`.

- **Installed by the installation page?** Add the line `OS_SANDBOX_HOOK_TIMEOUT_MS=2000` to `/opt/hothr/app/.env` and run `sudo systemctl restart hothr`. The page [Update](https://github.com/objectstack-ai/hothr/blob/main/apps/site/content/run/update.md) has the command.
- **With `docker-compose.yml` or the `Dockerfile`?** The setting is there after `docker compose up -d --build`, or after you build the image again.
- **Installed from the marketplace?** The app cannot bring this setting along: whoever runs the server sets it.
