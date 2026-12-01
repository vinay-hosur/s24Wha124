import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Chat, useCreateChatClient } from "stream-chat-react";
import type { StreamChat } from "stream-chat";
import { ApiError, api } from "../../lib/api";
import type { StreamCredentials } from "../../types";

interface StreamContextValue {
  client: StreamChat | null;
  loading: boolean;
  error: string | null;
}

const StreamContext = createContext<StreamContextValue>({ client: null, loading: true, error: null });

export function useStreamChat() {
  return useContext(StreamContext);
}

export function StreamChatBoundary({ children }: { children: ReactNode }) {
  const [credentials, setCredentials] = useState<StreamCredentials | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.get<StreamCredentials>("/chat/token")
      .then((result) => {
        if (active) setCredentials(result);
      })
      .catch((cause: unknown) => {
        if (!active) return;
        setError(cause instanceof ApiError ? cause.message : "Stream Chat could not be initialized.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, []);

  const value = useMemo(() => ({ client: null, loading, error }), [loading, error]);
  if (credentials) return <ConnectedStreamApp credentials={credentials}>{children}</ConnectedStreamApp>;
  return <StreamContext.Provider value={value}>{children}</StreamContext.Provider>;
}

function ConnectedStreamApp({ credentials, children }: { credentials: StreamCredentials; children: ReactNode }) {
  const [connectionTimedOut, setConnectionTimedOut] = useState(false);
  const client = useCreateChatClient({
    apiKey: credentials.api_key,
    tokenOrProvider: credentials.token,
    userData: credentials.user,
  });

  useEffect(() => {
    if (client) {
      setConnectionTimedOut(false);
      return;
    }
    const timeout = window.setTimeout(() => setConnectionTimedOut(true), 15000);
    return () => window.clearTimeout(timeout);
  }, [client]);

  const value = useMemo(() => ({
    client,
    loading: !client && !connectionTimedOut,
    error: connectionTimedOut ? "Stream Chat did not connect. Check your connection and reload the page." : null,
  }), [client, connectionTimedOut]);

  return (
    <StreamContext.Provider value={value}>
      {client ? <Chat client={client}>{children}</Chat> : children}
    </StreamContext.Provider>
  );
}

