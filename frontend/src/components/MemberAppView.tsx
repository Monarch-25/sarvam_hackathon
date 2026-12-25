import { useRef, useState } from "react";
import { Bar, BarChart, Cell, ReferenceLine, XAxis } from "recharts";
import {
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  ChevronRight,
  Droplets,
  Flame,
  Heart,
  Keyboard,
  Loader2,
  Mic,
  Play,
  Plus,
  RefreshCw,
  Square,
  Trash2,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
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
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { api } from "@/lib/api";
import { playBase64Wav, startRecording, stopRecording } from "@/lib/audio";
import { firstName, fmt, helloWord, langLabel, r0, rarity } from "@/lib/nutrition";
import type { MemberDetail, MemberSummary } from "@/lib/types";

interface MemberAppViewProps {
  members: MemberSummary[];
  detail: MemberDetail;
  onSelectMember: (id: number) => Promise<void>;
  onDetailChange: (detail: MemberDetail) => void;
  onRefreshBootstrap: () => Promise<void>;
}

const DEMO_CHIPS = [
  { label: "2 paneer paratha & chai", text: "Maine subah 2 paneer paratha, dahi aur chai khaya" },
  { label: "3 gulab jamun & lassi", text: "3 gulab jamun and sweet lassi" },
  {
    label: "180g chicken, rice & broccoli",
    text: "180g grilled chicken breast, 150g rice and 100g broccoli",
  },
];

const REFINE_CHIPS = [
  "Cooked with 1 tsp light oil, no extra ghee",
  "Added 1 tbsp ghee / butter",
  "Unsweetened / no added sugar",
];

const MEAL_SLOTS = [
  { key: "breakfast", label: "Breakfast" },
  { key: "lunch", label: "Lunch" },
  { key: "snack", label: "Snack" },
  { key: "dinner", label: "Dinner" },
] as const;

const CHART_CONFIG = {
  calories: { label: "Calories", color: "#F5B922" },
  protein_g: { label: "Protein (g)", color: "#7C5CFF" },
} satisfies ChartConfig;

const BAR_SPECTRUM = ["#F0442B", "#F5B922", "#22C57E", "#7C5CFF"];

export function MemberAppView({
  members,
  detail,
  onSelectMember,
  onDetailChange,
  onRefreshBootstrap,
}: MemberAppViewProps) {
  const [tab, setTab] = useState<"today" | "progress">("today");
  const [showTypeBox, setShowTypeBox] = useState(false);
  const [slotHint, setSlotHint] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const [sliderDays, setSliderDays] = useState(detail.streak_days || 7);
  const [chartMetric, setChartMetric] = useState<"calories" | "protein_g">("calories");
  const [recentWin, setRecentWin] = useState<{
    mealName: string;
    streak: number;
    xp: number;
    alert: boolean;
  } | null>(null);

  const fileRef = useRef<HTMLInputElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const fn = firstName(detail.name);
  const t = detail.today_totals;
  const g = detail.targets;
  const cal = r0(t.calories);
  const calT = r0(g.calories) || 1;
  const p = r0(t.protein_g);
  const pT = r0(g.protein_g) || 1;
  const s = r0(t.sugar_g);
  const sT = r0(g.sugar_g) || 1;
  const sOver = s > sT;
  const pGap = Math.max(0, pT - p);
  const latestNudge = detail.nudges[0];
  const activeGoals = detail.challenges.filter((c) => c.status === "active");
  const lastAssistant = [...detail.chat_messages].reverse().find((m) => m.role === "assistant");
  const rar = rarity(sliderDays);

  const openTypeForSlot = (slotLabel?: string) => {
    setShowTypeBox(true);
    setSlotHint(slotLabel ? `For ${slotLabel.toLowerCase()} — what did you have?` : null);
    setTimeout(() => inputRef.current?.focus(), 60);
  };

  const sendText = async (text: string, source = "text", lang = "auto") => {
    const clean = text.trim();
    if (!clean || thinking) return;
    setInput("");
    setRecentWin(null);
    setThinking(true);
    try {
      const payloadText = slotHint && source === "text" ? `${slotHint.replace(" — what did you have?", "")}: ${clean}` : clean;
      setSlotHint(null);
      const res = await api.agentChat(detail.id, payloadText, lang, source);
      onDetailChange(res.member);
      if (res.logged_result) {
        setShowTypeBox(false);
        setRecentWin({
          mealName: res.logged_result.meal.meal_name,
          streak: res.logged_result.gamification.streak_days,
          xp: res.logged_result.gamification.xp_gained,
          alert: Boolean(res.logged_result.prism?.alert_created),
        });
      }
      await onRefreshBootstrap();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reach agent");
    } finally {
      setThinking(false);
    }
  };

  const handlePhoto = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setThinking(true);
    setRecentWin(null);
    try {
      const res = await api.agentPhoto(detail.id, file, input);
      setInput("");
      onDetailChange(res.member);
      toast.success("Plate analyzed — review below.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Photo analysis failed");
    } finally {
      setThinking(false);
      e.target.value = "";
    }
  };

  const handleMic = async () => {
    if (!recording) {
      try {
        await startRecording();
        setRecording(true);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Microphone unavailable");
      }
      return;
    }
    setRecording(false);
    setThinking(true);
    try {
      const wav = await stopRecording();
      if (!wav) {
        setThinking(false);
        return;
      }
      const stt = await api.transcribe(wav);
      if (!stt.transcript) {
        setThinking(false);
        toast.error("Didn't catch that — try speaking a little closer.");
        return;
      }
      toast.success(`Heard: "${stt.transcript}"`);
      const res = await api.agentChat(detail.id, stt.transcript, stt.language_code || "auto", "voice");
      onDetailChange(res.member);
      if (res.logged_result) {
        setRecentWin({
          mealName: res.logged_result.meal.meal_name,
          streak: res.logged_result.gamification.streak_days,
          xp: res.logged_result.gamification.xp_gained,
          alert: Boolean(res.logged_result.prism?.alert_created),
        });
      }
      await onRefreshBootstrap();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Voice logging failed");
    } finally {
      setThinking(false);
    }
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      const res = await api.confirmMeal(detail.id);
      onDetailChange(res.member);
      setShowTypeBox(false);
      setRecentWin({
        mealName: res.meal.meal_name,
        streak: res.gamification.streak_days,
        xp: res.gamification.xp_gained,
        alert: Boolean(res.prism?.alert_created),
      });
      await onRefreshBootstrap();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not log meal");
    } finally {
      setConfirming(false);
    }
  };

  const handleDiscard = async () => {
    setDiscarding(true);
    try {
      await api.discardDraft(detail.id);
      const fresh = await api.getMember(detail.id);
      onDetailChange(fresh);
      toast.message("Draft discarded.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not discard draft");
    } finally {
      setDiscarding(false);
    }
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

  return (
    <main className="mx-auto max-w-xl space-y-5 px-4 py-8 pb-20 sm:px-5">
      {/* Top Row: Member switcher + water */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Viewing as</span>
          <Select
            value={String(detail.id)}
            onValueChange={async (v) => {
              setRecentWin(null);
              setShowTypeBox(false);
              await onSelectMember(Number(v));
              const next = members.find((x) => x.id === Number(v));
              if (next) setSliderDays(next.streak_days || 7);
            }}
          >
            <SelectTrigger className="h-8 w-auto min-w-[165px] rounded-full border-white/[0.1] bg-[#16161B] text-xs font-medium text-white">
              <SelectValue />
            </SelectTrigger>
            <SelectContent className="border-white/[0.1] bg-[#16161B]">
              {members.map((m) => (
                <SelectItem key={m.id} value={String(m.id)}>
                  {m.name} ({langLabel(m.lang_code)})
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Button
          variant="outline"
          size="sm"
          className="rounded-full border-white/[0.1] bg-[#16161B] text-[#38BDF8] hover:bg-white/[0.08] hover:text-[#38BDF8]"
          onClick={async () => {
            await api.addWater(detail.id, 250);
            toast.success("Added 250 ml water.");
            const fresh = await api.getMember(detail.id);
            onDetailChange(fresh);
            await onRefreshBootstrap();
          }}
        >
          <Droplets className="size-3.5" />
          +250 ml
        </Button>
      </div>

      {/* Greeting + streak */}
      <div className="flex items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight text-white">
            {helloWord(detail.lang_code)}, {fn}.
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            {detail.lang_code === "en-IN"
              ? "Speak in English, Hinglish, or any Indian language."
              : `Speak in ${langLabel(detail.lang_code)}, Hinglish, or English.`}
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[#F5B922]/25 bg-[#F5B922]/10 px-3 py-1 text-xs font-medium tabular-nums text-[#F5B922]">
          <Flame className="size-3.5" />
          {detail.streak_days}d streak
        </span>
      </div>

      {/* Clean Today / Progress Tabs */}
      <Tabs
        value={tab}
        onValueChange={(v) => setTab(v as "today" | "progress")}
        className="gap-5"
      >
        <TabsList className="grid w-full grid-cols-2 rounded-full border border-white/[0.07] bg-[#16161B] p-1">
          <TabsTrigger
            value="today"
            className="rounded-full text-xs font-medium dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white"
          >
            Today
          </TabsTrigger>
          <TabsTrigger
            value="progress"
            className="rounded-full text-xs font-medium dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white"
          >
            My Progress
          </TabsTrigger>
        </TabsList>

        {/* ── TAB 1: TODAY ─────────────────────────────────────────── */}
        <TabsContent value="today" className="space-y-5">
          {/* Latest Guardian / Coach Voice Note */}
          {latestNudge && (
            <Card className="datara-hero-glow rounded-2xl border-[#F5B922]/25 bg-[#16161B] py-4">
              <CardContent className="flex items-center gap-3.5 px-4">
                <Button
                  size="icon"
                  className="size-10 shrink-0 rounded-full bg-white text-zinc-950 hover:bg-zinc-200"
                  aria-label="Play voice note"
                  onClick={() =>
                    speak(
                      latestNudge.translated_text,
                      latestNudge.target_lang,
                      latestNudge.audio_b64
                    )
                  }
                >
                  <Play className="size-4 fill-current" />
                </Button>
                <div className="min-w-0 space-y-0.5">
                  <p className="text-[11px] font-medium text-[#F5B922]">
                    Message from {firstName(latestNudge.sender_name)}
                  </p>
                  <p className="text-sm leading-snug text-white">{latestNudge.translated_text}</p>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Hero Action Card: Speak / Snap Photo / Type */}
          <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-5">
            <CardContent className="space-y-4 px-5">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-medium text-white">Log a meal</h2>
                  <p className="text-xs text-muted-foreground">
                    Takes 5 seconds — no gram weighing required.
                  </p>
                </div>
                {recording && (
                  <Badge className="animate-pulse rounded-full bg-[#F0442B]/20 text-[#F0442B]">
                    Listening…
                  </Badge>
                )}
              </div>

              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={handlePhoto}
              />

              <div className="grid grid-cols-3 gap-2.5">
                <Button
                  onClick={handleMic}
                  disabled={thinking}
                  className={`h-14 flex-col gap-1 rounded-xl bg-[#F0442B] text-white hover:bg-[#DC3A22] ${
                    recording ? "animate-pulse ring-4 ring-[#F0442B]/30" : ""
                  }`}
                >
                  {recording ? (
                    <>
                      <Square className="size-4 fill-current" />
                      <span className="text-xs">Stop</span>
                    </>
                  ) : (
                    <>
                      <Mic className="size-5" />
                      <span className="text-xs">Speak</span>
                    </>
                  )}
                </Button>

                <Button
                  variant="outline"
                  disabled={thinking || recording}
                  onClick={() => fileRef.current?.click()}
                  className="h-14 flex-col gap-1 rounded-xl border-white/[0.1] bg-[#18181D] text-white hover:bg-white/[0.08]"
                >
                  <Camera className="size-5 text-[#7C5CFF]" />
                  <span className="text-xs">Photo</span>
                </Button>

                <Button
                  variant="outline"
                  disabled={thinking || recording}
                  onClick={() => openTypeForSlot()}
                  className="h-14 flex-col gap-1 rounded-xl border-white/[0.1] bg-[#18181D] text-white hover:bg-white/[0.08]"
                >
                  <Keyboard className="size-5 text-[#F5B922]" />
                  <span className="text-xs">Type</span>
                </Button>
              </div>

              {showTypeBox && (
                <div className="space-y-2.5 border-t border-white/[0.07] pt-3">
                  <div className="flex items-center gap-1.5 rounded-full border border-white/[0.1] bg-[#18181D] p-1 pl-4">
                    <Input
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          sendText(input);
                        }
                      }}
                      placeholder={slotHint || "e.g., 2 paneer paratha and chai"}
                      className="border-0 bg-transparent px-0 text-white shadow-none focus-visible:ring-0"
                    />
                    <Button
                      size="icon-sm"
                      disabled={thinking || !input.trim()}
                      onClick={() => sendText(input)}
                      className="shrink-0 rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
                      aria-label="Send meal"
                    >
                      <ArrowUp className="size-4" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {DEMO_CHIPS.map((c) => (
                      <Button
                        key={c.label}
                        variant="outline"
                        size="xs"
                        className="rounded-full border-white/[0.09] bg-[#18181D] text-muted-foreground hover:text-white"
                        onClick={() => sendText(c.text)}
                      >
                        {c.label}
                      </Button>
                    ))}
                  </div>
                </div>
              )}

              {thinking && (
                <div className="flex items-center gap-2 rounded-xl border border-white/[0.07] bg-[#18181D] px-3.5 py-2.5 text-xs text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin text-[#F0442B]" />
                  Estimating your meal with Sarvam AI…
                </div>
              )}
            </CardContent>
          </Card>

          {/* Focused Plate Review Card (when a draft exists) */}
          {detail.pending_draft && (
            <Card className="rounded-2xl border-[#F0442B]/40 bg-[#141419] py-5">
              <CardContent className="space-y-4 px-5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#F0442B]">
                      Review your plate
                    </p>
                    <h3 className="text-lg font-semibold text-white">
                      {detail.pending_draft.meal_name}
                    </h3>
                  </div>
                  <Badge variant="outline" className="border-white/[0.14] text-muted-foreground">
                    {detail.pending_draft.precision_mode === "exact" ? "Exact" : "Estimate"} ~
                    {detail.pending_draft.confidence_pct}%
                  </Badge>
                </div>

                {lastAssistant && (
                  <div className="flex items-start justify-between gap-3 rounded-xl bg-[#1A1A20] px-3.5 py-2.5 text-xs leading-relaxed text-[#D8D8E2]">
                    <p>{lastAssistant.content}</p>
                    <button
                      onClick={() => speak(lastAssistant.content, detail.lang_code)}
                      className="shrink-0 text-muted-foreground hover:text-white"
                      aria-label="Listen to reply"
                    >
                      <Volume2 className="size-4" />
                    </button>
                  </div>
                )}

                <div className="divide-y divide-white/[0.06] text-sm">
                  {detail.pending_draft.items.map((it, i) => (
                    <div key={i} className="flex justify-between gap-3 py-1.5">
                      <span className="text-[#E4E4EC]">
                        {it.name}{" "}
                        <span className="text-xs text-muted-foreground">({it.quantity})</span>
                      </span>
                      <span className="shrink-0 tabular-nums text-muted-foreground">
                        {r0(it.calories)} kcal
                      </span>
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-4 gap-2 text-center">
                  {[
                    { k: "kcal", v: fmt(detail.pending_draft.totals.calories), c: "text-[#F5B922]" },
                    { k: "Protein", v: `${r0(detail.pending_draft.totals.protein_g)}g`, c: "text-[#7C5CFF]" },
                    { k: "Carbs", v: `${r0(detail.pending_draft.totals.carbs_g)}g`, c: "text-white" },
                    { k: "Sugar", v: `${r0(detail.pending_draft.totals.sugar_g)}g`, c: "text-[#22C57E]" },
                  ].map((x) => (
                    <div key={x.k} className="rounded-xl bg-[#1C1C22] py-2">
                      <div className={`text-sm font-semibold tabular-nums ${x.c}`}>{x.v}</div>
                      <div className="text-[10px] text-muted-foreground">{x.k}</div>
                    </div>
                  ))}
                </div>

                {/* 1-tap Exact Precision Refinements */}
                <div className="space-y-2 rounded-xl border border-[#F5B922]/25 bg-[#F5B922]/10 p-3">
                  <p className="text-xs text-[#F7CE5B]">
                    <span className="font-semibold">Optional sharper estimate:</span>{" "}
                    {detail.pending_draft.follow_up_question ||
                      "Tap a quick detail below or log as is."}
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {REFINE_CHIPS.map((chip) => (
                      <button
                        key={chip}
                        type="button"
                        disabled={thinking}
                        onClick={() => sendText(chip)}
                        className="rounded-full border border-[#F5B922]/30 bg-black/25 px-2.5 py-1 text-[11px] font-medium text-[#FCE597] transition-colors hover:bg-black/45"
                      >
                        {chip}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex gap-2">
                  <Button
                    className="flex-1 rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
                    disabled={confirming || discarding}
                    onClick={handleConfirm}
                  >
                    {confirming ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Check className="size-4" />
                    )}
                    Log meal
                  </Button>
                  <Button
                    variant="outline"
                    disabled={confirming || discarding}
                    onClick={handleDiscard}
                    className="rounded-full border-white/[0.12] bg-white/[0.03] text-muted-foreground hover:bg-white/[0.08] hover:text-white"
                    aria-label="Discard draft"
                  >
                    {discarding ? (
                      <Loader2 className="size-4 animate-spin" />
                    ) : (
                      <Trash2 className="size-4" />
                    )}
                    Discard
                  </Button>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Reward / Safety Confirmation */}
          {recentWin && (
            <Alert
              className={
                recentWin.alert
                  ? "rounded-2xl border-[#F0442B]/30 bg-[#F0442B]/12 text-[#F0442B]"
                  : "rounded-2xl border-[#22C57E]/25 bg-[#22C57E]/10 text-[#22C57E]"
              }
            >
              {recentWin.alert ? (
                <Heart className="size-4 text-[#F0442B]" />
              ) : (
                <CheckCircle2 className="size-4 text-[#22C57E]" />
              )}
              <AlertTitle className="text-white">
                {recentWin.alert
                  ? "Logged — we let your guardian know"
                  : `Logged! +${recentWin.xp} XP · ${recentWin.streak}-day streak`}
              </AlertTitle>
              <AlertDescription
                className={recentWin.alert ? "text-[#F7A497]" : "text-[#8CE0B9]"}
              >
                {recentWin.mealName}
                {recentWin.alert
                  ? " · Have a glass of water and take it easy."
                  : ` · ${rarity(recentWin.streak).label} consistency.`}
              </AlertDescription>
            </Alert>
          )}

          {/* 3 Metric Cards */}
          <div className="grid grid-cols-3 gap-2.5">
            <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-3.5">
              <CardContent className="space-y-2 px-3.5">
                <div className="text-xs text-muted-foreground">Calories</div>
                <div className="text-lg font-semibold tabular-nums leading-none text-white">
                  {fmt(cal)}
                  <span className="text-xs font-normal text-muted-foreground"> / {fmt(calT)}</span>
                </div>
                <Progress
                  value={Math.min(100, (cal / calT) * 100)}
                  className="h-1.5 bg-white/[0.07] [&_[data-slot=progress-indicator]]:bg-[#F5B922]"
                />
                <div className="text-[11px] text-muted-foreground">
                  {cal <= calT ? `${fmt(calT - cal)} left` : `${fmt(cal - calT)} over`}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-3.5">
              <CardContent className="space-y-2 px-3.5">
                <div className="text-xs text-muted-foreground">Protein</div>
                <div className="text-lg font-semibold tabular-nums leading-none text-white">
                  {p}g
                  <span className="text-xs font-normal text-muted-foreground"> / {pT}g</span>
                </div>
                <Progress
                  value={Math.min(100, (p / pT) * 100)}
                  className="h-1.5 bg-white/[0.07] [&_[data-slot=progress-indicator]]:bg-[#7C5CFF]"
                />
                <div className="text-[11px] text-muted-foreground">
                  {pGap > 0 ? `≈ ${Math.ceil(pGap / 6)} eggs left` : "Goal met"}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-3.5">
              <CardContent className="space-y-2 px-3.5">
                <div className="text-xs text-muted-foreground">Sugar</div>
                <div className="text-lg font-semibold tabular-nums leading-none text-white">
                  {s}g
                  <span className="text-xs font-normal text-muted-foreground"> / {sT}g</span>
                </div>
                <Progress
                  value={Math.min(100, (s / sT) * 100)}
                  className={`h-1.5 bg-white/[0.07] ${
                    sOver
                      ? "[&_[data-slot=progress-indicator]]:bg-[#F0442B]"
                      : "[&_[data-slot=progress-indicator]]:bg-[#22C57E]"
                  }`}
                />
                <div
                  className={`text-[11px] ${sOver ? "font-medium text-[#F0442B]" : "text-muted-foreground"}`}
                >
                  {r0(s / 4)} sugar cubes
                </div>
              </CardContent>
            </Card>
          </div>

          {/* Today's Meal Timeline (Breakfast / Lunch / Snack / Dinner) */}
          <section className="space-y-2.5">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Today&apos;s meals
            </h2>
            <Card className="overflow-hidden rounded-2xl border-white/[0.08] bg-[#121215] py-0">
              <div className="divide-y divide-white/[0.06]">
                {MEAL_SLOTS.map((slot) => {
                  const slotMeals = detail.today_meals.filter((m) => m.meal_type === slot.key);
                  return (
                    <div key={slot.key} className="px-4 py-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                          {slot.label}
                        </span>
                        {slotMeals.length === 0 && (
                          <Button
                            variant="ghost"
                            size="xs"
                            className="text-muted-foreground hover:text-white"
                            onClick={() => openTypeForSlot(slot.label)}
                          >
                            <Plus className="size-3" />
                            Log {slot.label.toLowerCase()}
                          </Button>
                        )}
                      </div>
                      {slotMeals.length > 0 && (
                        <div className="mt-2 space-y-2">
                          {slotMeals.map((m) => (
                            <div key={m.id} className="flex items-center justify-between gap-3">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-sm font-medium text-white">
                                    {m.meal_name}
                                  </span>
                                  <Badge
                                    variant="outline"
                                    className="border-white/[0.12] text-[10px] text-muted-foreground"
                                  >
                                    {m.precision_mode === "exact" ? "Exact" : "Estimate"}
                                  </Badge>
                                </div>
                                <p className="text-xs tabular-nums text-muted-foreground">
                                  {fmt(m.totals.calories)} kcal · {r0(m.totals.protein_g)}g P ·{" "}
                                  {r0(m.totals.sugar_g)}g sugar
                                </p>
                              </div>
                              {m.cheers.length > 0 && (
                                <div className="flex shrink-0 gap-1">
                                  {m.cheers.map((ch, idx) => (
                                    <span
                                      key={idx}
                                      className="rounded-full bg-white/[0.06] px-2 py-0.5 text-xs"
                                      title={ch.by}
                                    >
                                      {ch.emoji}
                                    </span>
                                  ))}
                                </div>
                              )}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </Card>
          </section>

          {/* Active Goals */}
          {activeGoals.length > 0 && (
            <section className="space-y-2.5">
              <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Your goals
              </h2>
              {activeGoals.map((c) => (
                <Card key={c.id} className="rounded-2xl border-white/[0.08] bg-[#121215] py-3.5">
                  <CardContent className="space-y-2.5 px-4">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium text-white">{c.title}</span>
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {c.current_count}/{c.target_count}
                      </span>
                    </div>
                    <Progress
                      value={Math.min(100, (c.current_count / Math.max(c.target_count, 1)) * 100)}
                      className="h-1.5 bg-white/[0.07] [&_[data-slot=progress-indicator]]:bg-[#7C5CFF]"
                    />
                    <Button
                      variant="outline"
                      size="xs"
                      className="rounded-full border-white/[0.1] bg-white/[0.04] hover:bg-white/[0.09]"
                      onClick={async () => {
                        const res = await api.progressChallenge(c.id);
                        toast.success(res.status === "completed" ? "Goal complete!" : "Logged +1.");
                        const fresh = await api.getMember(detail.id);
                        onDetailChange(fresh);
                        await onRefreshBootstrap();
                      }}
                    >
                      +1 Done
                    </Button>
                  </CardContent>
                </Card>
              ))}
            </section>
          )}

          {/* Optional Collapsible Conversation History */}
          {detail.chat_messages.length > 0 && (
            <Collapsible>
              <CollapsibleTrigger className="group inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground hover:text-white">
                <ChevronRight className="size-3.5 transition-transform group-data-[state=open]:rotate-90" />
                Recent conversation ({detail.chat_messages.length})
              </CollapsibleTrigger>
              <CollapsibleContent>
                <div className="mt-3 flex flex-col gap-2.5 rounded-2xl border border-white/[0.07] bg-[#121215] p-4">
                  {detail.chat_messages.slice(-8).map((c, idx) => (
                    <div
                      key={c.id ?? idx}
                      className={`max-w-[88%] rounded-2xl px-3.5 py-2 text-xs leading-relaxed ${
                        c.role === "user"
                          ? "self-end bg-[#F0442B] text-white"
                          : "self-start border border-white/[0.08] bg-[#1A1A20] text-[#E4E4EC]"
                      }`}
                    >
                      {c.content}
                    </div>
                  ))}
                </div>
              </CollapsibleContent>
            </Collapsible>
          )}
        </TabsContent>

        {/* ── TAB 2: MY PROGRESS ───────────────────────────────────── */}
        <TabsContent value="progress" className="space-y-5">
          <Card className="datara-hero-glow rounded-2xl border-white/[0.08] bg-[#121215] py-5">
            <CardContent className="space-y-3 px-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  In plain words
                </h2>
                <Button
                  variant="ghost"
                  size="xs"
                  className="text-muted-foreground hover:text-white"
                  onClick={async () => {
                    await api.refreshAnalogy(detail.id);
                    const fresh = await api.getMember(detail.id);
                    onDetailChange(fresh);
                    toast.success("Fresh analogy ready.");
                  }}
                >
                  <RefreshCw className="size-3" />
                  Refresh
                </Button>
              </div>
              <p className="text-base font-medium leading-snug text-white">
                {detail.last_analogy_quote || rarity(detail.streak_days).story}
              </p>
              <Button
                variant="outline"
                size="sm"
                className="rounded-full border-white/[0.12] bg-white/[0.04]"
                onClick={() =>
                  speak(
                    detail.last_analogy_quote || rarity(detail.streak_days).story,
                    detail.lang_code
                  )
                }
              >
                <Volume2 className="size-3.5" />
                Listen in {langLabel(detail.lang_code)}
              </Button>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-5">
            <CardContent className="space-y-3 px-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Consistency odds
                </h2>
                <span className="inline-flex items-center gap-1 text-xs font-medium text-[#F5B922]">
                  <Flame className="size-3.5" />
                  {detail.streak_days} days
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {Array.from({ length: Math.min(sliderDays, 21) }).map((_, i) => (
                  <span key={i} className="size-2.5 rounded-full bg-[#F5B922]" />
                ))}
              </div>
              <p className="text-3xl font-semibold tracking-tight tabular-nums text-white">
                {rar.label}
              </p>
              <p className="text-sm text-muted-foreground">{rar.story}</p>
              <Slider
                min={1}
                max={60}
                step={1}
                value={[sliderDays]}
                onValueChange={([v]) => setSliderDays(v)}
              />
              <div className="flex justify-between text-xs tabular-nums text-muted-foreground">
                <span>1 day</span>
                <span>What if {sliderDays} days?</span>
                <span>60 days</span>
              </div>
            </CardContent>
          </Card>

          <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-5">
            <CardContent className="space-y-3 px-5">
              <div className="flex items-center justify-between">
                <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Last 7 days
                </h2>
                <Tabs
                  value={chartMetric}
                  onValueChange={(v) => setChartMetric(v as "calories" | "protein_g")}
                >
                  <TabsList className="h-8 rounded-full border border-white/[0.07] bg-[#1A1A1F] p-0.5">
                    <TabsTrigger
                      value="calories"
                      className="rounded-full px-3 text-xs dark:data-active:border-transparent dark:data-active:bg-[#F5B922] dark:data-active:text-zinc-950"
                    >
                      Calories
                    </TabsTrigger>
                    <TabsTrigger
                      value="protein_g"
                      className="rounded-full px-3 text-xs dark:data-active:border-transparent dark:data-active:bg-[#7C5CFF] dark:data-active:text-white"
                    >
                      Protein
                    </TabsTrigger>
                  </TabsList>
                </Tabs>
              </div>
              <ChartContainer config={CHART_CONFIG} className="h-44 w-full">
                <BarChart
                  data={detail.history_7d}
                  margin={{ top: 10, right: 6, left: 6, bottom: 0 }}
                >
                  <XAxis dataKey="label" tickLine={false} axisLine={false} fontSize={12} stroke="#8B8B96" />
                  <ReferenceLine
                    y={chartMetric === "calories" ? detail.targets.calories : detail.targets.protein_g}
                    stroke="rgba(255,255,255,0.2)"
                    strokeDasharray="4 4"
                  />
                  <ChartTooltip content={<ChartTooltipContent hideLabel />} />
                  <Bar dataKey={chartMetric} radius={[8, 8, 4, 4]}>
                    {detail.history_7d.map((_, i) => {
                      const fromEnd = detail.history_7d.length - 1 - i;
                      return <Cell key={i} fill={fromEnd < 4 ? BAR_SPECTRUM[3 - fromEnd] : "#24242C"} />;
                    })}
                  </Bar>
                </BarChart>
              </ChartContainer>
            </CardContent>
          </Card>

          {detail.last_supplements.length > 0 && (
            <Card className="rounded-2xl border-white/[0.08] bg-[#121215] py-4">
              <CardContent className="space-y-3 px-5">
                <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                  Food-first tips
                </h2>
                <div className="divide-y divide-white/[0.06]">
                  {detail.last_supplements.map((s) => (
                    <div key={s.name} className="space-y-0.5 py-2.5 first:pt-0 text-sm">
                      <div className="font-medium text-white">{s.name}</div>
                      <p className="text-xs text-[#22C57E]">{s.food_first_indian_option}</p>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>
    </main>
  );
}
