#!/bin/sh
# Runs inside the container (./scripts/site shots [legacy]). Takes a desktop (1440x900)
# and a phone-width (390x844) screenshot of each page, in the light and the dark theme,
# named <desktop|phone>-<light|dark>-<page>.png.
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

# Theme: both sites pick the theme in the same inline head script. With nothing saved
# under the lucy-studio-theme localStorage key, it follows prefers-color-scheme. Each
# Chromium run gets a new empty profile (--user-data-dir), so forcing the color scheme decides
# the theme for both sites with no page script: --force-dark-mode reports "dark", and
# without it headless Chromium reports "light".
# Motion: --force-prefers-reduced-motion makes the shared CSS turn animations off, so
# the shots do not depend on when Chromium captures the frame.
# Timing: --virtual-time-budget=5000 lets page scripts run before the capture (island
# hydration, the ?project= and ?category= deep links), so both sites are shot settled.
# Anchors: a path with a #fragment (the category shots end in #work) is shot by
# scripts/shot-scroll.mjs instead. The CLI run captured those as one flat background
# colour on both sites. That script launches Chromium with the same flags, loads the page
# in real time, scrolls to the anchor in steps and captures over the DevTools protocol.
same=0
pairs=$(mktemp)
trap 'rm -f "$pairs"; [ -n "$SERVER" ] && kill "$SERVER" 2>/dev/null || true' EXIT
echo "$PAGES" | while read -r name path; do
  [ -n "$name" ] || continue
  for size in desktop:1440,900 phone:390,844; do
    label=${size%%:*}; wh=${size#*:}
    for theme in light dark; do
      shot="$OUT/$label-$theme-$name.png"
      case "$path" in
        *'#'*)
          node scripts/shot-scroll.mjs "$PREFIX$path" "$shot" "$wh" "$theme"
          continue
          ;;
      esac
      dark_flag=""
      [ "$theme" = dark ] && dark_flag=--force-dark-mode
      profile=$(mktemp -d)
      # $dark_flag is unquoted on purpose: when empty it must add no argument.
      # shellcheck disable=SC2086
      chromium --headless=new --no-sandbox --disable-gpu --hide-scrollbars --force-device-scale-factor=1 \
        --user-data-dir="$profile" --force-prefers-reduced-motion --virtual-time-budget=5000 $dark_flag \
        --window-size="$wh" --screenshot="$shot" "$PREFIX$path" >/dev/null 2>&1
      rm -rf "$profile"
    done
    echo "$OUT/$label-light-$name.png $OUT/$label-dark-$name.png" >> "$pairs"
  done
  echo "shots: $name"
done

# Identical light and dark files mean the color scheme was not forced.
while read -r light dark; do
  if cmp -s "$light" "$dark"; then echo "shots: $light and $dark are identical"; same=$((same+1)); fi
done < "$pairs"
if [ "$same" -gt 0 ]; then echo "shots: $same light/dark pairs are identical; the theme was not applied"; exit 1; fi
echo "shots: done, files in $OUT/"
