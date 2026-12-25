import { ArrowRight, Dumbbell, HeartHandshake, Mic } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import type { AppMode } from "@/components/TopBar";

interface WelcomeGateProps {
  onSelectMode: (mode: AppMode) => void;
}

const ROLES: Array<{
  mode: AppMode;
  title: string;
  subtitle: string;
  icon: typeof HeartHandshake;
  accent: string;
  cta: string;
}> = [
  {
    mode: "guardian",
    title: "Care for my family",
    subtitle:
      "Watch over parents & loved ones with gentle alerts and voice notes in their own language.",
    icon: HeartHandshake,
    accent: "text-[#22C57E] bg-[#22C57E]/12 border-[#22C57E]/25",
    cta: "Open Family Circle",
  },
  {
    mode: "trainer",
    title: "Coach my clients",
    subtitle:
      "Triage macro gaps fast, track adherence streaks, and send quick voice check-ins.",
    icon: Dumbbell,
    accent: "text-[#7C5CFF] bg-[#7C5CFF]/12 border-[#7C5CFF]/25",
    cta: "Open Coach Studio",
  },
  {
    mode: "member",
    title: "Log my meals",
    subtitle:
      "Speak in any Indian language or snap a plate photo — get instant estimates in 5 seconds.",
    icon: Mic,
    accent: "text-[#F0442B] bg-[#F0442B]/12 border-[#F0442B]/25",
    cta: "Start check-in",
  },
];

export function WelcomeGate({ onSelectMode }: WelcomeGateProps) {
  return (
    <main className="mx-auto flex min-h-screen max-w-4xl flex-col justify-center px-5 py-14">
      <div className="mb-10 space-y-3 text-center">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-[#141419] px-3.5 py-1 text-xs font-medium text-muted-foreground">
          <span className="size-2 rounded-full bg-[#F0442B]" />
          AaharSaathi · आहार साथी
        </div>
        <h1 className="text-4xl font-semibold tracking-tight text-white sm:text-5xl">
          How are you using AaharSaathi?
        </h1>
        <p className="mx-auto max-w-xl text-sm text-muted-foreground sm:text-base">
          Voice-first Indian nutrition care for families, coaches, and everyday eaters. Pick a
          view — you can switch anytime.
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {ROLES.map((r) => {
          const Icon = r.icon;
          return (
            <button
              key={r.mode}
              onClick={() => onSelectMode(r.mode)}
              className="group text-left focus:outline-none"
            >
              <Card className="h-full rounded-2xl border-white/[0.08] bg-[#121215] py-6 transition-all hover:-translate-y-0.5 hover:border-white/[0.2] hover:bg-[#16161B]">
                <CardContent className="flex h-full flex-col justify-between gap-6 px-6">
                  <div className="space-y-4">
                    <div
                      className={`inline-grid size-11 place-items-center rounded-xl border ${r.accent}`}
                    >
                      <Icon className="size-5" />
                    </div>
                    <div className="space-y-1.5">
                      <h2 className="text-lg font-semibold text-white">{r.title}</h2>
                      <p className="text-sm leading-relaxed text-muted-foreground">{r.subtitle}</p>
                    </div>
                  </div>
                  <div className="inline-flex items-center gap-1.5 text-sm font-medium text-white">
                    {r.cta}
                    <ArrowRight className="size-4 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </CardContent>
              </Card>
            </button>
          );
        })}
      </div>

      <p className="mt-10 text-center text-xs text-muted-foreground">
        Powered by Sarvam AI · 11 Indian languages + English
      </p>
    </main>
  );
}
