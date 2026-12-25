# Agentara on Google Cloud

The production installation runs in Singapore. Share the base Cloud Run HTTPS URL. The same origin serves `/mission` and the temporary `/v/<id>/` links. In this checkout the private owner sign-in token is in `.pilot/owner-token`. Keep this file out of Git. Production has a point-in-time copy of the local valley. Subsequent changes stay on the server that made them.

## Request path

1. The public Cloud Run service `agentara` has zero minimum instances, one maximum instance, a 3,500-second request timeout, request-based billing and Direct VPC egress for private ranges. It proxies the live town, including compressed event streams. Long-lived connections can incur Cloud Run costs. The entry page requires a deliberate click, a same-origin request, an expiring cookie and a rate check. These deter incidental starts and do not guarantee a spending cap against automation.
2. The gateway service account `agentara-wake` has a custom role granting instance get and start on the Agentara VM only. When the backend is offline, opening the page alone leaves the VM off. The gateway shares one in-flight start request and waits for any previous shutdown. It retries readiness until the town can load. The gateway contains no provider keys or owner token.
3. A private firewall rule admits TCP 4174 from the gateway network tag. SSH uses Google IAP. The VM has no Google service account attached. PostgreSQL 16 is published only on loopback port 55432. The web service runs as an unprivileged numeric user with a read-only container filesystem. The main DB, app and configuration live on the 25 GB boot disk. The full 4-vCPU, 16 GB E2 standard VM is available to the two containers and OS.
4. Every boot starts the main valley paused. Only the owner can resume via Mission Control. Ten minutes of inactivity pauses the main clock. Guest sessions expire after 20 minutes of inactivity. The host checks the private `/_power` endpoint every 15 seconds, checks again three seconds later and powers off only if no guest world or outstanding work remains. A failed health check blocks automated shutdown. Monitor errors and compute hours in GCP. An active user can keep the machine running.
5. A daily snapshot policy covers the boot disk, with seven-day retention. Snapshots contain the database and server secrets together. Restrict access accordingly. A reboot, VM stop or application restart invalidates all temporary links. The public AI allowance covers the permanent valley only. Each guest host supplies any model keys for their own valley.

## Operations

### Deploys from GitHub main

The [Deploy Agentara workflow](../../.github/workflows/deploy.yml) runs the Node and PostgreSQL session tests on every push to `main`. A successful run builds commit-labeled images, stages the Cloud Run revision without traffic, backs up PostgreSQL on the VM, and switches the backend. It compares the saved world and accounting digests before and after switching. Once the gateway receives traffic, the workflow compares the public player, Mission Control, and favicon assets against the release build.

GitHub authenticates with the `agentara-github` Workload Identity pool. It accepts the designated deploy workflow on `mk-tdev/agentara` main. The `AGENTARA_SSH_HOST_KEY` repository variable pins the Agentara VM's public host key. The workflow waits for guest valleys, conversations, and provider calls to finish before restarting. A newer main commit supersedes an older run that has yet to deploy.

Use **Run workflow** on `main` to retry a failed release. A failed cutover restores the previous service, and production restarts paused. If a release intentionally changes persisted data, rehearse it against an isolated restore and use the controlled release procedure below so the expected change is verified explicitly.

Use the intended GCP project explicitly. The production instance is `agentara` in `asia-southeast1-b`. The service is in `asia-southeast1`. Use a separate SSH known-hosts record for this boot disk if the local Google SSH record predates the migration. Verify the host fingerprint through IAP.

On the VM, inspect health with the commands below. Keep the resulting records and all logs private.

```sh
sudo systemctl status agentara.service agentara-idle.timer
sudo docker ps
curl --fail http://127.0.0.1:4174/_power
sudo journalctl -u agentara.service -u agentara-idle.service --since today
```

For planned maintenance, stop the idle timer, check that the guest count is zero and pause the clock. Stop the app through systemd before stopping PostgreSQL. Start the timer again when done. A provider call already in flight can still be billed. Billing credits and the in-app AI allowance are independent.

