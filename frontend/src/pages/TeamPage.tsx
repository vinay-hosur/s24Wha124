import { useEffect, useState } from "react";
import { ArrowRight, Check, Copy, KeyRound, Mail, RefreshCw, ShieldCheck, UsersRound } from "lucide-react";
import { Link } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { useWorkspace } from "../features/workspace/WorkspaceContext";
import { ApiError, api } from "../lib/api";
import type { InviteCode, WorkspaceMember } from "../types";

export function TeamPage() {
  const { activeWorkspace } = useWorkspace();
  const { user } = useAuth();
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [invite, setInvite] = useState<InviteCode | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isOwner = activeWorkspace?.owner_id === user?.id;

  useEffect(() => {
    if (!activeWorkspace) return;
    let alive = true;
    api.get<WorkspaceMember[]>(`/workspaces/${activeWorkspace.id}/members`).then((result) => {
      if (alive) { setMembers(result); setError(null); }
    }).catch((cause: unknown) => {
      if (alive) setError(cause instanceof Error ? cause.message : "Could not load team members.");
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [activeWorkspace]);

  async function generateInvite() {
    if (!activeWorkspace) return;
    setBusy(true);
    setError(null);
    try {
      setInvite(await api.post<InviteCode>(`/workspaces/${activeWorkspace.id}/invite-code`));
      setCopied(false);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not create an invitation code.");
    } finally {
      setBusy(false);
    }
  }

  async function copyInvite() {
    if (!invite) return;
    try {
      await navigator.clipboard.writeText(invite.code);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2200);
    } catch {
      setError("Clipboard access is unavailable. Select and copy the code instead.");
    }
  }

  return (
    <div className="page-content team-page">
      <div className="page-intro-row"><div><p className="kicker">BETTER, TOGETHER</p><h1>Your team</h1><p className="page-lede">The people who make this workspace what it is.</p></div><span className="team-count-pill"><UsersRound size={15} /> {members.length} {members.length === 1 ? "member" : "members"}</span></div>
      {error && <div className="inline-error">{error}</div>}
      <div className="team-layout">
        <section className="team-members-panel panel-card"><div className="section-heading compact"><div><p className="kicker">THE PEOPLE</p><h2>Workspace members</h2></div><span className="team-number">{members.length.toString().padStart(2, "0")}</span></div>
          {loading ? <div className="page-loader">Loading your team…</div> : members.length ? <div className="members-list">{members.map((member, index) => <article className="member-row" key={member.id}><div className={`member-avatar member-avatar-${index % 5}`}>{member.name.split(" ").map((part) => part[0]).slice(0, 2).join("").toUpperCase()}</div><div className="member-info"><b>{member.name}{member.id === user?.id && <span className="you-label">YOU</span>}</b><span>{member.email}</span></div><span className={`role-pill${member.role === "owner" ? " owner-role" : ""}`}>{member.role === "owner" && <ShieldCheck size={12} />}{member.role}</span></article>)}</div> : <div className="empty-preview"><b>Your team starts here.</b><p>Generate a code and bring someone into the workspace.</p></div>}
        </section>
        <aside className="invite-panel"><div className="invite-panel-art"><div className="invite-orbit" /><div className="invite-orbit inner" /><span>✳</span></div><p className="kicker">GROW YOUR CIRCLE</p><h2>Good work has<br />room for more.</h2><p>Invite a teammate with a short code. They can join after creating an account.</p>
          {isOwner ? <>
            {invite ? <div className="invite-code-panel"><span className="invite-code-label">YOUR INVITE CODE</span><div className="invite-code-row"><code>{invite.code}</code><button className="icon-button copy-button" onClick={() => void copyInvite()} aria-label="Copy invitation code" title="Copy invitation code">{copied ? <Check size={16} /> : <Copy size={16} />}</button></div><span className="invite-expiry">Expires {new Date(invite.expires_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span></div> : <div className="invite-code-empty"><KeyRound size={17} /><span>Shareable code appears here</span></div>}
            <button className="button button-primary invite-button" onClick={() => void generateInvite()} disabled={busy}>{busy ? "Generating…" : invite ? <><RefreshCw size={15} /> Regenerate code</> : <><Mail size={15} /> Generate invite code</>}<ArrowRight size={15} /></button>
            {invite && <button className="invite-copy-link" onClick={() => void copyInvite()}>{copied ? "Copied to clipboard" : "Copy code to share"}</button>}
          </> : <div className="invite-owner-note"><ShieldCheck size={16} /> Ask the workspace owner to generate an invitation code.</div>}
          <div className="invite-footnote"><Check size={13} /> Invitation codes expire after 14 days.</div>
        </aside>
      </div>
      <div className="team-bottom-note"><span>✳</span> Every good project begins with people who care. <Link to="/projects">See what you’re building <ArrowRight size={13} /></Link></div>
    </div>
  );
}

