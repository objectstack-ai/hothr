# Container build for this ObjectStack app.
#
#   docker build -t hothr .
#   docker run -p 8080:8080 \
#     -v hothr-uploads:/srv/app/.objectstack/data/uploads \
#     -e OS_DATABASE_URL="postgres://user:pass@db-host:5432/hothr" \
#     -e OS_AUTH_SECRET -e OS_SECRET_KEY \
#     hothr
#
# Or run the full app + Postgres stack: see docker-compose.yml.
# Docs: https://objectstack.ai/docs/deployment/self-hosting

# ── Build stage: compile TypeScript metadata to the artifact ─────────
FROM node:24-slim AS build
WORKDIR /app
# Installs from the lockfile this project carries, so commit it: scaffolding
# writes pnpm-lock.yaml when it installs with pnpm, package-lock.json with npm.
# pnpm runs through Corepack at the major .github/workflows/ci.yml pins; keep
# the two in step (unpinned, Corepack takes the registry's newest major).
COPY package.json pnpm-lock.yaml* pnpm-workspace.yaml* package-lock.json* ./
RUN if [ -f pnpm-lock.yaml ]; then corepack pnpm@10 install --frozen-lockfile; \
    elif [ -f package-lock.json ]; then npm ci; \
    else echo "No lockfile: run pnpm install or npm install, then commit it." >&2; exit 1; fi
COPY . .
RUN npx os build              # → dist/objectstack.json

# ── Runtime: the official ObjectStack runtime image ──────────────────
# Ships Node + @objectstack/cli with `os start`, a non-root user, the
# /api/v1/health HEALTHCHECK, and OS_ARTIFACT_PATH/OS_PORT preset (port 8080)
# — see the self-hosting guide linked above.
#
# Pinned at scaffold time to the @objectstack/cli version this project
# resolved, so the runtime runs the same CLI that built your artifact.
# Move both together when you upgrade — see docker/README.md tag table.
FROM ghcr.io/objectstack-ai/objectstack:19.1.0
COPY --from=build --chown=node:node /app/dist/objectstack.json /srv/app/objectstack.json
# Uploaded files. A new volume takes its owner from this directory: without it only root could write there.
RUN mkdir -p /srv/app/.objectstack/data/uploads

# A step that HotHR does after a save, such as setting the expenses of a recalled report back to Draft, may take two seconds
# of processor time. The platform's quarter of a second also counts while a busy machine works for others, and cuts such a step off.
ENV OS_SANDBOX_HOOK_TIMEOUT_MS=2000

# OS_DATABASE_URL, OS_AUTH_SECRET, and OS_SECRET_KEY are injected at runtime —
# never bake them into the image.
