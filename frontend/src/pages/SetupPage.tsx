import { useState, type FormEvent } from "react";
import { ArrowRight, Check, KeyRound, Plus, UsersRound } from "lucide-react";
import { ApiError, api } from "../lib/api";
import { useWorkspace } from "../features/workspace/WorkspaceContext";
import { useAuth } from "../features/auth/AuthContext";
import type { Workspace } from "../types";
import { Brand } from "./AuthPage";

export function SetupPage() {
  const { user, logout } = useAuth();
  const { refreshWorkspaces } = useWorkspace();
  const [mode, setMode] = useState<"create" | "join">("create");
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [code, setCode] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post<Workspace>("/workspaces", { name, description });
      await refreshWorkspaces();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not create your workspace.");
    } finally {
      setBusy(false);
    }
  }

  async function handleJoin(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post<Workspace>("/workspaces/join", { code: code.trim().toUpperCase() });
      await refreshWorkspaces();
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not join this workspace.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="setup-screen">
      <header className="setup-topbar"><Brand /><button className="text-button" onClick={() => void logout()}>Sign out</button></header>
      <section className="setup-content">
        <div className="setup-welcome"><span className="welcome-icon"><UsersRound size={20} /></span><p className="kicker">Good to have you, {user?.name.split(" ")[0]}</p><h1>Where should we<br /><em>work together?</em></h1><p>Create a new shared space, or join a team that’s already here.</p></div>
        <div className="setup-card">
          <div className="setup-tabs" role="tablist" aria-label="Workspace action">
            <button className={mode === "create" ? "active" : ""} onClick={() => { setMode("create"); setError(null); }} role="tab" aria-selected={mode === "create"}><Plus size={16} /> Create a workspace</button>
            <button className={mode === "join" ? "active" : ""} onClick={() => { setMode("join"); setError(null); }} role="tab" aria-selected={mode === "join"}><KeyRound size={16} /> Join a workspace</button>
          </div>
          {error && <div className="form-alert" role="alert">{error}</div>}
          {mode === "create" ? (
            <form className="setup-form" onSubmit={handleCreate}>
              <label className="field-label">Workspace name<input className="plain-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Limitless" maxLength={100} required /></label>
              <label className="field-label">A little context <span className="optional-label">optional</span><textarea className="plain-input plain-textarea" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What is this team working on?" maxLength={1000} rows={3} /></label>
              <button className="button button-primary full-button" disabled={busy}>{busy ? "Creating…" : "Create workspace"}<ArrowRight size={16} /></button>
              <p className="setup-footnote"><Check size={14} /> You’ll be the workspace owner.</p>
            </form>
          ) : (
            <form className="setup-form" onSubmit={handleJoin}>
              <div className="join-intro"><div className="join-icon"><KeyRound size={18} /></div><div><b>Have an invitation code?</b><p>Ask a workspace owner to share their code with you.</p></div></div>
              <label className="field-label">Invitation code<input className="plain-input invite-input" value={code} onChange={(event) => setCode(event.target.value.toUpperCase())} placeholder="ABCD-1234" autoCapitalize="characters" required minLength={8} maxLength={12} /></label>
              <button className="button button-primary full-button" disabled={busy}>{busy ? "Joining…" : "Join workspace"}<ArrowRight size={16} /></button>
            </form>
          )}
        </div>
        <div className="setup-security"><span className="security-check"><Check size={13} /></span> Your projects and conversations stay in your workspace.</div>
      </section>
    </main>
  );
}

