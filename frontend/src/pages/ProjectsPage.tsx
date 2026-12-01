import { useCallback, useEffect, useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, FolderKanban, MessageCircle, Pencil, Plus, Sparkles, X } from "lucide-react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useWorkspace } from "../features/workspace/WorkspaceContext";
import { ApiError, api } from "../lib/api";
import type { Project } from "../types";

export function ProjectsPage() {
  const { activeWorkspace } = useWorkspace();
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showCreate, setShowCreate] = useState(false);

  const loadProjects = useCallback(async () => {
    if (!activeWorkspace) return;
    try {
      setProjects(await api.get<Project[]>(`/workspaces/${activeWorkspace.id}/projects`));
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load projects.");
    } finally {
      setLoading(false);
    }
  }, [activeWorkspace]);

  useEffect(() => { void loadProjects(); }, [loadProjects]);

  return (
    <div className="page-content projects-page">
      <div className="page-intro-row"><div><p className="kicker">YOUR WORK, TOGETHER</p><h1>Projects</h1><p className="page-lede">A clear home for every shared effort.</p></div><button className="button button-primary" onClick={() => setShowCreate(true)}><Plus size={17} /> New project</button></div>
      <div className="projects-overline"><span>{projects.length} {projects.length === 1 ? "project" : "projects"}</span><span className="overline-divider" /><span>{activeWorkspace?.name}</span><span className="overline-spark">✳</span></div>
      {error && <div className="inline-error">{error}</div>}
      {loading ? <div className="page-loader">Loading projects…</div> : projects.length ? (
        <div className="projects-grid">{projects.map((project, index) => <ProjectCard project={project} index={index} key={project.id} />)}</div>
      ) : (
        <div className="projects-empty"><div className="empty-illustration"><span className="empty-blob" /><FolderKanban size={28} /></div><p className="kicker">A little room to grow</p><h2>Start with an idea.</h2><p>Give your next shared effort a home. Your team can talk through the details right inside each project.</p><button className="button button-primary" onClick={() => setShowCreate(true)}><Plus size={16} /> Create your first project</button></div>
      )}
      {showCreate && <ProjectQuickCreate onClose={() => setShowCreate(false)} />}
    </div>
  );
}

function ProjectCard({ project, index }: { project: Project; index: number }) {
  return (
    <Link className={`project-card project-card-${index % 4}`} to={`/projects/${project.id}`}>
      <div className="project-card-top"><span className={`project-card-mark project-color-${index % 4}`}>{project.name.slice(0, 1).toUpperCase()}</span><span className="project-status"><i /> {project.status}</span></div>
      <h2>{project.name}</h2><p>{project.description || "Add a short description to give your team some context."}</p>
      <div className="project-card-bottom"><span><CalendarDays size={14} /> Created {new Date(project.created_at).toLocaleDateString(undefined, { month: "short", day: "numeric" })}</span><span className="project-card-arrow"><ArrowRight size={15} /></span></div>
      <div className="project-card-decoration" aria-hidden="true">✳</div>
    </Link>
  );
}

export function ProjectQuickCreate({ onClose }: { onClose: () => void }) {
  const { activeWorkspace } = useWorkspace();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!activeWorkspace) return;
    setError(null);
    setBusy(true);
    try {
      const project = await api.post<Project>(`/workspaces/${activeWorkspace.id}/projects`, { name, description });
      onClose();
      navigate(`/projects/${project.id}`);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not create this project.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose(); }}>
      <section className="modal-card" role="dialog" aria-modal="true" aria-labelledby="create-project-title">
        <button className="icon-button modal-close" aria-label="Close" onClick={onClose}><X size={18} /></button>
        <span className="modal-icon"><FolderKanban size={20} /></span><p className="kicker">MAKE SPACE FOR THE WORK</p><h2 id="create-project-title">New project</h2><p className="modal-description">Start with a name. Your team can work out the rest together.</p>
        {error && <div className="form-alert" role="alert">{error}</div>}
        <form className="setup-form" onSubmit={handleSubmit}>
          <label className="field-label">Project name<input autoFocus className="plain-input" value={name} onChange={(event) => setName(event.target.value)} placeholder="e.g. SAHAKARYA Development" maxLength={120} required /></label>
          <label className="field-label">Description <span className="optional-label">optional</span><textarea className="plain-input plain-textarea" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="What are you building together?" maxLength={2000} rows={3} /></label>
          <div className="modal-actions"><button className="button button-quiet" type="button" onClick={onClose}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Creating…" : "Create project"}<ArrowRight size={15} /></button></div>
        </form>
      </section>
    </div>
  );
}

