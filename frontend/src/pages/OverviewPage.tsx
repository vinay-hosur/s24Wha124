import { useEffect, useState } from "react";
import { ArrowRight, ArrowUpRight, FolderKanban, MessageCircle, Plus, UsersRound } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { api } from "../lib/api";
import { useWorkspace } from "../features/workspace/WorkspaceContext";
import type { Project, WorkspaceMember } from "../types";

export function OverviewPage() {
  const { activeWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [projects, setProjects] = useState<Project[]>([]);
  const [members, setMembers] = useState<WorkspaceMember[]>([]);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    if (!activeWorkspace) return;
    let alive = true;
    Promise.all([
      api.get<Project[]>(`/workspaces/${activeWorkspace.id}/projects`),
      api.get<WorkspaceMember[]>(`/workspaces/${activeWorkspace.id}/members`),
    ]).then(([nextProjects, nextMembers]) => {
      if (!alive) return;
      setProjects(nextProjects);
      setMembers(nextMembers);
      setLoadError(null);
    }).catch((error: unknown) => {
      if (alive) setLoadError(error instanceof Error ? error.message : "Could not load workspace details.");
    });
    return () => { alive = false; };
  }, [activeWorkspace]);

  return (
    <div className="page-content overview-page">
      <div className="welcome-banner">
        <div className="welcome-banner-copy"><span className="kicker kicker-light">YOUR SHARED SPACE</span><h1>Good things happen<br />when we <em>work together.</em></h1><p>{activeWorkspace?.description || "A place for your team to plan, build and keep each other in the loop."}</p><div className="welcome-actions"><Link className="button button-light" to="/messages"><MessageCircle size={16} /> Open team chat <ArrowRight size={15} /></Link><button className="welcome-secondary" onClick={() => navigate("/projects")}><FolderKanban size={16} /> Explore projects</button></div></div>
        <div className="welcome-banner-art" aria-hidden="true"><div className="art-ring ring-a" /><div className="art-ring ring-b" /><div className="art-center"><span className="art-star">✳</span></div><span className="art-label label-one">ideas</span><span className="art-label label-two">together</span><span className="art-orbit-dot dot-one" /><span className="art-orbit-dot dot-two" /></div>
        <div className="banner-spark banner-spark-one">✦</div><div className="banner-spark banner-spark-two">✧</div>
      </div>

      <section className="section-block overview-stats">
        <div className="section-heading"><div><p className="kicker">AT A GLANCE</p><h2>Workspace pulse</h2></div><span className="subtle-date">A good day to make progress <span>✳</span></span></div>
        {loadError && <div className="inline-error">{loadError}</div>}
        <div className="stat-grid">
          <article className="stat-card"><div className="stat-card-top"><span className="stat-icon purple"><FolderKanban size={18} /></span><span className="stat-trend">ACTIVE</span></div><strong>{projects.length.toString().padStart(2, "0")}</strong><span>Projects in motion</span><Link to="/projects">View projects <ArrowUpRight size={13} /></Link></article>
          <article className="stat-card"><div className="stat-card-top"><span className="stat-icon peach"><UsersRound size={18} /></span><span className="stat-trend">CONNECTED</span></div><strong>{members.length.toString().padStart(2, "0")}</strong><span>People in your space</span><Link to="/team">Meet the team <ArrowUpRight size={13} /></Link></article>
          <article className="stat-card stat-chat-card"><div className="stat-card-top"><span className="stat-icon mint"><MessageCircle size={18} /></span><span className="stat-trend">LIVE</span></div><strong>Good<br />conversations.</strong><span>Ideas get better together.</span><Link to="/messages">Go to messages <ArrowUpRight size={13} /></Link></article>
        </div>
      </section>

      <section className="section-block overview-bottom-grid">
        <div className="recent-projects panel-card"><div className="section-heading compact"><div><p className="kicker">THE WORK</p><h2>Recent projects</h2></div><Link className="quiet-link" to="/projects">All projects <ArrowRight size={14} /></Link></div>
          {projects.length ? <div className="project-list-preview">{projects.slice(0, 4).map((project, index) => <Link to={`/projects/${project.id}`} className="project-preview-row" key={project.id}><span className={`project-avatar project-color-${index % 4}`}>{project.name.slice(0, 1).toUpperCase()}</span><span className="project-preview-copy"><b>{project.name}</b><small>{project.description || "No description yet"}</small></span><span className="project-status"><i /> {project.status}</span><ArrowRight size={15} className="row-arrow" /></Link>)}</div> : <div className="empty-preview"><span className="empty-preview-icon"><FolderKanban size={18} /></span><b>A fresh space to build something.</b><p>Create your first project and bring the team into it.</p><Link to="/projects" className="quiet-link">Start a project <ArrowRight size={14} /></Link></div>}
        </div>
        <div className="quick-actions panel-card"><p className="kicker">MAKE IT HAPPEN</p><h2>Quick actions</h2><button className="quick-action-row" onClick={() => navigate("/projects")}><span className="quick-action-icon purple"><Plus size={16} /></span><span><b>Start a project</b><small>Give your next idea a home</small></span><ArrowRight size={15} /></button><button className="quick-action-row" onClick={() => navigate("/team")}><span className="quick-action-icon peach"><UsersRound size={16} /></span><span><b>Invite your team</b><small>Make more room for good work</small></span><ArrowRight size={15} /></button></div>
      </section>
      <div className="overview-signoff"><span>✳</span> One team. Many good ideas. <span>✳</span></div>
    </div>
  );
}

