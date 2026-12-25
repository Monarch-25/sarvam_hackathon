import { useState } from "react";
import {
  ArrowUpRight,
  Check,
  CheckCircle2,
  ChevronRight,
  Flame,
  Loader2,
  Mic,
  Play,
  Send,
  Sparkles,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Progress } from "@/components/ui/progress";
import { RiskGauge } from "@/components/RiskGauge";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { playBase64Wav } from "@/lib/audio";
import {
  dedupeAlertsByMember,
  explainAlert,
  firstName,
  fmt,
  greetingName,
  initials,
  langLabel,
  listNames,
  RISK_LABELS,
  r0,
  statusOf,
  timeGreeting,
} from "@/lib/nutrition";
import type { AlertItem, Circle, MemberSummary, Nudge } from "@/lib/types";

interface OverseerViewProps {
  circle: Circle;
  members: MemberSummary[];
  alerts: AlertItem[];
  onOpenMember: (memberId: number) => void;
  onRefresh: () => Promise<void>;
}

type StatusFilter = "all" | "alert" | "watch" | "ok";

function StatusDot({ status }: { status: { key: "ok" | "watch" | "alert"; label: string } }) {
  const dotColor =
    status.key === "alert"
      ? "bg-[#F0442B]"
      : status.key === "watch"
        ? "bg-[#F5B922]"
        : "bg-[#22C57E]";
  const textColor =
    status.key === "alert"
      ? "text-[#F0442B]"
      : status.key === "watch"
        ? "text-[#F5B922]"
        : "text-[#22C57E]";

  return (
    <span
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${textColor}`}
    >
      <span className={`size-1.5 rounded-full ${dotColor}`} />
      {status.label}
    </span>
  );
}

function MacroCell({
  value,
  target,
  unit = "",
  indicatorClass,
  over = false,
}: {
  value: number;
  target: number;
  unit?: string;
  indicatorClass: string;
  over?: boolean;
}) {
  const safeTarget = Math.max(target || 1, 1);
  const pct = Math.min(100, (value / safeTarget) * 100);

  return (
    <div className="w-24 space-y-1.5">
      <div className="text-xs tabular-nums text-muted-foreground">
        <span className={`font-medium ${over ? "text-[#F0442B]" : "text-foreground"}`}>
          {fmt(value)}
        </span>
        {" / "}
        {fmt(target)}
        {unit}
      </div>
      <Progress value={pct} className={`h-1.5 bg-white/[0.07] ${indicatorClass}`} />
    </div>
  );
}

function getQuickPresets(riskCategory: string, name: string) {
  const n = firstName(name);
  if (riskCategory === "glycemic_spike") {
    return [
      {
        label: "Gentle 15-min walk",
        text: `${n}, could you take a gentle 15-minute walk after tea and drink a glass of water?`,
      },
      {
        label: "Light dal & sabzi dinner",
        text: `${n}, let's keep tonight's dinner light with dal, sabzi and curd — proud of your streak!`,
      },
      {
        label: "Warm check-in",
        text: `Just checking in on you, ${n}. Hope you're feeling good today — stay hydrated!`,
      },
    ];
  }
  if (riskCategory === "calorie_deficit") {
    return [
      {
        label: "Grab recovery meal",
        text: `${n}, great work today! Please grab a proper meal with rice, dal, or eggs right now.`,
      },
      {
        label: "Protein + nimbu paani",
        text: `${n}, don't skip post-workout fuel — have a protein snack and nimbu paani with salt.`,
      },
      {
        label: "Quick check-in",
        text: `Hey ${n}, noticed a light eating day so far. Feeling okay? Let me know if you need meal ideas.`,
      },
    ];
  }
  return [
    {
      label: "Add protein anchor",
      text: `${n}, try adding paneer, eggs, or a bowl of dal with curd to your next meal.`,
    },
    {
      label: "Drink extra water",
      text: `${n}, gentle reminder to have two extra glasses of water this evening!`,
    },
    {
      label: "Keep the streak",
      text: `You're doing wonderfully, ${n}. Keep the consistency rolling today!`,
    },
  ];
}

