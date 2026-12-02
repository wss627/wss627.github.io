#!/bin/sh
# Runs inside the container (./scripts/site shots [legacy]). Takes a desktop (1440x900)
# and a phone-width (390x844) screenshot of each page.
#   sh scripts/shots.sh          build the Astro site, serve dist/, write shots/
#   sh scripts/shots.sh legacy   build and start the old Next.js site, write shots/legacy/
set -eu

MODE=${1:-site}
SERVER=""
trap '[ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null || true' EXIT

wait_for() { # wait_for <url> <log>: any HTTP answer counts as up
  i=0
  until node -e "fetch(process.argv[1]).then(()=>process.exit(0)).catch(()=>process.exit(1))" "$1"; do
    i=$((i+1))
    if [ "$i" -gt 120 ]; then echo "shots: server at $1 did not start"; cat "$2"; exit 1; fi
    sleep 0.5
  done
}

case "$MODE" in
  site)
    OUT=shots
    npx astro build
    npx astro preview --host 127.0.0.1 --port 4322 >/tmp/server.log 2>&1 &
    SERVER=$!
    PREFIX="http://127.0.0.1:4322$(node -e "const b=process.env.BASE_PATH||'/';process.stdout.write(b.endsWith('/')?b:b+'/')")"
    PAGES=$(node scripts/pages.mjs)
    ;;
  legacy)
    OUT=shots/legacy
    # Empty, not unset: Next.js does not let .env files override a variable that is
    # already set, so the old site renders its built-in data without Supabase.
    export NEXT_PUBLIC_SUPABASE_URL='' NEXT_PUBLIC_SUPABASE_ANON_KEY=''
    npx next build
    npx next start -H 127.0.0.1 -p 3000 >/tmp/server.log 2>&1 &
    SERVER=$!
    PREFIX="http://127.0.0.1:3000"
    PAGES=$(node --no-warnings scripts/pages.mjs legacy)
    ;;
  *) echo "usage: sh scripts/shots.sh [legacy]"; exit 2 ;;
esac

wait_for "$PREFIX/" /tmp/server.log
mkdir -p "$OUT"
echo "$PAGES" | while read -r name path; do
  [ -n "$name" ] || continue
  for size in desktop:1440,900 phone:390,844; do
    label=${size%%:*}; wh=${size#*:}
    chromium --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
      --window-size="$wh" --screenshot="$OUT/$label-$name.png" "$PREFIX$path" >/dev/null 2>&1
  done
  echo "shots: $name"
done
echo "shots: done, files in $OUT/"