- The app build context is the project root with only `package.json`, `package-lock.json`, `server/`, `src/`, `assets/`, `dist/` and `deploy/gcp/Dockerfile`. Run `npm run build` before packaging. Never upload the full working tree. Use `docker build -f deploy/gcp/Dockerfile -t agentara:current .` from that limited context on the VM.
- The existing Docker container `agentara` uses host networking, init, no restart policy, all capabilities dropped, a 45-second stop timeout, and the root-managed runtime file `/srv/agentara/private/valley.env` mounted read-only at `/run/valley.env` for UID 28999. Recreate the stopped app container to use a new image. The systemd unit supervises it after PostgreSQL is ready. The separate `agentara-postgres` container starts with Docker and uses `/srv/agentara/data`. Never overwrite that directory with a development save.
- The Cloud Run image is built only from `deploy/gcp/gateway/` for Linux amd64. Deploy new immutable revisions using the existing service configuration. Preserve `PUBLIC_URL`, `GCP_PROJECT`, `GCP_VM`, `GCP_ZONE`, `VALLEY_IP`, the wake identity and the VPC network tag. A DNS change requires updating both the VM and gateway canonical origin.
- Test a new release with `npm test` and `npm run test:sessions` using local Docker. Verify anonymous control requests fail, the signed-in owner can read their dashboard, visitor links cannot administer guest valleys, and opening a sleeping valley never resumes paid AI.


### Offline release and rollback

For a VM with the existing image and the same dependency and asset manifests, use `Dockerfile.offline` to build without registry or npm access. From a clean build directory, list the SHA-256 checksums of package-lock.json and all tracked assets in SHA256SUMS. Send only that manifest, package.json, server, src, dist and the Dockerfile to a private staging directory. Build with `docker build --network=none -f Dockerfile.offline -t agentara:REVISION .`. A changed lock or asset requires the full normal build. Keep the old container stopped and renamed until verification passes. Reuse its restricted flags and read-only runtime mount. Never include the runtime file in a build.

With the app running paused, run `sudo docker exec -i agentara node --env-file=/run/valley.env --input-type=module < deploy/gcp/verify.mjs`. The script signs out its own session. Compare the pre- and post-rollout digest and counts privately. If the new service fails, stop it, rename it aside, rename the previous container back to agentara and start the unit. Verify health and restart the idle timer. Follow [recovery procedures](../../docs/phase-2/operations.md#phase-2a-recovery-drill) if any new write was accepted. The gateway requires a separate revision only when its payload or configuration changes.

For Phase 2B, add `-e VERIFY_LIVING_MINDS=1` to docker exec on the new build to check all 50 resident records. By default the check requires no connected visitors. Use `-e VERIFY_RECONNECT=1` only for an approved graceful restart with main pages connected. Active interactions end at restart. Always require a paused clock, no temporary worlds and no pending calls. Save, back up PostgreSQL and verify the archive before replacing the container.

For Phase 2C, keep VERIFY_LIVING_MINDS=1 on both images and add VERIFY_SOCIETY=1 on the candidate only. It checks the owner-only shared calendar, correspondence, custody and ferry records. Use the saved clock and history comparison on the same database before and after. Build from the checked out source and existing verified asset manifest. Keep the previous image and private backup through the rollback window.

For Phase 2E, keep VERIFY_LIVING_MINDS=1, VERIFY_SOCIETY=1 and VERIFY_OBSERVATION=1 on the Phase 2D baseline and candidate. Add VERIFY_COMMITMENTS=1 on the candidate to check the four attendance and outcome counters. Run with zero streams. Rehearse a restored copy through baseline, upgrade, rollback and reopening before switching the service. Existing plans load without schema changes. Never infer old attendance from a scheduled time.

An isolated paid trial uses its own ledger. Set PHASE2_TRIAL_DAY (UTC YYYY-MM-DD) and PHASE2_TRIAL_USD (the combined estimated cost for that date) on the main app container to reserve that amount against the same daily ceiling. The adjustment expires at UTC midnight and never affects guest worlds. Keep the trial transcripts out of the permanent save.
