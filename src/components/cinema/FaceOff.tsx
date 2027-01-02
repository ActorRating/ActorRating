import Image from "next/image";
import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, Shuffle, Swords } from "lucide-react";
import { trackFaceOff } from "@/lib/analytics";
import type { FaceOffPublicMatchup } from "@/lib/faceoff/types";

// Don't create a Face-Off session just because the homepage was viewed.
export function FaceOff() {
  const [match, setMatch] = useState<FaceOffPublicMatchup | null>(null);
  const [busy, setBusy] = useState(false);
  const [winner, setWinner] = useState("");
  const [error, setError] = useState("");
  async function play(action: "next" | "skip" | "vote", winnerId?: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      if (!match)
        trackFaceOff("faceoff_homepage_click", { source: "homepage" });
      const res =
        action === "next"
          ? await fetch("/api/faceoff/next?mode=performance", {
              cache: "no-store",
            })
          : await fetch("/api/faceoff/" + action, {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ matchupId: match?.id, winnerId }),
            });
      const body = await res.json();
      if (!res.ok) throw new Error();
      if (action === "vote" && body.accepted && winnerId) {
        setWinner(winnerId);
        trackFaceOff(
          "faceoff_vote_submitted",
          { mode: match?.mode, auth: "guest", choice_count: body.choiceCount },
          "vote:" + match?.id,
        );
      } else if (body.matchup) {
        setMatch(body.matchup);
        setWinner("");
        trackFaceOff(
          "faceoff_matchup_viewed",
          { mode: body.matchup.mode, auth: "guest" },
          "view:" + body.matchup.id,
        );
      } else {
        setError("No new matchup available. Try again later.");
        setMatch(null);
      }
    } catch {
      setError("Could not complete that action. Try again or open Face-Off.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <section id="vs" className="section">
      <div className="heading">
        <h2>
          <Swords />
          Face-Off
        </h2>
        <button
          className="link"
          disabled={busy}
          onClick={() => play(match && !winner ? "skip" : "next")}
        >
          <Shuffle />
          {busy ? "Loading…" : match ? "New match" : "Play Face-Off"}
        </button>
      </div>
      <div id="duel">
        {match
          ? [match.left, match.right].map((p) => (
              <button
                className={`pick ${p.id === winner ? "chosen" : ""}`}
                key={p.id}
                disabled={busy || !!winner}
                onClick={() => play("vote", p.id)}
              >
                {p.imageUrl && (
                  <Image
                    src={p.imageUrl}
                    alt=""
                    unoptimized
                    width={780}
                    height={440}
                  />
                )}
                {(!winner || winner === p.id) && (
                  <span className="vote">{winner ? "Your pick" : "Vote"}</span>
                )}
                <span className="detail">
                  <b>{p.name}</b>
                  <small>{p.filmTitle || p.subtitle}</small>
                </span>
              </button>
            ))
          : [
              ["ledger", "Heath Ledger", "The Dark Knight · 2008"],
              ["phoenix", "Joaquin Phoenix", "Joker · 2019"],
            ].map(([img, name, movie]) => (
              <Link
                key={name}
                className="pick"
                prefetch={false}
                href="/lists/ledger-vs-phoenix-joker-compared"
              >
                <Image
                  src={`/cinema/${img}.webp`}
                  width={1050}
                  height={590}
                  alt=""
                  unoptimized
                />
                <span className="vote">
                  Compare <ArrowUpRight />
                </span>
                <span className="detail">
                  <b>{name}</b>
                  <small>{movie}</small>
                </span>
              </Link>
            ))}
        <div className="seal">VS</div>
      </div>
      {error && (
        <p className="hint" role="alert">
          {error} <Link href="/faceoff">Open Face-Off</Link>
        </p>
      )}
      {winner && (
        <p className="hint" role="status">
          Vote recorded. <Link href="/faceoff">Continue playing →</Link>
        </p>
      )}
    </section>
  );
}
