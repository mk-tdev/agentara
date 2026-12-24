import React, { useEffect, useState } from "react";
import { Copy, Check, ArrowUpRight, MountainSnow, Link2 } from "lucide-react";
import { scope, invite, endValley } from "./session.js";
import "./valleys.css";
export function Valleys() {
  const [owner, role] = useState(false),
    [message, say] = useState(""),
    [busy, wait] = useState(false),
    [copied, done] = useState(false);
  useEffect(() => {
    if (scope)
      fetch(scope + "/access", { cache: "no-store" })
        .then((r) => r.json())
        .then((v) => role(v.owner))
        .catch(() => say("Unable to check your access."));
  }, []);
  async function create() {
    wait(true);
    say("");
    try {
      const res = await fetch("/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: "{}",
      });
      const v = await res.json();
      if (!res.ok) throw Error(v.error || "Could not open a new valley.");
      location.assign(v.url + "#host");
    } catch (e) {
      say(e.message);
      wait(false);
    }
  }
  return (
    <div className="valleys">
      <div className="valley-print" aria-hidden="true">
        <svg viewBox="0 0 380 95" preserveAspectRatio="xMidYMax slice">
          <rect width="380" height="95" fill="#d4e7df" />
          <circle cx="270" cy="32" r="19" fill="#f7ba6a" />
          <path
            fill="#89a9aa"
            d="M0 70 50 30 63 40 112 5 147 40 166 27 207 59 254 43 270 52 304 20 342 56 380 29V95H0Z"
          />
          <path
            fill="#fff9e6"
            d="M84 25 112 5 136 29 114 19 110 29 102 20 84 25M286 37 304 20 323 38 305 30 301 34 298 30Z"
          />
          <path fill="#497d76" d="M0 27 Q82 44 142 65T245 60L380 35V95H0Z" />
          <path fill="#89beba" d="M80 72H344L380 95H0Z" />
          <path fill="#fff8dc" d="M226 77h58l-40 2zm-35 10h76l-52 2z" />
          <path
            fill="#204c46"
            d="M0 55 163 75 44 81 89 95H0ZM380 48 278 76 380 91Z"
          />
          {[8, 25, 36, 64, 132, 308, 323, 341, 355, 373].map((x, i) => (
            <path
              key={x}
              transform={
                "translate(" +
                x +
                "," +
                (x < 60 || x > 340 ? 64 : 72) +
                ") scale(" +
                (0.55 + ((i * 7) % 11) / 12) +
                ")"
              }
              d="M0-30 -6-16 -3-17 -10-4 -2-6 -2 4H2V-6L10-4 3-17 6-16Z"
              fill="#204c46"
            />
          ))}
          <path
            fill="#fff3cf"
            d="M80 70V56l9-7 10 8v14zm22 0V60l7-6 10 7v10z"
          />
          <path
            stroke="#af593b"
            strokeWidth="4"
            fill="none"
            d="M77 58l12-10 12 10m-1 4 10-9 11 9"
          />
          <path stroke="#204c46" strokeWidth="4" d="M91 71V60m20 11v-7" />
        </svg>
      </div>
      <h3>
        {!scope ? "Main valley" : owner ? "Your guest valley" : "Guest valley"}
      </h3>
      <p>
        {!scope
          ? "Everyone here shares the same town. Only the owner controls the clock and the residents."
          : owner
            ? "You’re the host on this browser. The valley starts in simulation mode with no API charges."
            : "You’re visiting a separate town. Only its creator can manage the residents."}
      </p>
      {scope && (
        <p className="valley-note">
          After 20 minutes without activity, this valley, its keys and its
          invite link are deleted.
        </p>
      )}
      {owner && (
        <a className="valley-launch" href={scope + "/mission#system"}>
          Open Mission Control <ArrowUpRight size={17} />
        </a>
      )}
      {owner && (
        <p>
          To enable AI, save your own OpenAI, Claude or Gemini key and select a
          model in System. Guests use your allowance.
        </p>
      )}
      <h4>
        <Link2 size={17} /> Invite visitors
      </h4>
      <p>
        Anyone with this link can watch, walk and talk. It gives no access to
        Mission Control.
      </p>
      <div className="valley-link">
        <input
          aria-label="Visitor link"
          value={invite}
          readOnly
          onFocus={(e) => e.target.select()}
        />
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(invite);
              done(true);
              say("Visitor link copied.");
            } catch {
              say("Select the link to copy it.");
            }
          }}
        >
          {copied ? <Check size={15} /> : <Copy size={15} />}{" "}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      {!owner && (
        <>
          <hr />
          <h3>Start your own valley</h3>
          <p>
            Begin on day one with 50 residents and your own Mission Control.
            Play free with local routines and scripted replies, or connect your
            own model keys.
          </p>
          <p>
            Temporary valleys close after 20 minutes of inactivity. Keep this
            browser to manage yours.
          </p>
          <button className="valley-launch" disabled={busy} onClick={create}>
            <MountainSnow size={18} />
            {busy ? "Preparing your valley…" : "Create a valley"}
          </button>
        </>
      )}
      <p role="status">{message}</p>
      {scope ? (
        <div className="valley-exits">
          <a href="/">Back to main valley</a>
          {owner && (
            <button onClick={() => endValley().catch((e) => say(e.message))}>
              End valley
            </button>
          )}
        </div>
      ) : (
        <a href="/mission">Owner sign in</a>
      )}
    </div>
  );
}
