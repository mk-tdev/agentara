#!/usr/bin/env bash
set -euo pipefail
umask 077
cd -- "$(dirname -- "$0")"

mode=$1
revision=$2
[[ $revision =~ ^[0-9a-f]{40}$ ]]
short=${revision:0:12}
registry=asia-southeast1-docker.pkg.dev
port=http://127.0.0.1:4174
exec 9>"$HOME/.agentara-rollout.lock"
flock -n 9

current_revision() {
  sudo docker inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' agentara
}

ready() {
  for attempt in {1..25}; do
    if curl -fsS --max-time 3 "$port/_power" 2>/dev/null | grep -q '"ready":true'; then
      return
    fi
    sleep 2
  done
  echo 'Agentara did not become ready.' >&2
  return 1
}

state() {
  sudo docker exec -i -e "AGENTARA_RELEASE_PAUSE=${1:-0}" agentara node --env-file=/run/valley.env --input-type=module < release-state.mjs
}

verify() {
  sudo docker exec -i -e VERIFY_DEPLOY=1 -e VERIFY_RECONNECT=1 -e VERIFY_LIVING_MINDS=1 -e VERIFY_SOCIETY=1 -e VERIFY_OBSERVATION=1 -e VERIFY_OPERATIONS=1 -e VERIFY_COMMITMENTS=1 agentara node --env-file=/run/valley.env --input-type=module < verify.mjs
}

rollback() {
  local previous
  read -r previous < previous-container
  [[ $previous =~ ^agentara-before-[0-9a-f]{12}-[0-9TZ]+$ ]]
  sudo docker inspect "$previous" >/dev/null
  sudo systemctl stop agentara.service
  if sudo docker inspect agentara >/dev/null 2>&1; then
    sudo docker rename agentara "agentara-failed-$short-$(date -u +%Y%m%dT%H%M%SZ)"
  fi
  sudo docker rename "$previous" agentara
  sudo docker tag "$(sudo docker inspect --format '{{.Image}}' agentara)" agentara:current
  sudo systemctl start agentara.service
  ready
}

if [[ $mode == rollback ]]; then
  if [[ $(current_revision) != "$revision" || ! -s previous-container ]]; then
    exit
  fi
  sudo systemctl stop agentara-idle.timer
  trap 'sudo systemctl start agentara-idle.timer' EXIT
  rollback
  exit
fi

[[ $mode == apply ]]
image=$3
bundle=$4
[[ $image =~ ^asia-southeast1-docker\.pkg\.dev/yourstorieslive-i18n-pta/agentara/valley-app@sha256:[0-9a-f]{64}$ ]]
[[ $bundle =~ ^[0-9a-f]{64}$ ]]
if [[ $(current_revision) == "$revision" ]]; then
  ready
  exit
fi

config=$(mktemp -d)
stopped=false
complete=false
timer_stopped=false
finish() {
  local result=$?
  trap - EXIT
  set +e
  if $stopped && ! $complete; then
    if sudo docker inspect "$(cat previous-container)" >/dev/null 2>&1; then
      rollback || result=1
    else
      sudo systemctl start agentara.service || result=1
    fi
  fi
  if $timer_stopped; then sudo systemctl start agentara-idle.timer || result=1; fi
  sudo rm -f -- "$config/config.json"
  sudo rmdir -- "$config"
  exit "$result"
}
trap finish EXIT
trap 'exit 130' HUP INT TERM

sudo -n docker --config "$config" login -u oauth2accesstoken --password-stdin "$registry"
sudo -n docker --config "$config" pull "$image"
[[ $(sudo docker image inspect --format '{{index .Config.Labels "org.opencontainers.image.revision"}}' "$image") == "$revision" ]]

sudo systemctl stop agentara-idle.timer
timer_stopped=true
for attempt in {1..60}; do
  if [[ $(state) == clear ]]; then break; fi
  sleep 10
done
[[ $(state 1) == clear ]]
verify > baseline.json

stamp=$(date -u +%Y%m%dT%H%M%SZ)
sudo install -d -m 700 /srv/agentara/ci-backups
backup="/srv/agentara/ci-backups/valley-$short-$stamp.dump"
sudo docker exec agentara-postgres pg_dump -Fc -U agentara -d valley | sudo tee "$backup" >/dev/null
sudo chmod 600 "$backup"
sudo bash -c 'docker exec -i agentara-postgres pg_restore --list < "$1"' bash "$backup" > backup.toc
grep -q 'TABLE DATA agentara town ' backup.toc
[[ $(state) == clear ]]

previous="agentara-before-$short-$stamp"
printf '%s\n' "$previous" > previous-container
stopped=true
sudo systemctl stop agentara.service
sudo docker rename agentara "$previous"
sudo docker create --name agentara --network host --init --read-only --cap-drop ALL --security-opt no-new-privileges --stop-timeout 45 --restart no --mount type=bind,src=/srv/agentara/private/valley.env,dst=/run/valley.env,readonly "$image" >/dev/null
sudo systemctl start agentara.service
ready
verify > candidate.json
cmp -s baseline.json candidate.json || { echo 'Saved valley or accounting changed unexpectedly.' >&2; exit 1; }
[[ $(curl -fsS --max-time 25 "$port/main.js" | sha256sum | cut -d' ' -f1) == "$bundle" ]]
sudo docker tag "$image" agentara:current
complete=true
printf 'Verified backend %s with rollback container %s\n' "$revision" "$previous"
