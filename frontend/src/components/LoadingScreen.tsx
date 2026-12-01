import { Sparkles } from "lucide-react";

export function LoadingScreen({ label = "Loading" }: { label?: string }) {
  return (
    <main className="center-screen loading-screen">
      <div className="loading-mark"><Sparkles size={18} /></div>
      <p>{label}</p>
    </main>
  );
}

