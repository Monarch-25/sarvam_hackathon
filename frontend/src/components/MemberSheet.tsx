import { useEffect, useState } from "react";
import { Bar, BarChart, Cell, ReferenceLine, XAxis } from "recharts";
import {
  ChevronLeft,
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
import { RiskGauge } from "@/components/RiskGauge";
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
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { api } from "@/lib/api";
import { playBase64Wav } from "@/lib/audio";
import {
  firstName,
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
  memberIds: number[];
  alerts: AlertItem[];
  onClose: () => void;
  onNavigateMember: (memberId: number) => void;
  onOpenMemberApp: (memberId: number) => void;
  onRefresh: () => Promise<void>;
}

const CHART_CONFIG = {
  calories: { label: "Calories", color: "#F5B922" },
  protein_g: { label: "Protein (g)", color: "#7C5CFF" },
} satisfies ChartConfig;

const BAR_SPECTRUM = ["#F0442B", "#F5B922", "#22C57E", "#7C5CFF"];

export function MemberSheet({
  memberId,
  memberIds,
  alerts,
  onClose,
  onNavigateMember,
  onOpenMemberApp,
  onRefresh,
}: MemberSheetProps) {
  const [detail, setDetail] = useState<MemberDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState<"overview" | "trends" | "engage">("overview");
  const [sliderDays, setSliderDays] = useState(7);
  const [chartMetric, setChartMetric] = useState<"calories" | "protein_g">("calories");
  const [nudgeText, setNudgeText] = useState("");
  const [nudgeVoice, setNudgeVoice] = useState(true);
  const [busy, setBusy] = useState<string | null>(null);
  const [chalTitle, setChalTitle] = useState("");
  const [chalTarget, setChalTarget] = useState("3");

  const currentIndex = memberId !== null ? memberIds.indexOf(memberId) : -1;
  const prevId =
    currentIndex > 0 ? memberIds[currentIndex - 1] : memberIds.length > 1 ? memberIds[memberIds.length - 1] : null;
  const nextId =
    currentIndex >= 0 && currentIndex < memberIds.length - 1
      ? memberIds[currentIndex + 1]
      : memberIds.length > 1
        ? memberIds[0]
        : null;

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
      <SheetContent className="w-full overflow-y-auto border-l border-white/[0.08] bg-[#111114] data-[side=right]:sm:max-w-xl">
        {!detail || loading ? (
          <div className="space-y-4 p-6">
            <Skeleton className="h-12 w-48 bg-white/[0.06]" />
            <Skeleton className="h-24 w-full bg-white/[0.06]" />
            <Skeleton className="h-36 w-full bg-white/[0.06]" />
          </div>
        ) : (
          <>
            <SheetHeader className="border-b border-white/[0.07] pb-4 pr-12">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar className="size-11 border border-white/[0.08]">
                    <AvatarFallback className="bg-[#1C1C22] text-base text-white">
                      {initials(detail.name)}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0">
                    <SheetTitle className="truncate text-white">{detail.name}</SheetTitle>
                    <SheetDescription className="mt-0.5 flex flex-wrap items-center gap-2">
                      {st && (
                        <span
                          className={`inline-flex items-center gap-1.5 text-xs font-medium ${
                            st.key === "alert"
                              ? "text-[#F0442B]"
                              : st.key === "watch"
                                ? "text-[#F5B922]"
                                : "text-[#22C57E]"
                          }`}
                        >
                          <span
                            className={`size-1.5 rounded-full ${
                              st.key === "alert"
                                ? "bg-[#F0442B]"
                                : st.key === "watch"
                                  ? "bg-[#F5B922]"
                                  : "bg-[#22C57E]"
                            }`}
                          />
                          {st.label}
                        </span>
                      )}
                      <Badge variant="secondary" className="bg-white/[0.06] text-[#C8C8D2]">
                        {langLabel(detail.lang_code)}
                      </Badge>
                    </SheetDescription>
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-1">
                  {prevId !== null && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Previous person"
                      onClick={() => onNavigateMember(prevId)}
                      className="rounded-full text-muted-foreground hover:bg-white/[0.08] hover:text-white"
                    >
                      <ChevronLeft className="size-4" />
                    </Button>
                  )}
                  {nextId !== null && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Next person"
                      onClick={() => onNavigateMember(nextId)}
                      className="rounded-full text-muted-foreground hover:bg-white/[0.08] hover:text-white"
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  )}
                  <Button
                    size="sm"
                    onClick={() => onOpenMemberApp(detail.id)}
                    className="ml-1 rounded-full bg-white text-zinc-950 hover:bg-zinc-200"
                  >
                    Open app
                  </Button>
                </div>
              </div>
            </SheetHeader>

            <div className="px-6 py-5">
              <Tabs
                value={tab}
                onValueChange={(v) => setTab(v as "overview" | "trends" | "engage")}
                className="gap-5"
              >
                <TabsList className="grid w-full grid-cols-3 rounded-full border border-white/[0.07] bg-[#16161B] p-1">
                  <TabsTrigger
                    value="overview"
                    className="rounded-full text-xs font-medium dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white"
                  >
                    Overview
                  </TabsTrigger>
                  <TabsTrigger
                    value="trends"
                    className="rounded-full text-xs font-medium dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white"
                  >
                    Trends & Plan
                  </TabsTrigger>
                  <TabsTrigger
                    value="engage"
                    className="rounded-full text-xs font-medium dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white"
                  >
                    Engage
                  </TabsTrigger>
                </TabsList>

                {/* TAB 1: Overview */}
                <TabsContent value="overview" className="space-y-6">
                  <section className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#16161B] p-4 datara-hero-glow">
                    <div className="flex items-center justify-between">
                      <h3 className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
                        In plain words
                      </h3>
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={busy === "analogy"}
                        className="text-muted-foreground hover:text-white"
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
                    <p className="text-base font-medium leading-snug tracking-tight text-white">
                      {detail.last_analogy_quote || rarity(detail.streak_days).story}
                    </p>
                    <Button
                      variant="outline"
                      size="sm"
                      className="rounded-full border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08]"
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

                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Today
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs tabular-nums text-[#38BDF8]">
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
                        barClass: "[&_[data-slot=progress-indicator]]:bg-[#F5B922]",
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
                        barClass: "[&_[data-slot=progress-indicator]]:bg-[#7C5CFF]",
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
                        barClass:
                          detail.today_totals.sugar_g > detail.targets.sugar_g
                            ? "[&_[data-slot=progress-indicator]]:bg-[#F0442B]"
                            : "[&_[data-slot=progress-indicator]]:bg-[#22C57E]",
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
                          <span className="font-medium text-white">{row.label}</span>
                          <span className="tabular-nums">
                            <span className="font-semibold text-white">{fmt(row.val)}</span>
                            <span className="text-muted-foreground">
                              {" "}
                              / {fmt(row.tgt)}
                              {row.unit}
                            </span>
                          </span>
                        </div>
                        <Progress
                          value={Math.min(100, (row.val / row.tgt) * 100)}
                          className={`h-1.5 bg-white/[0.07] ${row.barClass}`}
                        />
                        <p
                          className={`text-xs ${row.over ? "font-medium text-[#F0442B]" : "text-muted-foreground"}`}
                        >
                          {row.cap}
                        </p>
                      </div>
                    ))}
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Meals today
                    </h3>
                    {detail.today_meals.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Nothing logged yet today.</p>
                    ) : (
                      <div className="divide-y divide-white/[0.06] rounded-xl border border-white/[0.07] bg-[#16161B] px-3.5">
                        {detail.today_meals.map((meal) => {
                          const given = new Set((meal.cheers || []).map((c) => c.emoji));
                          return (
                            <div key={meal.id} className="flex items-center gap-3 py-3">
                              {meal.photo_thumb_b64 ? (
                                <img
                                  src={`data:image/jpeg;base64,${meal.photo_thumb_b64}`}
                                  alt=""
                                  className="size-10 rounded-lg border border-white/[0.08] object-cover"
                                />
                              ) : (
                                <span className="w-16 shrink-0 text-xs capitalize text-muted-foreground">
                                  {meal.meal_type}
                                </span>
                              )}
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-medium text-white">
                                    {meal.meal_name}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="border-white/[0.12] text-[10px] text-muted-foreground"
                                  >
                                    {meal.precision_mode === "exact" ? "Exact" : "Estimate"}
                                  </Badge>
                                </div>
                                <p className="text-xs tabular-nums text-muted-foreground">
                                  {fmt(meal.totals.calories)} kcal · {r0(meal.totals.protein_g)}g P
                                  · {r0(meal.totals.sugar_g)}g sugar
                                </p>
                              </div>
                              <div className="flex gap-1">
                                {["❤️", "👏", "💧"].map((em) => (
                                  <Button
                                    key={em}
                                    variant={given.has(em) ? "secondary" : "ghost"}
                                    size="icon-xs"
                                    className={
                                      given.has(em) ? "bg-white/[0.12]" : "hover:bg-white/[0.06]"
                                    }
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
                </TabsContent>

                {/* TAB 2: Trends & Plan */}
                <TabsContent value="trends" className="space-y-6">
                  <section className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#16161B] p-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Consistency streak
                      </h3>
                      <span className="inline-flex items-center gap-1 text-xs font-medium tabular-nums text-[#F5B922]">
                        <Flame className="size-3.5" />
                        {detail.streak_days} days
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {Array.from({ length: Math.min(sliderDays, 21) }).map((_, i) => (
                        <span key={i} className="size-2.5 rounded-full bg-[#F5B922]" />
                      ))}
                      {sliderDays > 21 && (
                        <span className="self-center text-xs text-muted-foreground">
                          +{sliderDays - 21} more
                        </span>
                      )}
                    </div>
                    <div>
                      <p className="text-3xl font-semibold tracking-tight tabular-nums text-white">
                        {rar.label}
                      </p>
                      <p className="mt-1 text-sm text-muted-foreground">{rar.story}</p>
                    </div>
                    <div className="space-y-2 pt-1">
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

                  <section className="space-y-3">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Last 7 days
                      </h3>
                      <Tabs
                        value={chartMetric}
                        onValueChange={(v) => setChartMetric(v as "calories" | "protein_g")}
                      >
                        <TabsList className="h-8 rounded-full border border-white/[0.07] bg-[#1A1A1F] p-0.5">
                          <TabsTrigger
                            value="calories"
                            className="rounded-full px-3 text-xs data-[state=active]:bg-[#F5B922] data-[state=active]:text-zinc-950 dark:data-active:border-transparent dark:data-active:bg-[#F5B922] dark:data-active:text-zinc-950"
                          >
                            Calories
                          </TabsTrigger>
                          <TabsTrigger
                            value="protein_g"
                            className="rounded-full px-3 text-xs data-[state=active]:bg-[#7C5CFF] data-[state=active]:text-white dark:data-active:border-transparent dark:data-active:bg-[#7C5CFF] dark:data-active:text-white"
                          >
                            Protein
                          </TabsTrigger>
                        </TabsList>
                      </Tabs>
                    </div>
                    <div className="rounded-2xl border border-white/[0.07] bg-[#16161B] p-4">
                      <ChartContainer config={CHART_CONFIG} className="h-44 w-full">
                        <BarChart
                          data={detail.history_7d}
                          margin={{ top: 10, right: 6, left: 6, bottom: 0 }}
                        >
                          <XAxis
                            dataKey="label"
                            tickLine={false}
                            axisLine={false}
                            fontSize={12}
                            stroke="#8B8B96"
                          />
                          <ReferenceLine
                            y={
                              chartMetric === "calories"
                                ? detail.targets.calories
                                : detail.targets.protein_g
                            }
                            stroke="rgba(255,255,255,0.2)"
                            strokeDasharray="4 4"
                          />
                          <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                          <Bar dataKey={chartMetric} radius={[8, 8, 4, 4]}>
                            {detail.history_7d.map((_, i) => {
                              const fromEnd = detail.history_7d.length - 1 - i;
                              const color = fromEnd < 4 ? BAR_SPECTRUM[3 - fromEnd] : "#24242C";
                              return <Cell key={i} fill={color} />;
                            })}
                          </Bar>
                        </BarChart>
                      </ChartContainer>
                    </div>
                  </section>

                  <section className="space-y-4">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                        Health check & food-first plan
                      </h3>
                      <Button
                        variant="ghost"
                        size="xs"
                        disabled={busy === "prism"}
                        className="text-muted-foreground hover:text-white"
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
                      <div className="space-y-3 rounded-2xl border border-white/[0.07] bg-[#16161B] p-4">
                        <RiskGauge
                          score={detail.last_prism.immediate_concern}
                          compact
                          sublabel={`Primary: ${RISK_LABELS[detail.last_prism.risk_category] || detail.last_prism.risk_category}`}
                        />
                        <Collapsible>
                          <CollapsibleTrigger className="group mx-auto flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-white">
                            <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
                            See probability breakdown
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="mt-3 space-y-1.5 text-xs">
                              {Object.entries(detail.last_prism.risk_probabilities || {})
                                .sort((a, b) => b[1] - a[1])
                                .map(([k, v]) => (
                                  <div
                                    key={k}
                                    className="grid grid-cols-[135px_1fr_36px] items-center gap-2"
                                  >
                                    <span className="text-muted-foreground">
                                      {RISK_LABELS[k] || k}
                                    </span>
                                    <Progress
                                      value={Math.max(2, r0(v * 100))}
                                      className={`h-1.5 bg-white/[0.07] ${
                                        k === "balanced"
                                          ? "[&_[data-slot=progress-indicator]]:bg-[#22C57E]"
                                          : k === detail.last_prism?.risk_category
                                            ? "[&_[data-slot=progress-indicator]]:bg-[#F0442B]"
                                            : "[&_[data-slot=progress-indicator]]:bg-[#8B8B96]/50"
                                      }`}
                                    />
                                    <span className="text-right tabular-nums text-white">
                                      {r0(v * 100)}%
                                    </span>
                                  </div>
                                ))}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      </div>
                    )}

                    {detail.last_supplements.length === 0 ? (
                      <p className="text-sm text-muted-foreground">
                        Generate Indian food-first and supplement suggestions from the last 7 days.
                      </p>
                    ) : (
                      <div className="divide-y divide-white/[0.06] rounded-2xl border border-white/[0.07] bg-[#16161B] px-4">
                        {detail.last_supplements.map((s) => (
                          <div key={s.name} className="space-y-1 py-3.5 text-sm">
                            <div className="font-medium text-white">{s.name}</div>
                            <p className="text-muted-foreground">{s.why_needed}</p>
                            <p className="text-xs text-[#22C57E]">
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
                      className="rounded-full border-white/[0.12] bg-white/[0.04] hover:bg-white/[0.08]"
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
                        <Sparkles className="size-3.5 text-[#7C5CFF]" />
                      )}
                      Update 7-day plan
                    </Button>
                    <p className="text-[11px] leading-relaxed text-muted-foreground">
                      {detail.medical_disclaimer}
                    </p>
                  </section>
                </TabsContent>

                {/* TAB 3: Engage */}
                <TabsContent value="engage" className="space-y-6">
                  <section className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Send a voice note
                    </h3>
                    <div className="flex flex-wrap gap-1.5">
                      {[
                        `Proud of your streak, ${firstName(detail.name)}!`,
                        "Please drink a glass of water right now.",
                        "Take a gentle 15-min walk after dinner.",
                      ].map((preset) => (
                        <Button
                          key={preset}
                          type="button"
                          variant="outline"
                          size="xs"
                          className="rounded-full border-white/[0.1] bg-[#16161B] text-muted-foreground hover:text-white"
                          onClick={() => setNudgeText(preset)}
                        >
                          {preset}
                        </Button>
                      ))}
                    </div>
                    <Textarea
                      rows={3}
                      value={nudgeText}
                      onChange={(e) => setNudgeText(e.target.value)}
                      placeholder={`Write in English — translated to ${langLabel(detail.lang_code)}.`}
                      className="border-white/[0.1] bg-[#16161B] text-white"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex cursor-pointer items-center gap-2 text-xs text-muted-foreground">
                        <Switch checked={nudgeVoice} onCheckedChange={setNudgeVoice} />
                        Speak in {langLabel(detail.lang_code)}
                      </label>
                      <Button
                        size="sm"
                        disabled={busy === "nudge"}
                        className="rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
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

                    {detail.nudges.slice(0, 4).map((n) => (
                      <div
                        key={n.id}
                        className="space-y-1.5 rounded-xl border border-white/[0.07] bg-[#16161B] p-3.5 text-sm"
                      >
                        <p className="text-xs text-muted-foreground">{n.original_text}</p>
                        <p className="text-[#EAEAF0]">{n.translated_text}</p>
                        <Button
                          variant="ghost"
                          size="xs"
                          className="text-muted-foreground hover:text-white"
                          onClick={() => speak(n.translated_text, n.target_lang, n.audio_b64)}
                        >
                          <Play className="size-3 fill-current" />
                          Play
                        </Button>
                      </div>
                    ))}
                  </section>

                  <section className="space-y-3">
                    <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                      Goals
                    </h3>
                    {detail.challenges.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No goals assigned yet.</p>
                    ) : (
                      <div className="space-y-3 rounded-xl border border-white/[0.07] bg-[#16161B] p-4">
                        {detail.challenges.map((c) => (
                          <div key={c.id} className="space-y-1.5">
                            <div className="flex justify-between text-sm">
                              <span className="font-medium text-white">{c.title}</span>
                              <span className="text-xs tabular-nums text-muted-foreground">
                                {c.current_count}/{c.target_count}
                                {c.status === "completed" ? " · Done" : ""}
                              </span>
                            </div>
                            <Progress
                              value={Math.min(
                                100,
                                (c.current_count / Math.max(c.target_count, 1)) * 100
                              )}
                              className={`h-1.5 bg-white/[0.07] ${
                                c.status === "completed"
                                  ? "[&_[data-slot=progress-indicator]]:bg-[#22C57E]"
                                  : "[&_[data-slot=progress-indicator]]:bg-[#7C5CFF]"
                              }`}
                            />
                          </div>
                        ))}
                      </div>
                    )}

                    <Collapsible>
                      <CollapsibleTrigger className="group inline-flex items-center gap-1 pt-1 text-xs font-medium text-muted-foreground hover:text-white">
                        <Plus className="size-3.5" />
                        Assign a new goal
                      </CollapsibleTrigger>
                      <CollapsibleContent>
                        <div className="mt-3 space-y-3 rounded-xl border border-white/[0.07] bg-[#16161B] p-3.5">
                          <div className="space-y-1.5">
                            <Label htmlFor="gc-title">Goal</Label>
                            <Input
                              id="gc-title"
                              value={chalTitle}
                              onChange={(e) => setChalTitle(e.target.value)}
                              placeholder="15-minute walk after dinner"
                              className="border-white/[0.1] bg-[#111114]"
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
                                className="border-white/[0.1] bg-[#111114]"
                              />
                            </div>
                            <Button
                              size="sm"
                              disabled={busy === "chal"}
                              className="rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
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
                </TabsContent>
              </Tabs>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}
