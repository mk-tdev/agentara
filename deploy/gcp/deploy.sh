#!/usr/bin/env bash
set -euo pipefail
shopt -s inherit_errexit

revision=$1
[[ $revision =~ ^[0-9a-f]{40}$ && $(git rev-parse HEAD) == "$revision" ]]
project=yourstorieslive-i18n-pta
region=asia-southeast1
zone=asia-southeast1-b
registry="$region-docker.pkg.dev"
repository="$registry/$project/agentara"
origin=https://agentara-1055174978166.asia-southeast1.run.app
vm=agentara
gateway=agentara
remote_dir="agentara-ci-${GITHUB_RUN_ID:?}-${GITHUB_RUN_ATTEMPT:?}"
revision_suffix="ci-${revision:0:12}-${GITHUB_RUN_ID}-${GITHUB_RUN_ATTEMPT}"
gateway_revision="$gateway-$revision_suffix"
[[ ${AGENTARA_SSH_HOST_KEY:?} =~ ^ssh-ed25519\ [A-Za-z0-9+/=]+$ ]]

latest() {
  local remote_head
  remote_head=$(git ls-remote --exit-code origin refs/heads/main | cut -f1)
  if [[ $remote_head != "$revision" ]]; then
    echo 'A newer commit is on main. The newer run will deploy after its tests pass.'
    exit 0
  fi
}

latest
work=$(mktemp -d)
backend_changed=false
traffic_changed=false
complete=false

vm_args=("--project=$project" "--zone=$zone" --tunnel-through-iap --strict-host-key-checking=yes "--ssh-key-file=$work/ssh" --quiet)
run_args=("--project=$project" "--region=$region" --quiet)

remote() {
  gcloud compute ssh "agentara-ci@$vm" "${vm_args[@]}" --ssh-key-expire-after=30m "--command=$1"
}

finish() {
  local result=$?
  trap - EXIT
  set +e
  if ! $complete; then
    if $traffic_changed; then
      gcloud run services update-traffic "$gateway" "${run_args[@]}" "--to-revisions=$old_traffic" || result=1
    fi
    if $backend_changed; then
      remote "bash $remote_dir/rollout.sh rollback $revision" || result=1
    fi
  fi
  rm -f -- "$work/ssh" "$work/ssh.pub"
  exit "$result"
}
trap finish EXIT
trap 'exit 130' HUP INT TERM

export DOCKER_CONFIG="$work/docker"
mkdir -m 700 "$DOCKER_CONFIG"
gcloud auth configure-docker "$registry" --quiet
mkdir -p "$work/app/deploy/gcp"
git archive "$revision" package.json package-lock.json server src assets deploy/gcp/Dockerfile | tar -x -C "$work/app"
cp -r dist "$work/app/"

publish() {
  local image=$1
  local context=$2
  local dockerfile=$3
  local digest
  docker build --label "org.opencontainers.image.revision=$revision" -t "$image" -f "$dockerfile" "$context" >&2
  docker push "$image" >&2
  digest=$(docker image inspect --format '{{index .RepoDigests 0}}' "$image")
  [[ $digest =~ @sha256:[0-9a-f]{64}$ ]] || return 1
  printf '%s\n' "$digest"
}

app_image=$(publish "$repository/valley-app:$revision" "$work/app" "$work/app/deploy/gcp/Dockerfile")
gateway_image=$(publish "$repository/valley-entry:$revision" deploy/gcp/gateway deploy/gcp/gateway/Dockerfile)
main_hash=$(sha256sum dist/main.js | cut -d' ' -f1)
latest

old_traffic=$(gcloud run services describe "$gateway" "${run_args[@]}" --format=json | jq -er '[.status.traffic[] | select((.percent // 0) > 0) | "\(.revisionName)=\(.percent)"] | join(",") | select(length > 0)')
gcloud run deploy "$gateway" "${run_args[@]}" "--image=$gateway_image" --no-traffic "--revision-suffix=$revision_suffix"
gcloud run revisions describe "$gateway_revision" "${run_args[@]}" --format=json | jq -e '.status.conditions | any(.type == "Ready" and .status == "True")' >/dev/null

vm_state=$(gcloud compute instances describe "$vm" --project="$project" --zone="$zone" --format='value(status)')
if [[ $vm_state == TERMINATED ]]; then
  gcloud compute instances start "$vm" --project="$project" --zone="$zone" --quiet
fi
for attempt in {1..30}; do
  if [[ $(curl -sS --max-time 4 -o /dev/null -w '%{http_code}' "$origin/_ready") == 204 ]]; then break; fi
  sleep 3
done
[[ $(curl -sS --max-time 5 -o /dev/null -w '%{http_code}' "$origin/_ready") == 204 ]]

mkdir -m 700 -p "$HOME/.ssh"
printf 'compute.7822484322197992498 %s\n' "$AGENTARA_SSH_HOST_KEY" > "$HOME/.ssh/google_compute_known_hosts"
ssh-keygen -q -t rsa -b 3072 -N '' -f "$work/ssh"
remote "install -d -m 700 $remote_dir"
gcloud compute scp deploy/gcp/rollout.sh deploy/gcp/release-state.mjs deploy/gcp/verify.mjs "agentara-ci@$vm:$remote_dir/" "${vm_args[@]}"
latest
backend_changed=true
gcloud auth print-access-token | remote "bash $remote_dir/rollout.sh apply $revision $app_image $main_hash"

traffic_changed=true
gcloud run services update-traffic "$gateway" "${run_args[@]}" "--to-revisions=$gateway_revision=100"
for asset in main.js mission.js agentara-icon.png; do
  curl -fsS --retry 5 --retry-delay 2 --max-time 25 "$origin/$asset" > "$work/public-$asset"
  cmp -s "dist/$asset" "$work/public-$asset" || { echo "Public asset differs: $asset" >&2; exit 1; }
done
[[ $(curl -fsS --max-time 10 -o /dev/null -w '%{http_code}' "$origin/_ready") == 204 ]]
for path in / /mission '/?rest'; do
  curl -fsS --max-time 10 "$origin$path" > "$work/public-page.html"
  grep -Fq '/agentara-icon.png' "$work/public-page.html"
done
[[ $(curl -sS --max-time 10 -o /dev/null -w '%{http_code}' -H 'Content-Type: application/json' --data '{"action":"overview"}' "$origin/control") == 401 ]]
complete=true
printf 'Verified %s live at %s\n' "$revision" "$origin"
