import { useRef, useState } from "react";
import {
  ArrowUp,
  Camera,
  Check,
  CheckCircle2,
  Droplets,
  Heart,
  Loader2,
  Mic,
  Play,
  Square,
  Volume2,
} from "lucide-react";
import { toast } from "sonner";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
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

export function MemberAppView({
  members,
  detail,
  onSelectMember,
  onDetailChange,
  onRefreshBootstrap,
}: MemberAppViewProps) {
  const [input, setInput] = useState("");
  const [thinking, setThinking] = useState(false);
  const [recording, setRecording] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [recentWin, setRecentWin] = useState<{
    mealName: string;
    streak: number;
    alert: boolean;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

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

  const scrollBottom = () =>
    setTimeout(() => window.scrollTo({ top: document.body.scrollHeight, behavior: "smooth" }), 80);

  const sendText = async (text: string, source = "text", lang = "auto") => {
    const clean = text.trim();
    if (!clean || thinking) return;
    setInput("");
    setRecentWin(null);
    setThinking(true);
    onDetailChange({
      ...detail,
      chat_messages: [
        ...detail.chat_messages,
        { role: "user", content: clean, lang_code: detail.lang_code },
      ],
    });
    scrollBottom();
    try {
      const res = await api.agentChat(detail.id, clean, lang, source);
      onDetailChange(res.member);
      if (res.logged_result) {
        setRecentWin({
          mealName: res.logged_result.meal.meal_name,
          streak: res.logged_result.gamification.streak_days,
          alert: Boolean(res.logged_result.prism?.alert_created),
        });
      }
      await onRefreshBootstrap();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not reach agent");
      const fresh = await api.getMember(detail.id);
      onDetailChange(fresh);
    } finally {
      setThinking(false);
      scrollBottom();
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
      toast.success("Photo read — check the estimate below.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Photo analysis failed");
    } finally {
      setThinking(false);
      e.target.value = "";
      scrollBottom();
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
    try {
      const wav = await stopRecording();
      if (!wav) return;
      const stt = await api.transcribe(wav);
      if (!stt.transcript) {
        toast.error("Didn't catch that — try speaking a little closer.");
        return;
      }
      await sendText(stt.transcript, "voice", stt.language_code || "auto");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Transcription failed");
    }
  };

  const handleConfirm = async () => {
    setConfirming(true);
    try {
      const res = await api.confirmMeal(detail.id);
      onDetailChange(res.member);
      setRecentWin({
        mealName: res.meal.meal_name,
        streak: res.gamification.streak_days,
        alert: Boolean(res.prism?.alert_created),
      });
      await onRefreshBootstrap();
      scrollBottom();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not log meal");
    } finally {
      setConfirming(false);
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

  const micHint = recording
    ? "Listening… tap stop when you finish speaking."
    : detail.lang_code === "en-IN"
      ? "Speak in English, Hinglish, or any Indian language."
      : `Speak in ${langLabel(detail.lang_code)}, Hinglish, or English.`;

  return (
    <>
      <main className="mx-auto max-w-xl space-y-6 px-4 pt-8 pb-56 sm:px-5">
        {/* Top bar */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Viewing as</span>
            <Select
              value={String(detail.id)}
              onValueChange={async (v) => {
                setRecentWin(null);
                await onSelectMember(Number(v));
              }}
            >
              <SelectTrigger className="h-8 w-auto min-w-[160px] text-xs font-medium">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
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

        {/* Native greeting */}
        <div className="space-y-1">
          <h1 className="text-3xl font-semibold tracking-tight">
            {helloWord(detail.lang_code)}, {fn}.
          </h1>
          <p className="text-sm text-muted-foreground">
            Tell me what you ate — speak, type, or snap a photo.
          </p>
        </div>

        {/* 3 minimal metric cards */}
        <div className="grid grid-cols-3 gap-2.5">
          <Card className="py-3.5">
            <CardContent className="space-y-2 px-3.5">
              <div className="text-xs text-muted-foreground">Calories</div>
              <div className="text-lg font-semibold tabular-nums leading-none">
                {fmt(cal)}
                <span className="text-xs font-normal text-muted-foreground"> / {fmt(calT)}</span>
              </div>
              <Progress value={Math.min(100, (cal / calT) * 100)} />
              <div className="text-[11px] text-muted-foreground">
                {cal <= calT ? `${fmt(calT - cal)} left` : `${fmt(cal - calT)} over`}
              </div>
            </CardContent>
          </Card>

          <Card className="py-3.5">
            <CardContent className="space-y-2 px-3.5">
              <div className="text-xs text-muted-foreground">Protein</div>
              <div className="text-lg font-semibold tabular-nums leading-none">
                {p}g
                <span className="text-xs font-normal text-muted-foreground"> / {pT}g</span>
              </div>
              <Progress value={Math.min(100, (p / pT) * 100)} />
              <div className="text-[11px] text-muted-foreground">
                {pGap > 0 ? `≈ ${Math.ceil(pGap / 6)} eggs left` : "Goal met"}
              </div>
            </CardContent>
          </Card>

          <Card className="py-3.5">
            <CardContent className="space-y-2 px-3.5">
              <div className="text-xs text-muted-foreground">Sugar</div>
              <div className="text-lg font-semibold tabular-nums leading-none">
                {s}g
                <span className="text-xs font-normal text-muted-foreground"> / {sT}g</span>
              </div>
              <Progress
                value={Math.min(100, (s / sT) * 100)}
                className={sOver ? "[&_[data-slot=progress-indicator]]:bg-red-500" : ""}
              />
              <div className={`text-[11px] ${sOver ? "font-medium text-red-600" : "text-muted-foreground"}`}>
                {r0(s / 4)} sugar cubes
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Latest voice note from Guardian / Coach */}
        {latestNudge && (
          <Card className="bg-zinc-950 text-zinc-50 border-zinc-950 py-4">
            <CardContent className="flex items-center gap-3.5 px-4">
              <Button
                size="icon"
                className="size-10 shrink-0 rounded-full bg-zinc-50 text-zinc-950 hover:bg-zinc-200"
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
                <p className="text-[11px] font-medium text-zinc-400">
                  From {firstName(latestNudge.sender_name)}
                </p>
                <p className="text-sm leading-snug">{latestNudge.translated_text}</p>
              </div>
            </CardContent>
          </Card>
        )}

        {/* Flowing thread — no nested scrollbar */}
        <div className="flex flex-col gap-3">
          {detail.chat_messages.map((c, idx) => (
            <div
              key={c.id ?? idx}
              className={`max-w-[85%] rounded-2xl px-4 py-2.5 text-sm leading-relaxed ${
                c.role === "user"
                  ? "self-end rounded-br-sm bg-primary text-primary-foreground"
                  : "self-start rounded-bl-sm border bg-card"
              }`}
            >
              {c.meta?.photo_thumb_b64 && (
                <img
                  src={`data:image/jpeg;base64,${c.meta.photo_thumb_b64}`}
                  alt="Meal photo"
                  className="mb-2 w-36 rounded-lg"
                />
              )}
              <div>{c.content}</div>
              {c.role === "assistant" && (
                <button
                  onClick={() => speak(c.content, detail.lang_code)}
                  className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                >
                  <Volume2 className="size-3.5" />
                  Listen
                </button>
              )}
            </div>
          ))}

          {thinking && (
            <div className="inline-flex self-start items-center gap-2 rounded-2xl border bg-card px-4 py-2.5 text-xs text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" />
              Thinking…
            </div>
          )}

          {detail.pending_draft && (
            <Card className="border-foreground/30">
              <CardContent className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold">{detail.pending_draft.meal_name}</span>
                  <Badge variant="outline">
                    {detail.pending_draft.precision_mode === "exact" ? "Exact" : "Estimate"}
                  </Badge>
                </div>

                <div className="divide-y text-sm">
                  {detail.pending_draft.items.map((it, i) => (
                    <div key={i} className="flex justify-between gap-3 py-1.5">
                      <span>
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
                    { k: "kcal", v: fmt(detail.pending_draft.totals.calories) },
                    { k: "Protein", v: `${r0(detail.pending_draft.totals.protein_g)}g` },
                    { k: "Carbs", v: `${r0(detail.pending_draft.totals.carbs_g)}g` },
                    { k: "Sugar", v: `${r0(detail.pending_draft.totals.sugar_g)}g` },
                  ].map((x) => (
                    <div key={x.k} className="rounded-md bg-muted/60 py-2">
                      <div className="text-sm font-semibold tabular-nums">{x.v}</div>
                      <div className="text-[10px] text-muted-foreground">{x.k}</div>
                    </div>
                  ))}
                </div>

                {detail.pending_draft.follow_up_question && (
                  <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-900">
                    <span className="font-medium">Optional:</span>{" "}
                    {detail.pending_draft.follow_up_question} Reply below, or log as is.
                  </p>
                )}

                <Button className="w-full" disabled={confirming} onClick={handleConfirm}>
                  {confirming ? (
                    <Loader2 className="size-4 animate-spin" />
                  ) : (
                    <Check className="size-4" />
                  )}
                  Log meal
                </Button>
              </CardContent>
            </Card>
          )}

          {recentWin && (
            <Alert variant={recentWin.alert ? "destructive" : "default"}>
              {recentWin.alert ? (
                <Heart className="size-4" />
              ) : (
                <CheckCircle2 className="size-4 text-emerald-600" />
              )}
              <AlertTitle>
                {recentWin.alert
                  ? "Logged — we let your guardian know"
                  : `Logged. ${recentWin.streak}-day streak!`}
              </AlertTitle>
              <AlertDescription>
                {recentWin.mealName}
                {recentWin.alert
                  ? " · Have a glass of water and take it easy."
                  : ` · ${rarity(recentWin.streak).label} consistency.`}
              </AlertDescription>
            </Alert>
          )}
        </div>

        {/* Active Goals */}
        {activeGoals.length > 0 && (
          <section className="space-y-2.5 pt-2">
            <h2 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Your goals
            </h2>
            {activeGoals.map((c) => (
              <Card key={c.id} className="py-3.5">
                <CardContent className="space-y-2.5 px-4">
                  <div className="flex items-center justify-between text-sm">
                    <span className="font-medium">{c.title}</span>
                    <span className="text-xs tabular-nums text-muted-foreground">
                      {c.current_count}/{c.target_count}
                    </span>
                  </div>
                  <Progress
                    value={Math.min(100, (c.current_count / Math.max(c.target_count, 1)) * 100)}
                  />
                  <Button
                    variant="outline"
                    size="xs"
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
      </main>

      {/* Fixed bottom voice-first dock */}
      <div className="fixed inset-x-0 bottom-0 z-20 border-t bg-background/95 pb-4 pt-3 backdrop-blur">
        <div className="mx-auto max-w-xl space-y-2.5 px-4 sm:px-5">
          <div className="flex flex-wrap justify-center gap-1.5">
            {DEMO_CHIPS.map((c) => (
              <Button
                key={c.label}
                variant="outline"
                size="xs"
                className="rounded-full text-muted-foreground"
                onClick={() => sendText(c.text)}
              >
                {c.label}
              </Button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 rounded-full border bg-card p-1.5 pl-4 shadow-xs">
            <Input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  sendText(input);
                }
              }}
              placeholder="What did you eat?"
              className="border-0 bg-transparent px-0 shadow-none focus-visible:ring-0"
            />
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handlePhoto}
            />
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              aria-label="Upload meal photo"
              onClick={() => fileRef.current?.click()}
            >
              <Camera className="size-4" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="shrink-0 rounded-full"
              aria-label="Send message"
              onClick={() => sendText(input)}
            >
              <ArrowUp className="size-4" />
            </Button>
            <Button
              size="icon"
              variant={recording ? "destructive" : "default"}
              className={`size-11 shrink-0 rounded-full ${recording ? "animate-pulse" : ""}`}
              aria-label={recording ? "Stop recording" : "Speak what you ate"}
              onClick={handleMic}
            >
              {recording ? <Square className="size-4 fill-current" /> : <Mic className="size-5" />}
            </Button>
          </div>

          <p
            className={`text-center text-xs ${recording ? "font-medium text-red-600" : "text-muted-foreground"}`}
          >
            {micHint}
          </p>
        </div>
      </div>
    </>
  );
}
