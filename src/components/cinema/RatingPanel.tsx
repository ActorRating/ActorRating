import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight, Check, Copy } from "lucide-react";
import {
  TurnstileWidget,
  useTurnstileSiteKey,
} from "@/components/auth/TurnstileWidget";
import {
  GUEST_RATING_LIMIT,
  type useGuestRatings,
} from "@/hooks/useGuestRatings";
import { useSession } from "@/components/providers/SessionProvider";
import type { HomeRole } from "@/lib/home-featured-performance";
import {
  COMMUNITY_CRITERION_LABELS,
  COMMUNITY_STAT_FIELDS,
} from "@/lib/ratings/community-stats";
import {
  getRatingTiming,
  trackRateSubmit,
  trackRatingSliderMoved,
  trackPerformanceViewed,
  trackFirstRatingComplete,
  trackShareRating,
} from "@/lib/analytics";
import { renderStar } from "./motion";

type Props = {
  role: HomeRole;
  roles: HomeRole[];
  guest: ReturnType<typeof useGuestRatings>;
  next: (p: HomeRole) => void;
  save: ReactNode;
};

function GoldStar({ score }: { score: number }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const value = useRef(score);
  useEffect(() => {
    value.current = score;
  }, [score]);
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    let frame = 0;
    function draw(now: number) {
      cancelAnimationFrame(frame);
      const phase = media.matches ? 0 : now / 1000;
      if (ref.current)
        renderStar(
          ref.current,
          Math.sin(phase) * 0.4 + (value.current - 7) * 0.09,
          -0.19 + 0.16 * Math.cos(phase),
          -0.18 + 0.1 * Math.sin(phase),
          phase,
        );
      if (!media.matches) frame = requestAnimationFrame(draw);
    }
    const change = () => draw(performance.now());
    change();
    media.addEventListener("change", change);
    return () => {
      cancelAnimationFrame(frame);
      media.removeEventListener("change", change);
    };
  }, []);
  return (
    <canvas ref={ref} width={210} height={210} className="sculpt" aria-hidden />
  );
}

