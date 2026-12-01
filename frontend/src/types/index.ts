export interface User {
  id: string;
  name: string;
  email: string;
  created_at: string;
}

export interface Workspace {
  id: string;
  name: string;
  description: string;
  owner_id: string;
  created_at: string;
  updated_at: string;
  role?: string;
}

export interface WorkspaceMember {
  id: string;
  name: string;
  email: string;
  role: string;
  joined_at: string;
}

export interface Project {
  id: string;
  workspace_id: string;
  name: string;
  description: string;
  status: string;
  created_by_id: string;
  created_at: string;
  updated_at: string;
}

export interface InviteCode {
  code: string;
  expires_at: string;
}

export interface StreamCredentials {
  api_key: string;
  token: string;
  user: { id: string; name: string };
}

export interface ChatChannel {
  channel_type: "messaging";
  channel_id: string;
  title: string;
  kind: "workspace" | "project";
  workspace_id: string;
  project_id?: string | null;
}

