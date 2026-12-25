import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Progress } from "@/components/ui/progress";
import { api } from "@/lib/api";
import type { Circle, LanguageMeta } from "@/lib/types";

interface AddMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  circle: Circle | null;
  languages: Record<string, LanguageMeta>;
  onCreated: () => Promise<void>;
}

const QUICK_LANGS = ["hi-IN", "en-IN", "ta-IN", "kn-IN", "te-IN", "mr-IN", "bn-IN", "gu-IN"];
const DIETS = ["Vegetarian", "Eggetarian", "Non-Vegetarian", "Vegan"];
const FOCUS_CHIPS = [
  { id: "diabetes", label: "Blood Sugar / Diabetes", calDelta: -150, protBonus: 5, sugarCap: 25 },
  { id: "muscle", label: "Muscle & Gym", calDelta: 350, protBonus: 45, sugarCap: 40 },
  { id: "fatloss", label: "Fat Loss", calDelta: -300, protBonus: 25, sugarCap: 28 },
  { id: "bone", label: "Bone & Iron", calDelta: 0, protBonus: 10, sugarCap: 32 },
  { id: "heart", label: "Heart / Low Salt", calDelta: -100, protBonus: 5, sugarCap: 28 },
  { id: "wellness", label: "Everyday Wellness", calDelta: 0, protBonus: 10, sugarCap: 35 },
];

