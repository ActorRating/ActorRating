"use client";
import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, Download, LogOut, Trash2 } from "lucide-react";
import { handleLogout } from "@/lib/auth";
import { useSession } from "@/components/providers/SessionProvider";
import { SignedInLayout } from "@/components/layout";
import { MemberHeader } from "@/components/cinema/MemberHeader";
import { InviteLinkCard } from "@/components/profile/InviteLinkCard";
import { LeaderboardOptInCard } from "@/components/profile/LeaderboardOptInCard";

type Props = { initialProfile: { email: string; username: string | null } };

export default function ProfileClient({
  initialProfile: { email, username },
}: Props) {
  const { user } = useSession();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState<"export" | "delete" | null>(null);
  const [error, setError] = useState("");
  async function act(action: "export" | "delete") {
    if (busy || (action === "delete" && !confirming)) return;
    setBusy(action);
    setError("");
    try {
      const response = await fetch("/api/user/" + action, {
        method: action === "export" ? "POST" : "DELETE",
      });
      if (!response.ok) throw Error();
      if (action === "delete") {
        await handleLogout();
        return;
      }
      const url = URL.createObjectURL(await response.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = `actor-rating-export-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setError(
        action === "delete"
          ? "Couldn’t delete your account. Please try again."
          : "Couldn’t export your data. Please try again.",
      );
    } finally {
      setBusy(null);
    }
  }
  return (
    <SignedInLayout>
      <div className="ar-member">
        <MemberHeader
          page="Profile"
          title={user?.name || username || "My account"}
        >
          {username && (
            <Link href={`/u/${username}`} className="ar-gold">
              View public profile <ArrowUpRight size={17} />
            </Link>
          )}
          <button className="ar-outline" onClick={() => handleLogout()}>
            <LogOut size={16} /> Sign out
          </button>
        </MemberHeader>
        <section className="ar-member-section">
          <h2>Account details</h2>
          <dl className="ar-identity">
            <div>
              <dt>Public username</dt>
              <dd>{username ? "@" + username : "Unassigned"}</dd>
            </div>
            <div>
              <dt>Email · Private</dt>
              <dd>{email}</dd>
            </div>
          </dl>
        </section>
        <section className="ar-member-section">
          <h2>Community</h2>
          <div className="ar-social-settings">
            <InviteLinkCard />
            <LeaderboardOptInCard />
          </div>
        </section>
        <section className="ar-member-section">
          <h2>Your data</h2>
          <div className="ar-setting">
            <div>
              <strong>Download your data</strong>
              <p>Save a JSON copy of your account and ratings.</p>
            </div>
            <button
              className="ar-outline"
              disabled={!!busy}
              onClick={() => act("export")}
            >
              <Download size={17} />
              {busy === "export" ? "Preparing…" : "Export data"}
            </button>
          </div>
          <div className="ar-setting">
            <div>
              <strong>Delete account</strong>
              <p>
                {confirming
                  ? "This permanently deletes your account. You can’t undo this action."
                  : "Permanently remove your account."}
              </p>
            </div>
            <div className="ar-actions">
              {confirming && (
                <button
                  className="ar-outline"
                  disabled={!!busy}
                  onClick={() => {
                    setConfirming(false);
                    setError("");
                  }}
                >
                  Cancel
                </button>
              )}
              {confirming ? (
                <button
                  key="confirm"
                  className="ar-outline ar-danger"
                  disabled={!!busy}
                  onClick={() => act("delete")}
                >
                  {busy === "delete" ? "Deleting…" : "Yes, delete my account"}
                </button>
              ) : (
                <button
                  key="start"
                  className="ar-outline ar-danger"
                  disabled={!!busy}
                  onClick={() => setConfirming(true)}
                >
                  <Trash2 size={17} /> Delete account
                </button>
              )}
            </div>
          </div>
          {error && <p role="alert">{error}</p>}
        </section>
      </div>
    </SignedInLayout>
  );
}