function PrismBreakdown({
  concern,
  urgency,
  riskCategory,
  probabilities,
}: {
  concern: number;
  urgency: number;
  riskCategory: string;
  probabilities: Record<string, number>;
}) {
  const rows = Object.entries(probabilities || {}).sort((a, b) => b[1] - a[1]);
  const palette = ["#F0442B", "#F5B922", "#7C5CFF", "#38BDF8", "#8B8B96", "#8B8B96"];

  return (
    <div className="mt-3 space-y-2.5 rounded-xl border border-white/[0.07] bg-[#18181D] p-3.5 text-xs">
      <p className="text-muted-foreground">
        Assessed by <span className="font-medium text-foreground">Sarvam Prism</span> —{" "}
        <span className="font-medium text-[#F5F5F7]">{r0(concern * 100)}%</span> likelihood of
        needing attention today (urgency {urgency.toFixed(1)}/4).
      </p>
      <div className="space-y-1.5">
        {rows.map(([key, val], idx) => {
          const pct = r0(val * 100);
          const color =
            key === "balanced"
              ? "#22C57E"
              : key === riskCategory
                ? "#F0442B"
                : palette[idx] || "#8B8B96";
          return (
            <div key={key} className="grid grid-cols-[140px_1fr_36px] items-center gap-2.5">
              <span className="text-muted-foreground">{RISK_LABELS[key] || key}</span>
              <div className="h-1.5 w-full overflow-hidden rounded-full bg-white/[0.07]">
                <div
                  className="h-full rounded-full transition-all"
                  style={{ width: `${Math.max(2, pct)}%`, backgroundColor: color }}
                />
              </div>
              <span className="text-right font-medium tabular-nums text-foreground">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

const STATUS_RANK = { alert: 0, watch: 1, ok: 2 };

export function OverseerView({
  circle,
  members,
  alerts: rawAlerts,
  onOpenMember,
  onRefresh,
}: OverseerViewProps) {
  const alerts = dedupeAlertsByMember(rawAlerts);
  const alertMemberIds = new Set(alerts.map((a) => a.member_id));

  const [brief, setBrief] = useState<string | null>(null);
  const [briefOpen, setBriefOpen] = useState(false);
  const [briefLoading, setBriefLoading] = useState(false);
  const [filter, setFilter] = useState<StatusFilter>("all");

  const [openComposerId, setOpenComposerId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [withVoice, setWithVoice] = useState<Record<number, boolean>>({});
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [sentMap, setSentMap] = useState<Record<number, Nudge>>({});

  const needsNames = alerts.map((a) => firstName(a.member_name));
  const okNames = members.filter((m) => !alertMemberIds.has(m.id)).map((m) => firstName(m.name));
  const avgStreak = members.length
    ? Math.round(members.reduce((s, m) => s + m.streak_days, 0) / members.length)
    : 0;

  // Auto-sort Everyone by triage urgency: Needs you -> Keep an eye -> On track
  const rankedMembers = members
    .map((m) => ({ m, st: statusOf(m, alerts) }))
    .sort((a, b) => STATUS_RANK[a.st.key] - STATUS_RANK[b.st.key]);

  const counts = {
    all: rankedMembers.length,
    alert: rankedMembers.filter((x) => x.st.key === "alert").length,
    watch: rankedMembers.filter((x) => x.st.key === "watch").length,
    ok: rankedMembers.filter((x) => x.st.key === "ok").length,
  };

  const visibleMembers =
    filter === "all" ? rankedMembers : rankedMembers.filter((x) => x.st.key === filter);

  const peakConcern = members.reduce(
    (max, m) => Math.max(max, m.last_prism?.immediate_concern || 0),
    0
  );
  const riskOwner = members.reduce<MemberSummary | null>(
    (best, m) =>
      (m.last_prism?.immediate_concern || 0) > (best?.last_prism?.immediate_concern || -1)
        ? m
        : best,
    null
  );

  const handleToggleBrief = async () => {
    if (brief) {
      setBriefOpen((v) => !v);
      return;
    }
    setBriefLoading(true);
    try {
      const res = await api.circleBrief(circle.id);
      setBrief(res.brief);
      setBriefOpen(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load summary");
    } finally {
      setBriefLoading(false);
    }
  };

  const handleResolve = async (alertId: number) => {
    try {
      await api.setAlertStatus(alertId, "resolved");
      toast.success("Check-in marked done.");
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Failed to update alert");
    }
  };

  const handleSendInline = async (member: MemberSummary, defaultMsg: string) => {
    const text = (drafts[member.id] ?? defaultMsg).trim();
    if (!text) {
      toast.error("Write a short message first.");
      return;
    }
    setSendingId(member.id);
    try {
      const nudge = await api.sendNudge(circle.id, {
        member_id: member.id,
        sender_name: circle.overseer_name,
        text,
        synthesize_voice: withVoice[member.id] ?? true,
      });
      setSentMap((prev) => ({ ...prev, [member.id]: nudge }));
      if (nudge.audio_b64) playBase64Wav(nudge.audio_b64);
      toast.success(`Sent in ${langLabel(nudge.target_lang)}.`);
      await onRefresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not send voice note");
    } finally {
      setSendingId(null);
    }
  };

  return (
    <main className="mx-auto max-w-5xl space-y-6 px-4 py-8 pb-16 sm:px-6">
      {/* Bento Hero Row */}
      <section className="grid gap-4 lg:grid-cols-[1.65fr_1fr]">
        <Card className="datara-hero-glow rounded-2xl border-white/[0.08] bg-[#121215] py-6">
          <CardContent className="flex h-full flex-col justify-between gap-6 px-6">
            <div className="space-y-2.5">
              <p className="text-[11px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
                {circle.name}
              </p>
              <h1 className="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
                {timeGreeting()}, {greetingName(circle.overseer_name)}.
              </h1>
              <p className="max-w-lg text-sm leading-relaxed text-muted-foreground sm:text-base">
                {needsNames.length > 0 && okNames.length > 0 ? (
                  <>
                    <span className="font-medium text-white">{listNames(needsNames)}</span>{" "}
                    <span className="font-medium text-[#F0442B]">
                      need{needsNames.length === 1 ? "s" : ""} a check-in
                    </span>
                    . {listNames(okNames)} {okNames.length === 1 ? "is" : "are"} on track.
                  </>
                ) : needsNames.length > 0 ? (
                  <>
                    <span className="font-medium text-white">{listNames(needsNames)}</span>{" "}
                    <span className="font-medium text-[#F0442B]">
                      need{needsNames.length === 1 ? "s" : ""} a check-in
                    </span>{" "}
                    today.
                  </>
                ) : (
                  "Everyone is on track today."
                )}
              </p>
            </div>

            <div className="flex flex-wrap items-end justify-between gap-4 border-t border-white/[0.06] pt-4">
              <div className="flex gap-7">
                <div>
                  <div className="text-xs text-muted-foreground">On track</div>
                  <div className="text-2xl font-semibold tabular-nums text-white">
                    {okNames.length}
                    <span className="text-base font-normal text-muted-foreground">
                      /{members.length}
                    </span>
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Avg streak</div>
                  <div className="text-2xl font-semibold tabular-nums text-[#F5B922]">
                    {avgStreak}d
                  </div>
                </div>
                <div>
                  <div className="text-xs text-muted-foreground">Alerts</div>
                  <div
                    className={`text-2xl font-semibold tabular-nums ${alerts.length ? "text-[#F0442B]" : "text-[#22C57E]"}`}
                  >
                    {alerts.length}
                  </div>
                </div>
              </div>

              <Button
                variant="outline"
                size="sm"
                onClick={handleToggleBrief}
                disabled={briefLoading}
                className="rounded-full border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08]"
              >
                {briefLoading ? (
                  <Loader2 className="size-3.5 animate-spin" />
                ) : (
                  <Sparkles className="size-3.5 text-[#7C5CFF]" />
                )}
                {briefOpen && brief ? "Hide summary" : "Read summary"}
              </Button>
            </div>
          </CardContent>
        </Card>

        <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-5">
          <CardContent className="flex h-full flex-col justify-between px-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-sm font-medium text-white">Risk analysis</h2>
                <p className="text-xs text-muted-foreground">Peak circle signal · Sarvam Prism</p>
              </div>
              {riskOwner && (
                <button
                  onClick={() => onOpenMember(riskOwner.id)}
                  aria-label={`Inspect ${riskOwner.name}`}
                  className="grid size-8 place-items-center rounded-full border border-white/[0.09] bg-white/[0.04] text-muted-foreground transition-colors hover:bg-white/[0.09] hover:text-white"
                >
                  <ArrowUpRight className="size-4" />
                </button>
              )}
            </div>
            <div className="pt-2">
              <RiskGauge
                score={peakConcern}
                sublabel={
                  riskOwner
                    ? peakConcern >= 0.35
                      ? `Highest: ${firstName(riskOwner.name)}`
                      : "All members steady"
                    : undefined
                }
              />
            </div>
          </CardContent>
        </Card>
      </section>

      {briefOpen && brief && (
        <Card className="rounded-2xl border-white/[0.08] border-l-2 border-l-[#7C5CFF] bg-[#121215]">
          <CardContent className="whitespace-pre-line px-6 text-sm leading-relaxed text-[#D4D4DC]">
            {brief}
          </CardContent>
        </Card>
      )}

      {/* Needs you */}
      <section className="space-y-3 pt-2">
        <div className="flex items-baseline justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-medium text-white">Needs you</h2>
            {alerts.length > 0 && (
              <Badge className="rounded-full bg-[#F0442B]/15 text-[#F0442B] tabular-nums hover:bg-[#F0442B]/20">
                {alerts.length}
              </Badge>
            )}
          </div>
          {alerts.length > 0 && (
            <span className="text-xs text-muted-foreground">One quick voice note goes a long way</span>
          )}
        </div>

        {alerts.length === 0 ? (
          <Alert className="rounded-2xl border-[#22C57E]/25 bg-[#22C57E]/10 text-[#22C57E]">
            <CheckCircle2 className="size-4 text-[#22C57E]" />
            <AlertTitle className="text-white">All clear today</AlertTitle>
            <AlertDescription className="text-[#8CE0B9]">
              No one in {circle.name} needs urgent attention right now.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => {
              const member = members.find((m) => m.id === a.member_id);
              if (!member) return null;
              const exp = explainAlert(a, member);
              const presets = getQuickPresets(a.risk_category, member.name);
              const langLbl = langLabel(member.lang_code);
              const isOpen = openComposerId === member.id;
              const sent = sentMap[member.id];
              const voiceOn = withVoice[member.id] ?? true;

              return (
                <Card
                  key={a.id}
                  className="rounded-2xl border-white/[0.08] border-l-2 border-l-[#F0442B] bg-[#121215]"
                >
                  <CardContent className="space-y-4 px-5 sm:px-6">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <Avatar className="size-10 shrink-0 border border-white/[0.08]">
                          <AvatarFallback className="bg-[#1E1E25] text-white">
                            {initials(member.name)}
                          </AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium text-white">{member.name}</span>
                            <Badge
                              variant="secondary"
                              className="bg-white/[0.06] text-[#C8C8D2] hover:bg-white/[0.1]"
                            >
                              {langLbl}
                            </Badge>
                            <StatusDot status={{ key: "alert", label: "Needs you" }} />
                          </div>
                          <p className="text-base font-medium leading-snug tracking-tight text-white sm:text-lg">
                            {exp.head}
                          </p>
                          <p className="text-sm text-muted-foreground">{exp.analogy}</p>

                          <Collapsible className="pt-1">
                            <CollapsibleTrigger className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-white">
                              <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
                              Why was this flagged?
                            </CollapsibleTrigger>
                            <CollapsibleContent>
                              <PrismBreakdown
                                concern={a.concern_prob}
                                urgency={a.urgency_score}
                                riskCategory={a.risk_category}
                                probabilities={a.probabilities}
                              />
                            </CollapsibleContent>
                          </Collapsible>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2 sm:flex-col sm:items-stretch">
                        <Button
                          size="sm"
                          onClick={() => setOpenComposerId(isOpen ? null : member.id)}
                          className="rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
                        >
                          <Mic className="size-3.5" />
                          Send voice note in {langLbl}
                        </Button>
                        <div className="flex items-center justify-between gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:bg-white/[0.06] hover:text-white"
                            onClick={() => onOpenMember(member.id)}
                          >
                            Details
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-muted-foreground hover:bg-white/[0.06] hover:text-white"
                            onClick={() => handleResolve(a.id)}
                          >
                            <Check className="size-3.5" />
                            Done
                          </Button>
                        </div>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="space-y-3 border-t border-white/[0.07] pt-4">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="mr-1 text-[11px] font-medium text-muted-foreground">
                            Quick fill:
                          </span>
                          {presets.map((p) => (
                            <Button
                              key={p.label}
                              type="button"
                              variant="outline"
                              size="xs"
                              className="rounded-full border-white/[0.1] bg-[#18181D] text-muted-foreground hover:border-white/[0.2] hover:text-white"
                              onClick={() =>
                                setDrafts((prev) => ({ ...prev, [member.id]: p.text }))
                              }
                            >
                              {p.label}
                            </Button>
                          ))}
                        </div>

                        <Textarea
                          rows={3}
                          value={drafts[member.id] ?? exp.message}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [member.id]: e.target.value }))
                          }
                          placeholder={`Write in English — translated to ${langLbl}.`}
                          className="border-white/[0.1] bg-[#18181D] text-white"
                        />
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                            <Switch
                              checked={voiceOn}
                              onCheckedChange={(checked) =>
                                setWithVoice((prev) => ({ ...prev, [member.id]: checked }))
                              }
                            />
                            Include spoken voice note in {langLbl}
                          </label>
                          <div className="flex items-center gap-2">
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setOpenComposerId(null)}
                            >
                              Cancel
                            </Button>
                            <Button
                              size="sm"
                              disabled={sendingId === member.id}
                              onClick={() => handleSendInline(member, exp.message)}
                              className="rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
                            >
                              {sendingId === member.id ? (
                                <Loader2 className="size-3.5 animate-spin" />
                              ) : (
                                <Send className="size-3.5" />
                              )}
                              Translate & send
                            </Button>
                          </div>
                        </div>

                        {sent && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#22C57E]/25 bg-[#22C57E]/10 p-3">
                            <div className="flex min-w-0 flex-1 items-start gap-3">
                              {sent.audio_b64 && (
                                <Button
                                  size="icon-sm"
                                  className="shrink-0 rounded-full bg-white text-zinc-950 hover:bg-zinc-200"
                                  onClick={() => playBase64Wav(sent.audio_b64!)}
                                  aria-label="Play voice note"
                                >
                                  <Play className="size-3.5 fill-current" />
                                </Button>
                              )}
                              <div className="min-w-0 space-y-0.5 text-sm">
                                <p className="text-xs font-medium text-[#22C57E]">
                                  Sent in {langLabel(sent.target_lang)}
                                </p>
                                <p className="text-[#E4E4EC]">{sent.translated_text}</p>
                              </div>
                            </div>
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => handleResolve(a.id)}
                              className="shrink-0 rounded-full border-[#22C57E]/30 bg-transparent text-[#22C57E] hover:bg-[#22C57E]/15 hover:text-[#22C57E]"
                            >
                              <Check className="size-3.5" />
                              Mark check-in done
                            </Button>
                          </div>
                        )}
                      </div>
                    )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </section>

      {/* Everyone triage queue */}
      <section className="space-y-3 pt-2">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-medium text-white">Everyone</h2>
            <div className="flex flex-wrap gap-1">
              {(
                [
                  { id: "all", label: "All" },
                  { id: "alert", label: "Needs you" },
                  { id: "watch", label: "Keep an eye" },
                  { id: "ok", label: "On track" },
                ] as const
              ).map((item) => {
                const active = filter === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFilter(item.id)}
                    className={`rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-white/[0.2] bg-white/[0.1] text-white"
                        : "border-transparent text-muted-foreground hover:text-white"
                    }`}
                  >
                    {item.label}{" "}
                    <span className="tabular-nums opacity-70">{counts[item.id]}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <span className="text-xs text-muted-foreground">Sorted by urgency</span>
        </div>

        <Card className="overflow-hidden rounded-2xl border-white/[0.08] bg-[#121215] py-0">
          <Table>
            <TableHeader>
              <TableRow className="border-white/[0.07] hover:bg-transparent">
                <TableHead className="pl-5 text-xs text-muted-foreground">Person</TableHead>
                <TableHead className="text-xs text-muted-foreground">Today</TableHead>
                <TableHead className="hidden text-xs text-muted-foreground lg:table-cell">
                  Calories
                </TableHead>
                <TableHead className="hidden text-xs text-muted-foreground lg:table-cell">
                  Protein
                </TableHead>
                <TableHead className="hidden text-xs text-muted-foreground sm:table-cell">
                  Sugar
                </TableHead>
                <TableHead className="pr-5 text-right text-xs text-muted-foreground">
                  Streak
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {visibleMembers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    No one matches this filter right now.
                  </TableCell>
                </TableRow>
              ) : (
                visibleMembers.map(({ m, st }) => {
                  const sugarOver = m.today_totals.sugar_g > m.targets.sugar_g;
                  return (
                    <TableRow
                      key={m.id}
                      className="group cursor-pointer border-white/[0.06] transition-colors hover:bg-white/[0.03]"
                      onClick={() => onOpenMember(m.id)}
                    >
                      <TableCell className="py-3.5 pl-5">
                        <div className="flex items-center gap-3">
                          <Avatar className="size-9 border border-white/[0.08]">
                            <AvatarFallback className="bg-[#1C1C22] text-white">
                              {initials(m.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div className="min-w-0">
                            <div className="truncate font-medium text-white">{m.name}</div>
                            <div className="truncate text-xs text-muted-foreground">
                              {langLabel(m.lang_code)} · {m.last_meal_name || "No meals yet"}
                            </div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <StatusDot status={st} />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <MacroCell
                          value={m.today_totals.calories}
                          target={m.targets.calories}
                          indicatorClass="[&_[data-slot=progress-indicator]]:bg-[#F5B922]"
                        />
                      </TableCell>
                      <TableCell className="hidden lg:table-cell">
                        <MacroCell
                          value={m.today_totals.protein_g}
                          target={m.targets.protein_g}
                          unit="g"
                          indicatorClass="[&_[data-slot=progress-indicator]]:bg-[#7C5CFF]"
                        />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <MacroCell
                          value={m.today_totals.sugar_g}
                          target={m.targets.sugar_g}
                          unit="g"
                          over={sugarOver}
                          indicatorClass={
                            sugarOver
                              ? "[&_[data-slot=progress-indicator]]:bg-[#F0442B]"
                              : "[&_[data-slot=progress-indicator]]:bg-[#22C57E]"
                          }
                        />
                      </TableCell>
                      <TableCell className="pr-5 text-right">
                        <div className="inline-flex items-center gap-2">
                          <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-[#F5B922]">
                            <Flame className="size-3.5" />
                            {m.streak_days}d
                          </span>
                          <ArrowUpRight className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })
              )}
            </TableBody>
          </Table>
        </Card>
      </section>

      {/* Weekly standing — Coach mode ONLY */}
      {circle.persona_type === "trainer" && (
        <section className="space-y-3 pt-2">
          <div className="flex items-baseline justify-between">
            <h2 className="text-sm font-medium text-white">Weekly standing</h2>
            <span className="text-xs text-muted-foreground">Consistency & logged meals</span>
          </div>
          <Card className="overflow-hidden rounded-2xl border-white/[0.08] bg-[#121215] py-0">
            <Table>
              <TableBody>
                {[...members]
                  .sort((a, b) => b.xp - a.xp)
                  .map((m, idx) => (
                    <TableRow
                      key={m.id}
                      className="cursor-pointer border-white/[0.06] hover:bg-white/[0.03]"
                      onClick={() => onOpenMember(m.id)}
                    >
                      <TableCell className="w-10 pl-5 font-medium tabular-nums text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8 border border-white/[0.08]">
                            <AvatarFallback className="bg-[#1C1C22] text-white">
                              {initials(m.name)}
                            </AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="text-sm font-medium text-white">{m.name}</div>
                            <div className="text-xs text-muted-foreground">{m.role_label}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[#F5B922]">
                          <Flame className="size-3.5" />
                          {m.streak_days}d
                        </span>
                      </TableCell>
                      <TableCell className="w-24 pr-5 text-right text-xs font-medium tabular-nums text-white">
                        {fmt(m.xp)} pts
                      </TableCell>
                    </TableRow>
                  ))}
              </TableBody>
            </Table>
          </Card>
        </section>
      )}
    </main>
  );
}
