import { useEffect, useState } from "react";
import { Bar, BarChart, ReferenceLine, XAxis } from "recharts";
import {
  ChevronRight,
  Droplets,
  Flame,
  Loader2,
  Play,
  Plus,
  RefreshCw,
  Send,
  Sparkles,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { Separator } from "@/components/ui/separator";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { playBase64Wav } from "@/lib/audio";
import {
  fmt,
  initials,
  langLabel,
  rarity,
  RISK_LABELS,
  r0,
  statusOf,
} from "@/lib/nutrition";
import type { AlertItem, MemberDetail } from "@/lib/types";

interface MemberSheetProps {
  memberId: number | null;
  alerts: AlertItem[];
  onClose: () => void;
  onOpenMemberApp: (memberId: number) => void;
  onRefresh: () => Promise<void>;
}

const CHART_CONFIG = {
  calories: { label: "Calories", color: "var(--foreground)" },
  protein_g: { label: "Protein (g)", color: "var(--foreground)" },
} satisfies ChartConfig;

export function MemberSheet({
  memberId,
  alerts,
  onClose,
  onOpenMemberApp,
  onRefresh,
}: MemberSheetProps) {
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [sliderDays, setSliderDays] = useState(7);
  const [chartMetric, setChartMetric] = useState<"calories" | "protein_g">("calories");
  const [nudgeText, setNudgeText] = useState("");
  const [nudgeVoice, setNudgeVoice] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [chalTitle, setChalTitle] = useState("");
  const [chalTarget, setChalTarget] = useState("3");

  const loadDetail = async (id: number) => {
    setLoading(true);
    try {
      const d = await api.getMember(id);
      setDetail(d);
      setSliderDays(d.streak_days || 7);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not load member");
      onClose();
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (memberId !== null) {
      loadDetail(memberId);
    } else {
      setDetail(null);
    }
  }, [memberId]);

  const reloadBoth = async () => {
    if (memberId !== null) {
      const d = await api.getMember(memberId);
      setDetail(d);
    }
    await onRefresh();
  };

  const speak = async (text: string, lang: string, cached?: string | null) => {
    if (cached) {
      playBase64Wav(cached);
      return;
    }
    toast.message(`Preparing audio in ${langLabel(lang)}…`);
    try {
      const res = await api.speak(text, lang);
      playBase64Wav(res.audio_b64);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Audio error");
    }
  };

  const runAction = async (key: string, fn: () => Promise<void>) => {
    setBusy(key);
    try {
      await fn();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(null);
    }
  };

  const st = detail ? statusOf(detail, alerts) : null;
  const rar = rarity(sliderDays);

  return (
    <Sheet open={memberId !== null} onOpenChange={(open) => !open && onClose()}>
      <SheetContent className="w-full overflow-y-auto data-[side=right]:sm:max-w-xl">
        {!detail || loading ? (
          <div className="space-y-4 p-6">
            <Skeleton className="h-12 w-48" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-36 w-full" />
          </div>
        ) : (
          <>
            <SheetHeader className="border-b pb-4 pr-12">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-11">
                    <AvatarFallback className="text-base">{initials(detail.name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <SheetTitle className="truncate">{detail.name}</SheetTitle>
                    <SheetDescription className="mt-0.5 flex flex-wrap items-center gap-2">
                      {st && (
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            st.key === "alert"
                              ? "text-red-600"
                              : st.key === "watch"
                                ? "text-amber-700"
                                : "text-emerald-700"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              st.key === "alert"
                                ? "bg-red-500"
                                : st.key === "watch"
                                  ? "bg-amber-500"
                                  : "bg-emerald-500"
                            }`}
                          />
                          {st.label}
                        </span>
                      )}
                      <Badge variant="secondary">{langLabel(detail.lang_code)}</Badge>
                      <span className="text-xs">{detail.diet_type}</span>
                    </SheetDescription>
                  </div>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => onOpenMemberApp(detail.id)}
                >
                  Open app
                </Button>
              </div>
            </SheetHeader>

            <div className="space-y-7 px-6 py-6">
              {/* In plain words */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    In plain words
                  </h3>
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={busy === "analogy"}
                    onClick={() =>
                      runAction("analogy", async () => {
                        await api.refreshAnalogy(detail.id);
                        await reloadBoth();
                      })
                    }
                  >
                    {busy === "analogy" ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3" />
                    )}
                    Refresh
                  </Button>
                </div>
                <p className="text-lg font-medium leading-snug tracking-tight">
                  {detail.last_analogy_quote || rarity(detail.streak_days).story}
                </p>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    speak(
                      detail.last_analogy_quote || rarity(detail.streak_days).story,
                      detail.lang_code
                    )
                  }
                >
                  <Volume2 className="size-3.5" />
                  Read aloud in {langLabel(detail.lang_code)}
                </Button>
              </section>

              <Separator />

              {/* Today meters */}
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Today
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs text-muted-foreground tabular-nums">
                    <Droplets className="size-3.5" />
                    {(detail.water_ml / 250).toFixed(1).replace(/\.0$/, "")} /{" "}
                    {Math.max(1, Math.round((detail.targets.water_ml || 2500) / 250))} glasses
                  </span>
                </div>
                {[
                  {
                    label: "Calories",
                    val: r0(detail.today_totals.calories),
                    tgt: r0(detail.targets.calories) || 1,
                    unit: " kcal",
                    cap:
                      detail.today_totals.calories <= detail.targets.calories
                        ? `${fmt(detail.targets.calories - detail.today_totals.calories)} kcal left`
                        : `${fmt(detail.today_totals.calories - detail.targets.calories)} kcal over`,
                    over: false,
                  },
                  {
                    label: "Protein",
                    val: r0(detail.today_totals.protein_g),
                    tgt: r0(detail.targets.protein_g) || 1,
                    unit: " g",
                    cap:
                      detail.targets.protein_g > detail.today_totals.protein_g
                        ? `≈ ${Math.ceil((detail.targets.protein_g - detail.today_totals.protein_g) / 6)} boiled eggs to go`
                        : "Goal reached",
                    over: false,
                  },
                  {
                    label: "Sugar",
                    val: r0(detail.today_totals.sugar_g),
                    tgt: r0(detail.targets.sugar_g) || 1,
                    unit: " g",
                    cap: `${r0(detail.today_totals.sugar_g / 4)} sugar cubes${
                      detail.today_totals.sugar_g > detail.targets.sugar_g
                        ? ` · ${(detail.today_totals.sugar_g / Math.max(detail.targets.sugar_g, 1)).toFixed(1)}× limit`
                        : ` of ${r0(detail.targets.sugar_g / 4)}`
                    }`,
                    over: detail.today_totals.sugar_g > detail.targets.sugar_g,
                  },
                ].map((row) => (
                  <div key={row.label} className="space-y-1.5">
                    <div className="flex items-baseline justify-between text-sm">
                      <span className="font-medium">{row.label}</span>
                      <span className="tabular-nums">
                        <span className="font-semibold">{fmt(row.val)}</span>
                        <span className="text-muted-foreground">
                          {" "}
                          / {fmt(row.tgt)}
                          {row.unit}
                        </span>
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, (row.val / row.tgt) * 100)}
                      className={`h-1.5 ${row.over ? "[&_[data-slot=progress-indicator]]:bg-red-500" : ""}`}
                    />
                    <p
                      className={`text-xs ${row.over ? "font-medium text-red-600" : "text-muted-foreground"}`}
                    >
                      {row.cap}
                    </p>
                  </div>
                ))}
              </section>

              <Separator />

              {/* Meals today */}
              <section className="space-y-3">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Meals today
                </h3>
                {detail.today_meals.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nothing logged yet today.</p>
                ) : (
                  <div className="divide-y">
                    {detail.today_meals.map((meal) => {
                      const given = new Set((meal.cheers || []).map((c) => c.emoji));
                      return (
                        <div key={meal.id} className="flex items-center gap-3 py-3 first:pt-0">
                          {meal.photo_thumb_b64 ? (
                            <img
                              src={`data:image/jpeg;base64,${meal.photo_thumb_b64}`}
                              alt=""
                              className="size-10 rounded-md border object-cover"
                            />
                          ) : (
                            <span className="w-16 shrink-0 text-xs capitalize text-muted-foreground">
                              {meal.meal_type}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center gap-1.5">
                              <span className="truncate text-sm font-medium">{meal.meal_name}</span>
                              <Badge variant="outline" className="text-[10px]">
                                {meal.precision_mode === "exact" ? "Exact" : "Estimate"}
                              </Badge>
                            </div>
                            <p className="text-xs tabular-nums text-muted-foreground">
                              {fmt(meal.totals.calories)} kcal · {r0(meal.totals.protein_g)}g P ·{" "}
                              {r0(meal.totals.sugar_g)}g sugar
                            </p>
                          </div>
                          <div className="flex gap-1">
                            {["❤️", "👏", "💧"].map((em) => (
                              <Button
                                key={em}
                                variant={given.has(em) ? "secondary" : "ghost"}
                                size="icon-xs"
                                onClick={() =>
                                  runAction(`cheer-${meal.id}`, async () => {
                                    await api.cheerMeal(
                                      detail.id,
                                      meal.id,
                                      em,
                                      detail.circle?.overseer_name || "Guardian"
                                    );
                                    toast.success(`Sent ${em}`);
                                    await reloadBoth();
                                  })
                                }
                              >
                                {em}
                              </Button>
                            ))}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </section>

              <Separator />

              {/* Consistency streak with shadcn Slider */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Consistency streak
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums">
                    <Flame className="size-3.5 text-amber-500" />
                    {detail.streak_days} days
                  </span>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {Array.from({ length: Math.min(sliderDays, 21) }).map((_, i) => (
                    <span key={i} className="size-2.5 rounded-full bg-foreground" />
                  ))}
                  {sliderDays > 21 && (
                    <span className="self-center text-xs text-muted-foreground">
                      +{sliderDays - 21} more
                    </span>
                  )}
                </div>
                <div>
                  <p className="text-3xl font-semibold tracking-tight tabular-nums">{rar.label}</p>
                  <p className="mt-1 text-sm text-muted-foreground">{rar.story}</p>
                </div>
                <div className="space-y-2 pt-2">
                  <Slider
                    min={1}
                    max={60}
                    step={1}
                    value={[sliderDays]}
                    onValueChange={([v]) => setSliderDays(v)}
                  />
                  <div className="flex justify-between text-xs text-muted-foreground tabular-nums">
                    <span>1 day</span>
                    <span>What if {sliderDays} days?</span>
                    <span>60 days</span>
                  </div>
                </div>
              </section>

              <Separator />

              {/* Last 7 days with official shadcn Chart (Recharts) */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Last 7 days
                  </h3>
                  <Tabs
                    value={chartMetric}
                    onValueChange={(v) => setChartMetric(v as "calories" | "protein_g")}
                  >
                    <TabsList className="h-7">
                      <TabsTrigger value="calories" className="text-xs">
                        Calories
                      </TabsTrigger>
                      <TabsTrigger value="protein_g" className="text-xs">
                        Protein
                      </TabsTrigger>
                    </TabsList>
                  </Tabs>
                </div>
                <ChartContainer config={CHART_CONFIG} className="h-44 w-full">
                  <BarChart data={detail.history_7d} margin={{ top: 10, right: 6, left: 6, bottom: 0 }}>
                    <XAxis
                      dataKey="label"
                      tickLine={false}
                      axisLine={false}
                      fontSize={12}
                    />
                    <ReferenceLine
                      y={
                        chartMetric === "calories"
                          ? detail.targets.calories
                          : detail.targets.protein_g
                      }
                      stroke="var(--border)"
                      strokeDasharray="4 4"
                    />
                    <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                    <Bar
                      dataKey={chartMetric}
                      fill={`var(--color-${chartMetric})`}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ChartContainer>
              </section>

              <Separator />

              {/* Health check & food-first plan */}
              <section className="space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                    Health check & plan
                  </h3>
                  <Button
                    variant="ghost"
                    size="xs"
                    disabled={busy === "prism"}
                    onClick={() =>
                      runAction("prism", async () => {
                        const res = await api.checkPrism(detail.id);
                        toast.success(
                          res.alert_created ? "Flagged for check-in." : "Health check updated."
                        );
                        await reloadBoth();
                      })
                    }
                  >
                    {busy === "prism" ? (
                      <Loader2 className="size-3 animate-spin" />
                    ) : (
                      <RefreshCw className="size-3" />
                    )}
                    Re-check
                  </Button>
                </div>

                {detail.last_prism && (
                  <Collapsible>
                    <CollapsibleTrigger className="group inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                      <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
                      See assessment breakdown
                    </CollapsibleTrigger>
                    <CollapsibleContent>
                      <div className="mt-2 space-y-1.5 rounded-lg border bg-muted/40 p-3 text-xs">
                        {Object.entries(detail.last_prism.risk_probabilities || {})
                          .sort((a, b) => b[1] - a[1])
                          .map(([k, v]) => (
                            <div
                              key={k}
                              className="grid grid-cols-[135px_1fr_36px] items-center gap-2"
                            >
                              <span className="text-muted-foreground">{RISK_LABELS[k] || k}</span>
                              <Progress
                                value={Math.max(2, r0(v * 100))}
                                className={
                                  k === "balanced"
                                    ? "[&_[data-slot=progress-indicator]]:bg-emerald-600"
                                    : k === detail.last_prism?.risk_category
                                      ? "[&_[data-slot=progress-indicator]]:bg-red-500"
                                      : "[&_[data-slot=progress-indicator]]:bg-muted-foreground/40"
                                }
                              />
                              <span className="text-right tabular-nums">{r0(v * 100)}%</span>
                            </div>
                          ))}
                      </div>
                    </CollapsibleContent>
                  </Collapsible>
                )}

                {detail.last_supplements.length === 0 ? (
                  <p className="text-sm text-muted-foreground">
                    Generate Indian food-first and supplement suggestions from the last 7 days.
                  </p>
                ) : (
                  <div className="divide-y">
                    {detail.last_supplements.map((s) => (
                      <div key={s.name} className="space-y-1 py-3 first:pt-0 text-sm">
                        <div className="font-medium">{s.name}</div>
                        <p className="text-muted-foreground">{s.why_needed}</p>
                        <p className="text-xs text-emerald-700">
                          Food first: {s.food_first_indian_option}
                        </p>
                        {s.caution_note && (
                          <p className="text-xs text-muted-foreground">{s.caution_note}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                <Button
                  variant="outline"
                  size="sm"
                  disabled={busy === "supps"}
                  onClick={() =>
                    runAction("supps", async () => {
                      await api.analyzeSupplements(detail.id);
                      toast.success("Food-first plan updated.");
                      await reloadBoth();
                    })
                  }
                >
                  {busy === "supps" ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="size-3.5" />
                  )}
                  Update 7-day plan
                </Button>
                <p className="text-[11px] leading-relaxed text-muted-foreground">
                  {detail.medical_disclaimer}
                </p>
              </section>

              <Separator />

              {/* Voice note */}
              <section className="space-y-3">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Send a voice note
                </h3>
                <Textarea
                  rows={3}
                  value={nudgeText}
                  onChange={(e) => setNudgeText(e.target.value)}
                  placeholder={`Write in English — translated to ${langLabel(detail.lang_code)}.`}
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                    <Switch checked={nudgeVoice} onCheckedChange={setNudgeVoice} />
                    Speak in {langLabel(detail.lang_code)}
                  </label>
                  <Button
                    size="sm"
                    disabled={busy === "nudge"}
                    onClick={() =>
                      runAction("nudge", async () => {
                        if (!nudgeText.trim()) {
                          toast.error("Write a short message first.");
                          return;
                        }
                        const res = await api.sendNudge(detail.circle_id, {
                          member_id: detail.id,
                          sender_name: detail.circle?.overseer_name || "Guardian",
                          text: nudgeText.trim(),
                          synthesize_voice: nudgeVoice,
                        });
                        if (res.audio_b64) playBase64Wav(res.audio_b64);
                        setNudgeText("");
                        toast.success(`Sent in ${langLabel(res.target_lang)}.`);
                        await reloadBoth();
                      })
                    }
                  >
                    {busy === "nudge" ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <Send className="size-3.5" />
                    )}
                    Send in {langLabel(detail.lang_code)}
                  </Button>
                </div>

                {detail.nudges.slice(0, 3).map((n) => (
                  <div key={n.id} className="space-y-1 rounded-lg border bg-muted/30 p-3 text-sm">
                    <p className="text-xs text-muted-foreground">{n.original_text}</p>
                    <p>{n.translated_text}</p>
                    <Button
                      variant="ghost"
                      size="xs"
                      onClick={() => speak(n.translated_text, n.target_lang, n.audio_b64)}
                    >
                      <Play className="size-3 fill-current" />
                      Play
                    </Button>
                  </div>
                ))}
              </section>

              <Separator />

              {/* Goals */}
              <section className="space-y-3">
                <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Goals
                </h3>
                {detail.challenges.length === 0 ? (
                  <p className="text-sm text-muted-foreground">No goals assigned yet.</p>
                ) : (
                  <div className="space-y-3">
                    {detail.challenges.map((c) => (
                      <div key={c.id} className="space-y-1.5">
                        <div className="flex justify-between text-sm">
                          <span className="font-medium">{c.title}</span>
                          <span className="text-xs tabular-nums text-muted-foreground">
                            {c.current_count}/{c.target_count}
                            {c.status === "completed" ? " · Done" : ""}
                          </span>
                        </div>
                        <Progress
                          value={Math.min(100, (c.current_count / Math.max(c.target_count, 1)) * 100)}
                          className={
                            c.status === "completed"
                              ? "[&_[data-slot=progress-indicator]]:bg-emerald-600"
                              : ""
                          }
                        />
                      </div>
                    ))}
                  </div>
                )}

                <Collapsible>
                  <CollapsibleTrigger className="group inline-flex items-center gap-1 pt-1 text-xs font-medium text-muted-foreground hover:text-foreground">
                    <Plus className="size-3.5" />
                    Assign a new goal
                  </CollapsibleTrigger>
                  <CollapsibleContent>
                    <div className="mt-3 space-y-3 rounded-lg border bg-muted/30 p-3">
                      <div className="space-y-1.5">
                        <Label htmlFor="gc-title">Goal</Label>
                        <Input
                          id="gc-title"
                          value={chalTitle}
                          onChange={(e) => setChalTitle(e.target.value)}
                          placeholder="15-minute walk after dinner"
                        />
                      </div>
                      <div className="flex items-end gap-2">
                        <div className="w-24 space-y-1.5">
                          <Label htmlFor="gc-target">Times</Label>
                          <Input
                            id="gc-target"
                            type="number"
                            min={1}
                            max={30}
                            value={chalTarget}
                            onChange={(e) => setChalTarget(e.target.value)}
                          />
                        </div>
                        <Button
                          size="sm"
                          disabled={busy === "chal"}
                          onClick={() =>
                            runAction("chal", async () => {
                              if (!chalTitle.trim()) {
                                toast.error("Add a short goal first.");
                                return;
                              }
                              await api.createChallenge(detail.circle_id, {
                                member_id: detail.id,
                                title: chalTitle.trim(),
                                description: "",
                                target_count: Number(chalTarget) || 3,
                                xp_reward: 100,
                              });
                              setChalTitle("");
                              toast.success("Goal assigned.");
                              await reloadBoth();
                            })
                          }
                        >
                          Assign
                        </Button>
                      </div>
                    </div>
                  </CollapsibleContent>
                </Collapsible>
              </section>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
