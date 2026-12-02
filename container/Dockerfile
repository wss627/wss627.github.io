# Dev and check image for this site. Node pinned by digest; Chromium for screenshots;
# Noto CJK so Chinese text renders in screenshots.
FROM node:24-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530

RUN apt-get update \
 && apt-get install -y --no-install-recommends chromium fonts-noto-cjk git ca-certificates \
 && rm -rf /var/lib/apt/lists/*

ENV CHROME_BIN=/usr/bin/chromium \
    ASTRO_TELEMETRY_DISABLED=1 \
    npm_config_update_notifier=false \
    npm_config_fund=false

WORKDIR /site
