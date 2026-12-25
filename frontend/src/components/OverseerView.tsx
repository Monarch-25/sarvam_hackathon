import { useState } from "react";
import {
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

function StatusDot({ status }: { status: { key: "ok" | "watch" | "alert"; label: string } }) {
  const dotColor =
    status.key === "alert"
      ? "bg-red-500"
      : status.key === "watch"
        ? "bg-amber-500"
        : "bg-emerald-500";
  const textColor =
    status.key === "alert"
      ? "text-red-600"
      : status.key === "watch"
        ? "text-amber-700"
        : "text-emerald-700";

  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap ${textColor}`}>
      <span className={`size-1.5 rounded-full ${dotColor}`} />
      {status.label}
    </span>
  );
}

function MacroCell({
  value,
  target,
  unit = "",
  alertWhenOver = false,
}: {
  value: number;
  target: number;
  unit?: string;
  alertWhenOver?: boolean;
}) {
  const safeTarget = Math.max(target || 1, 1);
  const pct = Math.min(100, (value / safeTarget) * 100);
  const over = alertWhenOver && value > safeTarget;

  return (
    <div className="w-24 space-y-1.5">
      <div className="text-xs tabular-nums text-muted-foreground">
        <span className={`font-medium ${over ? "text-red-600" : "text-foreground"}`}>
          {fmt(value)}
        </span>
        {" / "}
        {fmt(target)}
        {unit}
      </div>
      <Progress
        value={pct}
        className={over ? "[&_[data-slot=progress-indicator]]:bg-red-500" : ""}
      />
    </div>
  );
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
  return (
    <div className="mt-3 space-y-2.5 rounded-lg border bg-muted/40 p-3.5 text-xs">
      <p className="text-muted-foreground">
        Assessed by <span className="font-medium text-foreground">Sarvam Prism</span> —{" "}
        {r0(concern * 100)}% likelihood of needing attention today (urgency{" "}
        {urgency.toFixed(1)}/4).
      </p>
      <div className="space-y-1.5">
        {rows.map(([key, val]) => {
          const pct = r0(val * 100);
          const colorClass =
            key === "balanced"
              ? "[&_[data-slot=progress-indicator]]:bg-emerald-600"
              : key === riskCategory
                ? "[&_[data-slot=progress-indicator]]:bg-red-500"
                : "[&_[data-slot=progress-indicator]]:bg-muted-foreground/40";
          return (
            <div key={key} className="grid grid-cols-[140px_1fr_36px] items-center gap-2.5">
              <span className="text-muted-foreground">{RISK_LABELS[key] || key}</span>
              <Progress value={Math.max(2, pct)} className={colorClass} />
              <span className="text-right font-medium tabular-nums">{pct}%</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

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

  const [openComposerId, setOpenComposerId] = useState<number | null>(null);
  const [drafts, setDrafts] = useState<Record<number, string>>({});
  const [withVoice, setWithVoice] = useState<Record<number, boolean>>({});
  const [sendingId, setSendingId] = useState<number | null>(null);
  const [sentMap, setSentMap] = useState<Record<number, Nudge>>({});

  const needsNames = alerts.map((a) => firstName(a.member_name));
  const okNames = members.filter((m) => !alertMemberIds.has(m.id)).map((m) => firstName(m.name));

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
      toast.success("Marked done.");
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
    <main className="mx-auto max-w-5xl space-y-10 px-4 py-10 pb-16 sm:px-6">
      {/* Header / One-sentence answer */}
      <section className="space-y-3">
        <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
          {circle.name}
        </p>
        <h1 className="text-3xl font-semibold tracking-tight sm:text-4xl">
          {timeGreeting()}, {greetingName(circle.overseer_name)}.
        </h1>
        <p className="max-w-2xl text-base text-muted-foreground sm:text-lg">
          {needsNames.length > 0 && okNames.length > 0 ? (
            <>
              <span className="font-medium text-foreground">{listNames(needsNames)}</span>{" "}
              <span className="text-red-600">
                need{needsNames.length === 1 ? "s" : ""} a check-in
              </span>
              . {listNames(okNames)} {okNames.length === 1 ? "is" : "are"} on track.
            </>
          ) : needsNames.length > 0 ? (
            <>
              <span className="font-medium text-foreground">{listNames(needsNames)}</span>{" "}
              <span className="text-red-600">
                need{needsNames.length === 1 ? "s" : ""} a check-in
              </span>{" "}
              today.
            </>
          ) : (
            "Everyone is on track today."
          )}
        </p>

        <div className="pt-1">
          <Button variant="outline" size="sm" onClick={handleToggleBrief} disabled={briefLoading}>
            {briefLoading ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Sparkles className="size-3.5" />
            )}
            {briefOpen && brief ? "Hide summary" : "Read today's summary"}
          </Button>
        </div>

        {briefOpen && brief && (
          <Card className="max-w-2xl border-l-2 border-l-foreground">
            <CardContent className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">
              {brief}
            </CardContent>
          </Card>
        )}
      </section>

      {/* Needs you */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold tracking-tight">Needs you</h2>
            {alerts.length > 0 && (
              <Badge variant="destructive" className="tabular-nums">
                {alerts.length}
              </Badge>
            )}
          </div>
          {alerts.length > 0 && (
            <span className="text-xs text-muted-foreground">One nudge is usually enough</span>
          )}
        </div>

        {alerts.length === 0 ? (
          <Alert>
            <CheckCircle2 className="size-4 text-emerald-600" />
            <AlertTitle>All clear today</AlertTitle>
            <AlertDescription>
              No one in {circle.name} needs urgent attention right now.
            </AlertDescription>
          </Alert>
        ) : (
          <div className="space-y-3">
            {alerts.map((a) => {
              const member = members.find((m) => m.id === a.member_id);
              if (!member) return null;
              const exp = explainAlert(a, member);
              const langLbl = langLabel(member.lang_code);
              const isOpen = openComposerId === member.id;
              const sent = sentMap[member.id];
              const voiceOn = withVoice[member.id] ?? true;

              return (
                <Card key={a.id} className="border-l-2 border-l-red-500">
                  <CardContent className="space-y-4">
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div className="flex min-w-0 items-start gap-3.5">
                        <Avatar className="size-10 shrink-0">
                          <AvatarFallback>{initials(member.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="text-sm font-medium">{member.name}</span>
                            <Badge variant="secondary">{langLbl}</Badge>
                            <StatusDot status={{ key: "alert", label: "Needs you" }} />
                          </div>
                          <p className="text-base font-medium leading-snug tracking-tight sm:text-lg">
                            {exp.head}
                          </p>
                          <p className="text-sm text-muted-foreground">{exp.analogy}</p>

                          <Collapsible className="pt-1">
                            <CollapsibleTrigger className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground">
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
                        >
                          <Mic className="size-3.5" />
                          Send voice note in {langLbl}
                        </Button>
                        <div className="flex items-center justify-between gap-1">
                          <Button variant="ghost" size="sm" onClick={() => onOpenMember(member.id)}>
                            Details
                          </Button>
                          <Button variant="ghost" size="sm" onClick={() => handleResolve(a.id)}>
                            <Check className="size-3.5" />
                            Done
                          </Button>
                        </div>
                      </div>
                    </div>

                    {isOpen && (
                      <div className="space-y-3 border-t pt-4">
                        <Textarea
                          rows={3}
                          value={drafts[member.id] ?? exp.message}
                          onChange={(e) =>
                            setDrafts((prev) => ({ ...prev, [member.id]: e.target.value }))
                          }
                          placeholder={`Write in English — translated to ${langLbl}.`}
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
                          <div className="flex items-start gap-3 rounded-lg border bg-emerald-50/60 p-3">
                            {sent.audio_b64 && (
                              <Button
                                variant="outline"
                                size="icon-sm"
                                className="shrink-0 rounded-full"
                                onClick={() => playBase64Wav(sent.audio_b64!)}
                                aria-label="Play voice note"
                              >
                                <Play className="size-3.5 fill-current" />
                              </Button>
                            )}
                            <div className="min-w-0 space-y-0.5 text-sm">
                              <p className="text-xs font-medium text-emerald-700">
                                Sent in {langLabel(sent.target_lang)}
                              </p>
                              <p>{sent.translated_text}</p>
                            </div>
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

      {/* Everyone table */}
      <section className="space-y-3">
        <div className="flex items-baseline justify-between">
          <h2 className="text-base font-semibold tracking-tight">Everyone</h2>
          <span className="text-xs text-muted-foreground">Select a row to inspect</span>
        </div>

        <Card className="overflow-hidden py-0">
          <Table>
            <TableHeader>
              <TableRow className="hover:bg-transparent">
                <TableHead className="pl-4">Person</TableHead>
                <TableHead>Today</TableHead>
                <TableHead className="hidden lg:table-cell">Calories</TableHead>
                <TableHead className="hidden lg:table-cell">Protein</TableHead>
                <TableHead className="hidden sm:table-cell">Sugar</TableHead>
                <TableHead className="pr-4 text-right">Streak</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {members.map((m) => {
                const st = statusOf(m, alerts);
                return (
                  <TableRow
                    key={m.id}
                    className="cursor-pointer"
                    onClick={() => onOpenMember(m.id)}
                  >
                    <TableCell className="py-3.5 pl-4">
                      <div className="flex items-center gap-3">
                        <Avatar className="size-9">
                          <AvatarFallback>{initials(m.name)}</AvatarFallback>
                        </Avatar>
                        <div className="min-w-0">
                          <div className="truncate font-medium">{m.name}</div>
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
                      <MacroCell value={m.today_totals.calories} target={m.targets.calories} />
                    </TableCell>
                    <TableCell className="hidden lg:table-cell">
                      <MacroCell
                        value={m.today_totals.protein_g}
                        target={m.targets.protein_g}
                        unit="g"
                      />
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      <MacroCell
                        value={m.today_totals.sugar_g}
                        target={m.targets.sugar_g}
                        unit="g"
                        alertWhenOver
                      />
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-muted-foreground">
                        <Flame className="size-3.5 text-amber-500" />
                        {m.streak_days}d
                      </span>
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </Card>
      </section>

      {/* Weekly standing — Coach mode ONLY */}
      {circle.persona_type === "trainer" && (
        <section className="space-y-3">
          <div className="flex items-baseline justify-between">
            <h2 className="text-base font-semibold tracking-tight">Weekly standing</h2>
            <span className="text-xs text-muted-foreground">Consistency & logged meals</span>
          </div>
          <Card className="overflow-hidden py-0">
            <Table>
              <TableBody>
                {[...members]
                  .sort((a, b) => b.xp - a.xp)
                  .map((m, idx) => (
                    <TableRow
                      key={m.id}
                      className="cursor-pointer"
                      onClick={() => onOpenMember(m.id)}
                    >
                      <TableCell className="w-10 pl-4 font-medium tabular-nums text-muted-foreground">
                        {idx + 1}
                      </TableCell>
                      <TableCell className="py-3">
                        <div className="flex items-center gap-2.5">
                          <Avatar className="size-8">
                            <AvatarFallback>{initials(m.name)}</AvatarFallback>
                          </Avatar>
                          <div>
                            <div className="text-sm font-medium">{m.name}</div>
                            <div className="text-xs text-muted-foreground">{m.role_label}</div>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <span className="inline-flex items-center gap-1 text-xs tabular-nums text-muted-foreground">
                          <Flame className="size-3.5 text-amber-500" />
                          {m.streak_days}d
                        </span>
                      </TableCell>
                      <TableCell className="w-24 pr-4 text-right text-xs font-medium tabular-nums text-muted-foreground">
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
