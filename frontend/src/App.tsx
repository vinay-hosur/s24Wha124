import { BrowserRouter, Navigate, Outlet, Route, Routes } from "react-router-dom";
import { AuthProvider, useAuth } from "./features/auth/AuthContext";
import { WorkspaceProvider, useWorkspace } from "./features/workspace/WorkspaceContext";
import { StreamChatBoundary } from "./features/chat/StreamChatBoundary";
import { AppLayout } from "./layouts/AppLayout";
import { AuthPage } from "./pages/AuthPage";
import { MessagesPage } from "./pages/MessagesPage";
import { OverviewPage } from "./pages/OverviewPage";
import { ProjectDetailPage, ProjectsPage } from "./pages/ProjectsPage";
import { SetupPage } from "./pages/SetupPage";
import { TeamPage } from "./pages/TeamPage";
import { LoadingScreen } from "./components/LoadingScreen";

function IndexRoute() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Opening your workspace" />;
  return <Navigate to={user ? "/overview" : "/login"} replace />;
}

function ProtectedRoutes() {
  const { user, loading } = useAuth();
  if (loading) return <LoadingScreen label="Checking your session" />;
  return user ? <WorkspaceProvider><Outlet /></WorkspaceProvider> : <Navigate to="/login" replace />;
}

function WorkspaceGate() {
  const { workspaces, loading, error } = useWorkspace();
  if (loading) return <LoadingScreen label="Loading your teams" />;
  if (error) return <div className="center-screen"><div className="inline-error">{error}</div></div>;
  if (!workspaces.length) return <SetupPage />;

  return <StreamChatBoundary><Outlet /></StreamChatBoundary>;
}

function AppRoutes() {
  return (
    <Routes>
      <Route path="/" element={<IndexRoute />} />
      <Route path="/login" element={<AuthPage mode="login" />} />
      <Route path="/register" element={<AuthPage mode="register" />} />
      <Route element={<ProtectedRoutes />}>
        <Route element={<WorkspaceGate />}>
          <Route element={<AppLayout />}>
            <Route index element={<Navigate to="/overview" replace />} />
            <Route path="overview" element={<OverviewPage />} />
            <Route path="projects" element={<ProjectsPage />} />
            <Route path="projects/:projectId" element={<ProjectDetailPage />} />
            <Route path="messages" element={<MessagesPage />} />
            <Route path="team" element={<TeamPage />} />
            <Route path="*" element={<Navigate to="/overview" replace />} />
          </Route>
        </Route>
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </BrowserRouter>
  );
}