export function AddMemberDialog({
  open,
  onOpenChange,
  circle,
  languages,
  onCreated,
}: AddMemberDialogProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [age, setAge] = useState("35");
  const [lang, setLang] = useState("hi-IN");
  const [diet, setDiet] = useState("Vegetarian");
  const [focus, setFocus] = useState<string[]>(["wellness"]);
  const [calories, setCalories] = useState("1950");
  const [protein, setProtein] = useState("80");
  const [sugar, setSugar] = useState("35");
  const [saving, setSaving] = useState(false);

  const resetForm = () => {
    setStep(1);
    setName("");
    setRole("");
    setAge("35");
    setLang("hi-IN");
    setDiet("Vegetarian");
    setFocus(["wellness"]);
    setCalories("1950");
    setProtein("80");
    setSugar("35");
  };

  const toggleFocus = (id: string) => {
    setFocus((prev) =>
      prev.includes(id) ? (prev.length > 1 ? prev.filter((x) => x !== id) : prev) : [...prev, id]
    );
  };

  const computeSmartTargets = () => {
    const nAge = Number(age) || 35;
    let baseCal = nAge >= 60 ? 1750 : nAge <= 20 ? 2250 : 2000;
    let baseProt = nAge >= 60 ? 68 : 75;
    let sugCap = 35;
    for (const fId of focus) {
      const meta = FOCUS_CHIPS.find((c) => c.id === fId);
      if (!meta) continue;
      baseCal += meta.calDelta;
      baseProt += meta.protBonus;
      sugCap = Math.min(sugCap, meta.sugarCap);
    }
    setCalories(String(Math.max(1300, Math.round(baseCal / 50) * 50)));
    setProtein(String(Math.max(50, Math.round(baseProt / 5) * 5)));
    setSugar(String(sugCap));
  };

  const handleNext = () => {
    if (step === 1) {
      if (!name.trim()) {
        toast.error("Please enter a name first.");
        return;
      }
      setStep(2);
    } else if (step === 2) {
      computeSmartTargets();
      setStep(3);
    }
  };

  const handleSubmit = async () => {
    if (!circle || !name.trim()) return;
    setSaving(true);
    const cal = Number(calories) || 1950;
    const prot = Number(protein) || 80;
    const sug = Number(sugar) || 35;
    const labels = focus
      .map((id) => FOCUS_CHIPS.find((c) => c.id === id)?.label)
      .filter(Boolean)
      .join(", ");

    try {
      const created = await api.createMember({
        circle_id: circle.id,
        name: name.trim(),
        role_label: role.trim() || "Member",
        age: Number(age) || 35,
        lang_code: lang,
        diet_type: diet,
        conditions: labels,
        goal: labels || "Balanced everyday nutrition",
        calories: cal,
        protein_g: prot,
        carbs_g: Math.round((cal * 0.48) / 4),
        fat_g: Math.round((cal * 0.28) / 9),
        fiber_g: 28,
        sugar_g: sug,
        water_ml: 2500,
      });
      toast.success(`Added ${created.name}.`);
      resetForm();
      onOpenChange(false);
      await onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add person");
    } finally {
      setSaving(false);
    }
  };

  const stepTitles = {
    1: "Who & language",
    2: "Diet & health focus",
    3: "Smart starting targets",
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        if (!v) resetForm();
        onOpenChange(v);
      }}
    >
      <DialogContent className="border-white/[0.08] bg-[#131317] sm:max-w-lg">
        <DialogHeader className="space-y-3">
          <div className="flex items-center justify-between pr-8 text-xs text-muted-foreground">
            <span>Step {step} of 3</span>
            <span>{stepTitles[step]}</span>
          </div>
          <Progress
            value={(step / 3) * 100}
            className="h-1 bg-white/[0.08] [&_[data-slot=progress-indicator]]:bg-[#F0442B]"
          />
          <DialogTitle className="pt-1 text-white">
            {step === 1
              ? "Who are you adding?"
              : step === 2
                ? `What matters most for ${name.split(" ")[0] || "them"}?`
                : "Review daily targets"}
          </DialogTitle>
          <DialogDescription>
            {step === 1
              ? `Adding to ${circle?.name || "your circle"}. We'll speak to them in their chosen language.`
              : step === 2
                ? "Pick a diet and one or more focus areas — we'll estimate smart starting targets."
                : "Smart starting targets based on age & focus. You can tweak them anytime."}
          </DialogDescription>
        </DialogHeader>

        {step === 1 && (
          <div className="space-y-4 py-1">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[1fr_92px]">
              <div className="space-y-1.5">
                <Label htmlFor="ap-name">Name</Label>
                <Input
                  id="ap-name"
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Dadi (Kamla)"
                  className="border-white/[0.1] bg-[#1A1A1F] text-white"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="ap-age">Age</Label>
                <Input
                  id="ap-age"
                  type="number"
                  min={3}
                  max={110}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  className="border-white/[0.1] bg-[#1A1A1F] text-white"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="ap-role">Relationship or goal (optional)</Label>
              <Input
                id="ap-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Grandmother · 72"
                className="border-white/[0.1] bg-[#1A1A1F] text-white"
              />
            </div>

            <div className="space-y-2">
              <Label>Preferred language</Label>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                {QUICK_LANGS.filter((c) => languages[c] || c === "en-IN").map((code) => {
                  const meta = languages[code];
                  const active = lang === code;
                  return (
                    <button
                      key={code}
                      type="button"
                      onClick={() => setLang(code)}
                      className={`rounded-xl border px-3 py-2 text-left text-xs transition-colors ${
                        active
                          ? "border-[#F0442B] bg-[#F0442B]/15 text-white"
                          : "border-white/[0.08] bg-[#18181D] text-muted-foreground hover:border-white/[0.18] hover:text-white"
                      }`}
                    >
                      <div className="font-medium text-white">{meta?.native || code}</div>
                      <div className="text-[10px] opacity-75">{meta?.name || code}</div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5 py-1">
            <div className="space-y-2">
              <Label>Diet preference</Label>
              <div className="grid grid-cols-2 gap-2">
                {DIETS.map((d) => {
                  const active = diet === d;
                  return (
                    <button
                      key={d}
                      type="button"
                      onClick={() => setDiet(d)}
                      className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "border-[#F0442B] bg-[#F0442B]/15 text-white"
                          : "border-white/[0.08] bg-[#18181D] text-muted-foreground hover:border-white/[0.18] hover:text-white"
                      }`}
                    >
                      {d}
                      {active && <Check className="size-4 text-[#F0442B]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-2">
              <Label>Health focus (select any)</Label>
              <div className="flex flex-wrap gap-2">
                {FOCUS_CHIPS.map((c) => {
                  const active = focus.includes(c.id);
                  return (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => toggleFocus(c.id)}
                      className={`rounded-full border px-3.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "border-[#7C5CFF] bg-[#7C5CFF]/20 text-white"
                          : "border-white/[0.09] bg-[#18181D] text-muted-foreground hover:border-white/[0.2] hover:text-white"
                      }`}
                    >
                      {c.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4 py-1">
            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#18181D] p-3">
                <Label htmlFor="ap-cal" className="text-xs text-[#F5B922]">
                  Calories
                </Label>
                <Input
                  id="ap-cal"
                  type="number"
                  value={calories}
                  onChange={(e) => setCalories(e.target.value)}
                  className="border-white/[0.1] bg-[#111114] text-base font-semibold tabular-nums text-white"
                />
                <span className="text-[11px] text-muted-foreground">kcal / day</span>
              </div>
              <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#18181D] p-3">
                <Label htmlFor="ap-prot" className="text-xs text-[#7C5CFF]">
                  Protein
                </Label>
                <Input
                  id="ap-prot"
                  type="number"
                  value={protein}
                  onChange={(e) => setProtein(e.target.value)}
                  className="border-white/[0.1] bg-[#111114] text-base font-semibold tabular-nums text-white"
                />
                <span className="text-[11px] text-muted-foreground">grams / day</span>
              </div>
              <div className="space-y-1.5 rounded-xl border border-white/[0.08] bg-[#18181D] p-3">
                <Label htmlFor="ap-sug" className="text-xs text-[#22C57E]">
                  Sugar limit
                </Label>
                <Input
                  id="ap-sug"
                  type="number"
                  value={sugar}
                  onChange={(e) => setSugar(e.target.value)}
                  className="border-white/[0.1] bg-[#111114] text-base font-semibold tabular-nums text-white"
                />
                <span className="text-[11px] text-muted-foreground">max g / day</span>
              </div>
            </div>
            <p className="rounded-xl border border-white/[0.07] bg-[#18181D] px-3.5 py-2.5 text-xs text-muted-foreground">
              <span className="font-medium text-white">{name}</span> · {age}y · {diet} ·{" "}
              {languages[lang]?.name || lang} ·{" "}
              {focus.map((id) => FOCUS_CHIPS.find((c) => c.id === id)?.label).join(", ")}
            </p>
          </div>
        )}

        <DialogFooter className="flex-row justify-between sm:justify-between">
          {step > 1 ? (
            <Button
              type="button"
              variant="ghost"
              onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            >
              <ArrowLeft className="size-4" />
              Back
            </Button>
          ) : (
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
          )}

          {step < 3 ? (
            <Button
              type="button"
              onClick={handleNext}
              className="rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
            >
              Continue
              <ArrowRight className="size-4" />
            </Button>
          ) : (
            <Button
              type="button"
              disabled={saving}
              onClick={handleSubmit}
              className="rounded-full bg-[#F0442B] text-white hover:bg-[#DC3A22]"
            >
              {saving ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <Check className="size-4" />
              )}
              Add person
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
