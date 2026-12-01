import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { api } from "../../lib/api";
import type { Workspace } from "../../types";

interface WorkspaceContextValue {
  workspaces: Workspace[];
  activeWorkspace: Workspace | null;
  loading: boolean;
  error: string | null;
  selectWorkspace: (id: string) => void;
  refreshWorkspaces: () => Promise<Workspace[]>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const [workspaces, setWorkspaces] = useState<Workspace[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refreshWorkspaces = useCallback(async () => {
    try {
      const result = await api.get<Workspace[]>("/workspaces");
      setWorkspaces(result);
      setError(null);
      return result;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not load workspaces.");
      return [];
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshWorkspaces();
  }, [refreshWorkspaces]);

  const activeWorkspace = workspaces.find((item) => item.id === activeId) ?? workspaces[0] ?? null;
  const value = useMemo(
    () => ({ workspaces, activeWorkspace, loading, error, selectWorkspace: setActiveId, refreshWorkspaces }),
    [workspaces, activeWorkspace, loading, error, refreshWorkspaces],
  );
  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const context = useContext(WorkspaceContext);
  if (!context) throw new Error("useWorkspace must be used inside WorkspaceProvider.");
  return context;
}

