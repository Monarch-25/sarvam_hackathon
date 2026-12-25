import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { AddMemberDialog } from "@/components/AddMemberDialog";
import { MemberAppView } from "@/components/MemberAppView";
import { MemberSheet } from "@/components/MemberSheet";
import { OverseerView } from "@/components/OverseerView";
import { TelemetryDialog } from "@/components/TelemetryDialog";
import { TopBar, type AppMode } from "@/components/TopBar";
import { WelcomeGate } from "@/components/WelcomeGate";
import { Skeleton } from "@/components/ui/skeleton";
import { Toaster } from "@/components/ui/sonner";
import { api } from "@/lib/api";
import type { BootstrapPayload, MemberDetail } from "@/lib/types";

const ONBOARD_KEY = "aaharsaathi_onboarded";

export default function App() {
  const [showWelcome, setShowWelcome] = useState<boolean>(() => {
    try {
      return localStorage.getItem(ONBOARD_KEY) !== "1";
    } catch {
      return true;
    }
  });
  const [mode, setMode] = useState<AppMode>("guardian");
  const [bootstrap, setBootstrap] = useState<BootstrapPayload | null>(null);
  const [circleId, setCircleId] = useState<number | null>(null);
  const [drawerMemberId, setDrawerMemberId] = useState<number | null>(null);
  const [memberId, setMemberId] = useState<number | null>(null);
  const [memberDetail, setMemberDetail] = useState<MemberDetail | null>(null);
  const [addOpen, setAddOpen] = useState(false);
  const [telOpen, setTelOpen] = useState(false);

  const loadBootstrap = useCallback(
    async (keepSelection = true) => {
      const data = await api.bootstrap();
      setBootstrap(data);

      setCircleId((prev) => {
        if (keepSelection && prev && data.circles.some((c) => c.id === prev)) return prev;
        const target = data.circles.find(
          (c) => c.persona_type === (mode === "trainer" ? "trainer" : "guardian")
        );
        return target?.id ?? data.circles[0]?.id ?? null;
      });

      setMemberId((prev) => {
        if (keepSelection && prev && data.members.some((m) => m.id === prev)) return prev;
        return data.members[0]?.id ?? null;
      });
    },
    [mode]
  );

  useEffect(() => {
    loadBootstrap(false).catch((e) =>
      toast.error(e instanceof Error ? e.message : "Failed to load data")
    );
  }, []);

  const loadMember = async (id: number) => {
    setMemberId(id);
    const d = await api.getMember(id);
    setMemberDetail(d);
  };

  const handleModeChange = async (next: AppMode) => {
    setShowWelcome(false);
    try {
      localStorage.setItem(ONBOARD_KEY, "1");
    } catch {
      // ignore storage errors
    }
    setMode(next);
    setDrawerMemberId(null);
    if (!bootstrap) return;
    if (next === "guardian" || next === "trainer") {
      const c = bootstrap.circles.find((x) => x.persona_type === next);
      if (c) setCircleId(c.id);
      return;
    }
    const targetId =
      memberId ??
      bootstrap.members.find((m) => m.circle_id === circleId)?.id ??
      bootstrap.members[0]?.id;
    if (targetId) await loadMember(targetId);
  };

  const handleOpenMemberApp = async (id: number) => {
    setDrawerMemberId(null);
    setShowWelcome(false);
    setMode("member");
    await loadMember(id);
  };

  const currentCircle =
    bootstrap?.circles.find((c) => c.id === circleId) ?? bootstrap?.circles[0] ?? null;
  const circleMembers = bootstrap
    ? bootstrap.members.filter((m) => m.circle_id === currentCircle?.id)
    : [];
  const circleAlerts = bootstrap
    ? bootstrap.active_alerts.filter((a) => a.circle_id === currentCircle?.id)
    : [];

  if (showWelcome) {
    return (
      <div className="min-h-screen bg-background text-foreground">
        <WelcomeGate onSelectMode={handleModeChange} />
        <Toaster />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <TopBar
        mode={mode}
        onModeChange={handleModeChange}
        onAddPerson={() => setAddOpen(true)}
        onShowWelcome={() => setShowWelcome(true)}
      />

      {!bootstrap ? (
        <main className="mx-auto max-w-5xl space-y-6 px-4 py-10 sm:px-6">
          <Skeleton className="h-10 w-64 bg-white/[0.06]" />
          <Skeleton className="h-28 w-full bg-white/[0.06]" />
          <Skeleton className="h-64 w-full bg-white/[0.06]" />
        </main>
      ) : mode === "member" ? (
        memberDetail ? (
          <MemberAppView
            members={bootstrap.members}
            detail={memberDetail}
            onSelectMember={loadMember}
            onDetailChange={setMemberDetail}
            onRefreshBootstrap={() => loadBootstrap(true)}
          />
        ) : (
          <main className="mx-auto max-w-xl px-4 py-10">
            <Skeleton className="h-40 w-full bg-white/[0.06]" />
          </main>
        )
      ) : (
        currentCircle && (
          <OverseerView
            circle={currentCircle}
            members={circleMembers}
            alerts={circleAlerts}
            onOpenMember={(id) => setDrawerMemberId(id)}
            onRefresh={() => loadBootstrap(true)}
          />
        )
      )}

      {mode !== "member" && bootstrap && (
        <footer className="mx-auto flex max-w-5xl flex-wrap items-center justify-between gap-2 px-4 pb-10 text-xs text-muted-foreground sm:px-6">
          <span>Educational nutrition guidance, not medical advice.</span>
          <button
            onClick={() => setTelOpen(true)}
            className="inline-flex items-center gap-2 font-medium text-foreground/80 transition-colors hover:text-foreground"
          >
            <span className="size-1.5 rounded-full bg-[#22C57E]" />
            Powered by Sarvam AI · 6 models
            {bootstrap.telemetry_summary.total_calls > 0
              ? ` · ${bootstrap.telemetry_summary.total_calls} live calls`
              : ""}
          </button>
        </footer>
      )}

      <MemberSheet
        memberId={drawerMemberId}
        memberIds={circleMembers.map((m) => m.id)}
        alerts={bootstrap?.active_alerts || []}
        onClose={() => setDrawerMemberId(null)}
        onNavigateMember={(id) => setDrawerMemberId(id)}
        onOpenMemberApp={handleOpenMemberApp}
        onRefresh={() => loadBootstrap(true)}
      />

      <AddMemberDialog
        open={addOpen}
        onOpenChange={setAddOpen}
        circle={currentCircle}
        languages={bootstrap?.languages || {}}
        onCreated={() => loadBootstrap(true)}
      />

      <TelemetryDialog open={telOpen} onOpenChange={setTelOpen} />
      <Toaster />
    </div>
  );
}