export function RatingPanel({ role: p, roles, guest, next, save }: Props) {
  const { status } = useSession();
  const siteKey = useTurnstileSiteKey();
  const unavailable = !siteKey && process.env.NODE_ENV === "production";
  const verification = Boolean(siteKey) || unavailable;
  const previous = guest.ratings.find(
    (r) => r.actorId === p.ids?.actorId && r.movieId === p.ids?.movieId,
  );
  const scores = previous ? COMMUNITY_STAT_FIELDS.map((k) => previous[k]) : [];
  const [deep, setDeep] = useState(() => new Set(scores).size > 1);
  const [values, setValues] = useState<Array<number | null>>(() =>
    scores.length
      ? [Math.round(scores.reduce((a, b) => a + b, 0) / 5), ...scores]
      : Array(6).fill(null),
  );
  const [token, setToken] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [error, setError] = useState("");
  const [phase, setPhase] = useState<"input" | "pending" | "saved">("input");
  const [copied, setCopied] = useState("");
  const [manual, setManual] = useState("");
  const tracked = useRef(false);
  const moved = useRef(false);
  const trap = useRef<HTMLInputElement>(null);
  const pending = phase === "pending";
  const entry = {
    actor: p.actor,
    movie: p.movie,
    year: p.year,
    auth_status: "guest" as const,
  };
  useEffect(() => {
    if (!tracked.current) {
      tracked.current = true;
      trackPerformanceViewed({
        actor: p.actor,
        movie: p.movie,
        year: p.year,
        auth_status: "guest",
      });
    }
  }, [p]);
  const dims = deep ? values.slice(1) : Array<number | null>(5).fill(values[0]);
  const ready = dims.every((v) => v !== null);
  const score = ready
    ? Number((dims.reduce<number>((a, v) => a + (v ?? 0), 0) / 50).toFixed(1))
    : 0;
  const delta = p.score ? Number((score - Number(p.score)).toFixed(1)) : null;
  const available = roles.filter(
    (r) =>
      r.ids &&
      r.image !== p.image &&
      !guest.ratings.some(
        (g) => g.actorId === r.ids?.actorId && g.movieId === r.ids?.movieId,
      ),
  );
  const suggestion = available.find((r) => r.movie === p.movie) ?? available[0];
  const complete = ready && (!verification || !!token);
  const busy = useRef(false);
  async function submit() {
    if (!complete || !p.ids || busy.current || status !== "unauthenticated")
      return;
    busy.current = true;
    setError("");
    setPhase("pending");
    const [
      emotionalRangeDepth,
      characterBelievability,
      technicalSkill,
      screenPresence,
      chemistryInteraction,
    ] = dims as number[];
    const payload = {
      ...p.ids,
      emotionalRangeDepth,
      characterBelievability,
      technicalSkill,
      screenPresence,
      chemistryInteraction,
    };
    try {
      const res = await fetch("/api/ratings/guest", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...payload,
          turnstileToken: token,
          website: trap.current?.value ?? "",
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(
          res.status === 429
            ? "Please wait before rating again."
            : res.status === 403
              ? "Verification failed. Please try again."
              : "Could not save this rating. Please try again.",
        );
        setPhase("input");
        return;
      }
      guest.addRating({
        ...payload,
        actorName: p.actor,
        movieTitle: p.movie,
        movieYear: p.year,
        timestamp: new Date().toISOString(),
      });
      setPhase("saved");
      trackRateSubmit({
        ...entry,
        overall_score: score,
        rating_timing: getRatingTiming({
          authStatus: "guest",
          guestRatingsBeforeSubmit: guest.count,
          hasExistingRating: !!previous,
        }),
      });
      if (data.firstRating) trackFirstRatingComplete();
    } catch {
      setPhase("input");
      setError(
        "Could not save this rating. Check your connection and try again.",
      );
    } finally {
      busy.current = false;
      setToken(null);
      setAttempt((n) => n + 1);
    }
  }
  async function copy() {
    const text = `I gave ${p.actor} ${score.toFixed(1)}/10 for playing ${p.role} in ${p.movie}. What would you give this performance? ${new URL(p.href, location.origin)}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied("Copied");
      trackShareRating("clipboard", {
        surface: "rate_success",
        share_url_kind: "rate_slug",
      });
    } catch {
      setManual(text);
    }
  }
  function select(i: number, v: number) {
    if (!moved.current) {
      moved.current = true;
      trackRatingSliderMoved({ ...entry, score: v / 10 });
    }
    setValues((old) => old.map((val, j) => (j === i ? v : val)));
  }
  return (
    <>
      <div className="cover">
        <Image
          unoptimized
          src={`/cinema/${p.image}.webp`}
          width={1050}
          height={590}
          alt=""
        />
        <div>
          <h2 id="panelTitle">{p.actor}</h2>
          <p>
            {p.movie} · {p.year} · {p.role}
          </p>
        </div>
      </div>
      {phase === "saved" ? (
        <div className="box outcome">
          <div className="receipt" role="status">
            <Check />
            Rating saved
          </div>
          <div className="compare">
            <div>
              Your score<b>{score.toFixed(1)}</b>
            </div>
            <div>
              Community<b>{p.score ?? "—"}</b>
            </div>
          </div>
          <p className="diff">
            {delta === null
              ? "More ratings needed for a public score."
              : delta === 0
                ? "You matched the average."
                : `${Math.abs(delta)} ${Math.abs(delta) === 1 ? "point" : "points"} ${delta > 0 ? "above" : "below"} the average.`}
          </p>
          {p.score && (
            <p className="hint">Based on {p.count} member ratings.</p>
          )}
          <div className="responses">
            <button className="secondary" onClick={copy}>
              <Copy />
              {copied || "Copy my take"}
            </button>
            <button
              className="link"
              onClick={() => {
                setCopied("");
                setManual("");
                setPhase("input");
              }}
            >
              Edit rating
            </button>
          </div>
          {manual && (
            <div id="manual">
              <textarea
                aria-label="Copy your take"
                value={manual}
                readOnly
                onFocus={(e) => e.target.select()}
              />
            </div>
          )}
          {suggestion && guest.count < GUEST_RATING_LIMIT && (
            <button className="suggest" onClick={() => next(suggestion)}>
              <Image
                unoptimized
                alt=""
                src={`/cinema/${suggestion.image}.webp`}
                width={64}
                height={78}
                style={{ objectPosition: suggestion.focus + "% center" }}
              />
              <span>
                <small>Rate next</small>
                <b>{suggestion.actor}</b>
                {suggestion.movie} · {suggestion.year}
              </span>
              <ArrowRight />
            </button>
          )}
          <Link href="/auth/register" className="join">
            Create a free account to keep your ratings
          </Link>
        </div>
      ) : (
        <div className="box rate">
          <div className="tabs">
            <button
              disabled={pending}
              aria-pressed={!deep}
              onClick={() => setDeep(false)}
            >
              Quick rate
            </button>
            <button
              disabled={pending}
              aria-pressed={deep}
              onClick={() => setDeep(true)}
            >
              Five criteria
            </button>
          </div>
          <div className="result">
            <GoldStar score={ready ? score : 5} />
            <div>
              <span>Your rating</span>
              <div>
                <strong>{ready ? score.toFixed(1) : "–"}</strong> / 10
              </div>
            </div>
          </div>
          <div id="sliders">
            {(deep
              ? COMMUNITY_STAT_FIELDS.map((k) => COMMUNITY_CRITERION_LABELS[k])
              : ["Overall performance"]
            ).map((label, j) => {
              const i = deep ? j + 1 : 0,
                v = values[i];
              return (
                <label key={label}>
                  <span className="between">
                    {label}
                    <output>{v == null ? "–" : (v / 10).toFixed(1)}</output>
                  </span>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={1}
                    aria-label={label}
                    aria-valuetext={
                      v == null
                        ? "Not scored"
                        : (v / 10).toFixed(1) + " out of ten"
                    }
                    value={v ?? 50}
                    disabled={pending}
                    className={v == null ? "pristine" : ""}
                    style={{
                      backgroundSize: "100% 5px",
                      backgroundImage:
                        v == null
                          ? undefined
                          : `linear-gradient(90deg,var(--gold) ${v}%,#3c3d42 ${v}%)`,
                    }}
                    onChange={(e) => select(i, e.currentTarget.valueAsNumber)}
                    onPointerUp={(e) =>
                      select(i, e.currentTarget.valueAsNumber)
                    }
                    onKeyDown={(e) => {
                      if (["Enter", " "].includes(e.key)) {
                        e.preventDefault();
                        select(i, e.currentTarget.valueAsNumber);
                      }
                    }}
                  />
                </label>
              );
            })}
          </div>
          <input
            ref={trap}
            type="text"
            className="sr-only"
            aria-hidden
            tabIndex={-1}
            name="website"
            autoComplete="off"
          />
          <TurnstileWidget
            key={attempt}
            onToken={setToken}
            className="flex justify-center"
          />
          {error && (
            <p className="hint" role="alert">
              {error}
            </p>
          )}
          <div className="actions">
            <button
              className="primary"
              disabled={!complete || pending || status !== "unauthenticated"}
              onClick={submit}
            >
              {unavailable
                ? "Guest rating unavailable"
                : pending
                  ? "Saving…"
                  : !ready
                    ? deep
                      ? "Set all five scores"
                      : "Choose a score"
                    : !complete
                      ? "Verifying…"
                      : previous
                        ? "Update rating"
                        : "Save rating"}
            </button>
            {save}
          </div>
          <a className="join" href={p.href}>
            Full rating page and reviews
          </a>
        </div>
      )}
    </>
  );
}
