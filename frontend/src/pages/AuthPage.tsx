import { useState, type FormEvent } from "react";
import { ArrowRight, Check, CircleUserRound, LockKeyhole, Mail, Sparkles } from "lucide-react";
import { Link, Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { ApiError, api } from "../lib/api";
import type { User } from "../types";

export function AuthPage({ mode }: { mode: "login" | "register" }) {
  const isRegister = mode === "register";
  const { user, loading: sessionLoading, refresh, error: sessionError } = useAuth();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  if (!sessionLoading && user) return <Navigate to="/overview" replace />;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      await api.post<User>(isRegister ? "/auth/register" : "/auth/login", isRegister ? { name, email, password } : { email, password });
      await refresh();
      navigate("/overview", { replace: true });
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-story">
        <div className="auth-story-top">
          <Brand />
          <span className="eyebrow-pill"><span className="live-dot" /> Your team, in sync</span>
        </div>
        <div className="auth-story-copy">
          <p className="kicker">A calmer way to collaborate</p>
          <h1>Good work<br /><em>moves together.</em></h1>
          <p className="story-subtitle">Bring the people, projects and conversations behind your best work into one shared space.</p>
          <div className="story-proof">
            <div className="avatar-stack"><span>V</span><span>S</span><span>A</span><span>+</span></div>
            <span>Made for teams building what’s next</span>
          </div>
        </div>
        <div className="story-orbit orbit-one" />
        <div className="story-orbit orbit-two" />
        <div className="story-card">
          <div className="story-card-top"><span className="story-card-dot" /><span>LIMITLESS / GENERAL</span><span className="story-card-time">now</span></div>
          <div className="story-message"><span className="story-avatar violet">V</span><div><b>Vinay</b><p>Small steps. Shared momentum. ✨</p></div></div>
          <div className="story-message"><span className="story-avatar amber">S</span><div><b>Shashank</b><p>Let’s make it happen.</p></div></div>
          <div className="story-card-reaction"><span>💜</span> 2 <span className="story-card-check"><Check size={12} /></span></div>
        </div>
        <div className="auth-story-footer">Thoughtful work happens together <span>✳</span></div>
      </section>

      <section className="auth-form-side">
        <div className="mobile-brand"><Brand /></div>
        <div className="auth-form-wrap">
          <div className="auth-heading">
            <p className="kicker">{isRegister ? "Start together" : "Welcome back"}</p>
            <h2>{isRegister ? "Create your account" : "Sign in to your space"}</h2>
            <p>{isRegister ? "Set up your profile, then invite your team in." : "Pick up where your team left off."}</p>
          </div>

          {(error || sessionError) && <div className="form-alert" role="alert">{error ?? sessionError}</div>}

          <form className="auth-form" onSubmit={handleSubmit}>
            {isRegister && (
              <label className="field-label">
                Your name
                <span className="input-wrap"><CircleUserRound size={17} /><input autoComplete="name" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. Vinay Hosur" required minLength={1} maxLength={120} /></span>
              </label>
            )}
            <label className="field-label">
              Email address
              <span className="input-wrap"><Mail size={17} /><input type="email" autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@company.com" required /></span>
            </label>
            <label className="field-label">
              Password
              <span className="input-wrap"><LockKeyhole size={17} /><input type="password" autoComplete={isRegister ? "new-password" : "current-password"} value={password} onChange={(event) => setPassword(event.target.value)} placeholder={isRegister ? "At least 12 characters" : "Enter your password"} required minLength={isRegister ? 12 : 1} maxLength={128} /></span>
              {isRegister && <span className="field-hint">Use 12 or more characters.</span>}
            </label>
            <button className="button button-primary auth-submit" type="submit" disabled={busy || sessionLoading}>
              {busy ? "One moment…" : isRegister ? "Create account" : "Sign in"}<ArrowRight size={17} />
            </button>
          </form>

          <p className="auth-switch">{isRegister ? "Already have an account?" : "New to SAHAKARYA?"} <Link to={isRegister ? "/login" : "/register"}>{isRegister ? "Sign in" : "Create an account"}</Link></p>
          <div className="auth-privacy"><LockKeyhole size={13} /> Your account stays private to your team.</div>
        </div>
        <p className="auth-bottom-note">© 2026 SAHAKARYA <span>·</span> A shared space for meaningful work</p>
      </section>
    </main>
  );
}

export function Brand() {
  return <div className="brand-lockup"><span className="brand-symbol"><Sparkles size={18} strokeWidth={2.4} /></span><span>SAHAKARYA</span></div>;
}