export function ProjectDetailPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const [project, setProject] = useState<Project | null>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!projectId) return;
    let alive = true;
    api.get<Project>(`/projects/${projectId}`).then((result) => {
      if (!alive) return;
      setProject(result);
      setName(result.name);
      setDescription(result.description);
      setError(null);
    }).catch((cause: unknown) => {
      if (alive) setError(cause instanceof Error ? cause.message : "Could not load this project.");
    }).finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [projectId]);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!projectId) return;
    setBusy(true);
    setError(null);
    try {
      const updated = await api.patch<Project>(`/projects/${projectId}`, { name, description });
      setProject(updated);
      setEditing(false);
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : "Could not save project details.");
    } finally {
      setBusy(false);
    }
  }

  if (loading) return <div className="page-content"><div className="page-loader">Opening project…</div></div>;
  if (!project) return <div className="page-content"><div className="inline-error">{error ?? "Project not found."}</div><button className="quiet-link" onClick={() => navigate("/projects")}><ArrowLeft size={14} /> Back to projects</button></div>;

  return (
    <div className="page-content project-detail-page">
      <Link className="back-link" to="/projects"><ArrowLeft size={15} /> All projects</Link>
      <div className="project-detail-hero"><div className="project-detail-symbol"><Sparkles size={23} /></div><span className="project-status"><i /> {project.status}</span><div className="project-detail-meta"><p className="kicker">PROJECT SPACE</p><h1>{project.name}</h1><p>{project.description || "A shared place for the team to make progress."}</p><div className="project-detail-byline"><span><CalendarDays size={14} /> Started {new Date(project.created_at).toLocaleDateString(undefined, { month: "long", day: "numeric", year: "numeric" })}</span><span className="meta-dot" /><span>{project.status}</span></div></div><div className="project-detail-actions"><button className="button button-quiet" onClick={() => setEditing((value) => !value)}><Pencil size={15} /> Edit details</button><Link className="button button-primary" to={`/messages?project=${project.id}`}><MessageCircle size={16} /> Open project chat</Link></div></div>
      {error && <div className="inline-error">{error}</div>}
      {editing && <section className="edit-project-panel"><div className="section-heading compact"><div><p className="kicker">PROJECT DETAILS</p><h2>Keep everyone in the loop</h2></div><button className="icon-button" onClick={() => setEditing(false)} aria-label="Close edit form"><X size={17} /></button></div><form className="setup-form" onSubmit={save}><label className="field-label">Project name<input className="plain-input" value={name} onChange={(event) => setName(event.target.value)} maxLength={120} required /></label><label className="field-label">Description<textarea className="plain-input plain-textarea" value={description} onChange={(event) => setDescription(event.target.value)} maxLength={2000} rows={4} /></label><div className="modal-actions"><button type="button" className="button button-quiet" onClick={() => setEditing(false)}>Cancel</button><button className="button button-primary" disabled={busy}>{busy ? "Saving…" : "Save changes"}<Check size={15} /></button></div></form></section>}
      <div className="project-detail-lower"><section className="project-info-card"><p className="kicker">A SHARED PLACE</p><h2>Conversations belong to the work.</h2><p>Talk through decisions, ask questions and share progress in this project’s dedicated chat. Every member of the workspace can join the conversation.</p><Link className="quiet-link" to={`/messages?project=${project.id}`}>Go to project messages <ArrowRight size={14} /></Link></section><section className="project-mini-card"><span className="mini-card-icon"><FolderKanban size={18} /></span><p className="kicker">WORKSPACE</p><h3>Shared with your team</h3><p>This project is open to all members of the workspace.</p><Link to="/team">View teammates <ArrowRight size={14} /></Link></section></div>
    </div>
  );
}

