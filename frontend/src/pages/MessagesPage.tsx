import { useEffect, useMemo, useState } from "react";
import { Hash, MessageCircle, MessageSquareText, Radio, UsersRound } from "lucide-react";
import { useSearchParams } from "react-router-dom";
import { Channel, ChannelHeader, MessageComposer, MessageList } from "stream-chat-react";
import type { Channel as StreamChannel } from "stream-chat";
import { useStreamChat } from "../features/chat/StreamChatBoundary";
import { useWorkspace } from "../features/workspace/WorkspaceContext";
import { ApiError, api } from "../lib/api";
import type { ChatChannel, Project } from "../types";

export function MessagesPage() {
  const { activeWorkspace } = useWorkspace();
  const { client, loading: chatLoading, error: chatError } = useStreamChat();
  const [searchParams, setSearchParams] = useSearchParams();
  const [projectLoad, setProjectLoad] = useState<{ workspaceId: string; projects: Project[]; error?: string } | null>(null);
  const [channelState, setChannelState] = useState<{ key: string; channel: StreamChannel } | null>(null);
  const [channelFailure, setChannelFailure] = useState<{ key: string; message: string } | null>(null);

  const projects = useMemo(() => {
    if (!projectLoad || !activeWorkspace || projectLoad.workspaceId !== activeWorkspace.id) return [];
    return projectLoad.projects;
  }, [projectLoad, activeWorkspace]);
  const projectsLoading = Boolean(activeWorkspace && projectLoad?.workspaceId !== activeWorkspace.id);

  const selectedProjectId = searchParams.get("project");
  const selectedProject = projects.find((project) => project.id === selectedProjectId) ?? null;
  const activeTitle = selectedProject?.name ?? "general";
  const channelKey = `${activeWorkspace?.id ?? ""}:${selectedProjectId ?? "general"}`;
  const activeChannel = channelState?.key === channelKey ? channelState.channel : null;
  const channelError = channelFailure?.key === channelKey
    ? channelFailure.message
    : projectLoad && activeWorkspace && projectLoad.workspaceId === activeWorkspace.id ? projectLoad.error ?? null : null;
  const channelLoading = Boolean(client && !chatLoading && !chatError && !projectsLoading && !activeChannel && !channelError);

  useEffect(() => {
    if (!activeWorkspace) return;
    let alive = true;
    api.get<Project[]>(`/workspaces/${activeWorkspace.id}/projects`).then((result) => {
      if (alive) setProjectLoad({ workspaceId: activeWorkspace.id, projects: result });
    }).catch((cause: unknown) => {
      if (alive) setProjectLoad({ workspaceId: activeWorkspace.id, projects: [], error: cause instanceof Error ? cause.message : "Could not load project channels." });
    });
    return () => { alive = false; };
  }, [activeWorkspace]);

  useEffect(() => {
    if (!projectsLoading && selectedProjectId && !selectedProject) setSearchParams({}, { replace: true });
  }, [projectsLoading, selectedProject, selectedProjectId, setSearchParams]);

  useEffect(() => {
    if (!client || !activeWorkspace || projectsLoading || (selectedProjectId && !selectedProject)) {
      return;
    }

    let cancelled = false;
    let channel: StreamChannel | undefined;
    const provision = selectedProject
      ? api.post<ChatChannel>(`/projects/${selectedProject.id}/chat-channel`)
      : api.post<ChatChannel>(`/workspaces/${activeWorkspace.id}/chat-channel`);

    provision.then(async (descriptor) => {
      if (cancelled) return;
      channel = client.channel(descriptor.channel_type, descriptor.channel_id);
      await channel.watch();
      if (!cancelled) setChannelState({ key: channelKey, channel });
    }).catch((cause: unknown) => {
      if (!cancelled) setChannelFailure({ key: channelKey, message: cause instanceof ApiError ? cause.message : "This conversation could not be opened." });
    });

    return () => {
      cancelled = true;
      if (channel) void channel.stopWatching();
    };
  }, [client, activeWorkspace, projectsLoading, selectedProjectId, selectedProject, channelKey]);

  const projectChannels = useMemo(() => projects.map((project, index) => ({ project, index })), [projects]);

  function selectProject(projectId: string | null) {
    setSearchParams(projectId ? { project: projectId } : {}, { replace: true });
  }

  return (
    <div className="messages-workspace">
      <aside className="conversation-sidebar">
        <div className="conversation-sidebar-head"><div className="conversation-heading-icon"><MessageCircle size={18} /></div><div><p className="kicker">TEAM CONVERSATIONS</p><h1>Messages</h1></div></div>
        <div className="conversation-current-workspace"><span className="workspace-monogram small">{activeWorkspace?.name.slice(0, 1).toUpperCase()}</span><div><b>{activeWorkspace?.name}</b><span>Workspace channels</span></div></div>
        <div className="channel-section-label"><span>WORKSPACE</span></div>
        <button className={`channel-nav-item${!selectedProjectId ? " active" : ""}`} onClick={() => selectProject(null)}><Hash size={15} /><span>general</span><i className="channel-status-dot" /></button>
        <div className="channel-section-label project-channel-section"><span>PROJECTS</span><span className="channel-count">{projects.length}</span></div>
        {projectsLoading ? <div className="channel-loading">Finding your projects…</div> : projectChannels.length ? projectChannels.map(({ project, index }) => (
          <button className={`channel-nav-item project-channel-item${selectedProjectId === project.id ? " active" : ""}`} key={project.id} onClick={() => selectProject(project.id)}><span className={`channel-project-mark project-color-${index % 4}`}>{project.name.slice(0, 1).toUpperCase()}</span><span className="channel-name">{project.name}</span>{selectedProjectId === project.id && <i className="channel-status-dot" />}</button>
        )) : <div className="channel-empty"><span>No projects yet.</span></div>}
        <div className="conversation-sidebar-spacer" />
        <div className="conversation-side-note"><span className="side-note-icon"><UsersRound size={15} /></span><p><b>Good work travels.</b><br />Every member can join the conversation.</p></div>
        <div className="conversation-sidebar-footer"><span><i className={chatError ? "offline-dot" : ""} /> {chatError ? "Stream setup needed" : `Connected to ${activeWorkspace?.name}`}</span><span className={`online-count${chatError ? " offline" : chatLoading ? " connecting" : ""}`}><Radio size={12} /> {chatError ? "Setup" : chatLoading ? "Connecting" : "Live"}</span></div>
      </aside>

      <section className="conversation-main">
        <div className="conversation-pagebar"><div className="conversation-pagebar-title"><span className="channel-hash"><Hash size={16} /></span><div><h2>{activeTitle}</h2><span>{selectedProject ? "Project conversation" : "The shared team room"}</span></div></div><div className="conversation-pagebar-actions"><span className="message-members-pill"><UsersRound size={14} /> Workspace team</span><span className="pagebar-divider" /><MessageSquareText size={16} className="pagebar-more" /></div></div>
        <div className="conversation-canvas">
          {chatError ? <ChatNotice title="Stream Chat needs a quick setup" message={chatError} /> : chatLoading ? <ChatNotice title="Connecting your conversations" message="Starting a secure connection to Stream Chat…" loading /> : channelLoading ? <ChatNotice title={`Opening ${activeTitle}`} message="Loading the conversation and its history…" loading /> : channelError ? <ChatNotice title="This conversation couldn’t open" message={channelError} /> : activeChannel ? (
            <Channel channel={activeChannel}>
              <div className="stream-conversation">
                <div className="str-chat__window">
                  <ChannelHeader />
                  <MessageList />
                  <MessageComposer />
                </div>
              </div>
            </Channel>
          ) : <ChatNotice title="Choose a conversation" message="Select a channel on the left to get your team talking." />}
        </div>
        <footer className="conversation-footnote"><span className="footnote-mark">✳</span><span>Messages stay with the work, so the context is always here.</span></footer>
      </section>
    </div>
  );
}

function ChatNotice({ title, message, loading = false }: { title: string; message: string; loading?: boolean }) {
  return (
    <div className="chat-notice">
      <div className={`chat-notice-mark${loading ? " notice-loading" : ""}`}><MessageCircle size={21} /></div>
      <p className="kicker">{loading ? "JUST A MOMENT" : "MESSAGES"}</p><h2>{title}</h2><p>{message}</p>
      {!loading && <span className="chat-notice-decoration">✳</span>}
    </div>
  );
}

