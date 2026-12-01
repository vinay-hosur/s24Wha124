import { useState } from "react";
import { Activity, ChevronDown, FolderKanban, LogOut, MessageCircle, Plus, UsersRound } from "lucide-react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../features/auth/AuthContext";
import { useWorkspace } from "../features/workspace/WorkspaceContext";
import { Brand } from "../pages/AuthPage";
import { ProjectQuickCreate } from "../pages/ProjectsPage";

const primaryLinks = [
  { to: "/overview", label: "Overview", icon: Activity },
  { to: "/projects", label: "Projects", icon: FolderKanban },
  { to: "/messages", label: "Messages", icon: MessageCircle },
  { to: "/team", label: "Team", icon: UsersRound },
];

export function AppLayout() {
  const { user, logout } = useAuth();
  const { workspaces, activeWorkspace, selectWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const location = useLocation();
  const [showCreate, setShowCreate] = useState(false);
  const isMessages = location.pathname === "/messages";
  const pageTitle = location.pathname.startsWith("/projects/") ? "Project" : primaryLinks.find((item) => item.to === location.pathname)?.label ?? "Workspace";
  const initials = user?.name.split(" ").slice(0, 2).map((part) => part[0]?.toUpperCase()).join("") ?? "S";

  async function handleLogout() {
    try {
      await logout();
    } finally {
      navigate("/login", { replace: true });
    }
  }

  return (
    <div className="app-shell">
      <aside className="app-sidebar">
        <div className="sidebar-brand"><Brand /><button className="icon-button sidebar-add" aria-label="Create a project" title="Create a project" onClick={() => setShowCreate(true)}><Plus size={17} /></button></div>
        <label className="workspace-switcher-label">YOUR WORKSPACE</label>
        <div className="workspace-switcher-wrap">
          <span className="workspace-monogram">{activeWorkspace?.name.slice(0, 1).toUpperCase()}</span>
          <select className="workspace-switcher" value={activeWorkspace?.id ?? ""} onChange={(event) => selectWorkspace(event.target.value)} aria-label="Choose workspace">
            {workspaces.map((workspace) => <option value={workspace.id} key={workspace.id}>{workspace.name}</option>)}
          </select>
          <ChevronDown className="switcher-chevron" size={14} />
        </div>
        <div className="sidebar-divider" />
        <nav className="primary-nav" aria-label="Main navigation">
          <span className="nav-caption">WORKSPACE</span>
          {primaryLinks.map(({ to, label, icon: Icon }) => (
            <NavLink key={to} to={to} className={({ isActive }) => `nav-link${isActive ? " active" : ""}`}>
              <Icon size={17} strokeWidth={1.8} /><span>{label}</span>{label === "Messages" && <i className="nav-live-dot" />}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar-spacer" />
        <div className="sidebar-user">
          <div className="user-avatar">{initials}</div>
          <div className="user-details"><b>{user?.name}</b><span>{user?.email}</span></div>
          <button className="icon-button logout-button" aria-label="Sign out" title="Sign out" onClick={() => void handleLogout()}><LogOut size={16} /></button>
        </div>
      </aside>

      <section className="app-main">
        <header className="app-topbar">
          <div className="topbar-location"><span>{activeWorkspace?.name}</span><span className="crumb-divider">/</span><strong>{pageTitle}</strong></div>
          <div className="topbar-actions"><span className="workspace-status"><i /> Workspace active</span><button className="button button-small" onClick={() => setShowCreate(true)}><Plus size={15} /> New project</button></div>
        </header>
        <main className={`app-content${isMessages ? " app-content-messages" : ""}`}><Outlet /></main>
      </section>
      {showCreate && <ProjectQuickCreate onClose={() => setShowCreate(false)} />}
    </div>
  );
}

