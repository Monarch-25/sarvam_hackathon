import { useState } from "react";
import { Loader2 } from "lucide-react";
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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { api } from "@/lib/api";
import type { Circle, LanguageMeta } from "@/lib/types";

interface AddMemberDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  circle: Circle | null;
  languages: Record<string, LanguageMeta>;
  onCreated: () => Promise<void>;
}

export function AddMemberDialog({
  open,
  onOpenChange,
  circle,
  languages,
  onCreated,
}: AddMemberDialogProps) {
  const [name, setName] = useState("");
  const [role, setRole] = useState("");
  const [age, setAge] = useState("35");
  const [lang, setLang] = useState("hi-IN");
  const [diet, setDiet] = useState("Vegetarian");
  const [calories, setCalories] = useState("1950");
  const [protein, setProtein] = useState("80");
  const [conditions, setConditions] = useState("");
  const [goal, setGoal] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!circle || !name.trim()) return;
    setSaving(true);
    const cal = Number(calories) || 1950;
    const prot = Number(protein) || 80;
    try {
      const created = await api.createMember({
        circle_id: circle.id,
        name: name.trim(),
        role_label: role.trim() || "Member",
        age: Number(age) || 35,
        lang_code: lang,
        diet_type: diet,
        conditions: conditions.trim(),
        goal: goal.trim() || "Balanced everyday nutrition",
        calories: cal,
        protein_g: prot,
        carbs_g: Math.round((cal * 0.48) / 4),
        fat_g: Math.round((cal * 0.28) / 9),
        fiber_g: 28,
        sugar_g: 35,
        water_ml: 2500,
      });
      toast.success(`Added ${created.name}.`);
      setName("");
      setRole("");
      setConditions("");
      setGoal("");
      onOpenChange(false);
      await onCreated();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not add person");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="border-white/[0.08] bg-[#131317] sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add a person</DialogTitle>
          <DialogDescription>
            Adding to {circle?.name || "your care circle"}.
          </DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="ap-name">Name</Label>
              <Input
                id="ap-name"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Dadi (Kamla)"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ap-role">Relationship or goal</Label>
              <Input
                id="ap-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                placeholder="Grandmother · 72"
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
              />
            </div>
            <div className="space-y-1.5">
              <Label>Preferred language</Label>
              <Select value={lang} onValueChange={setLang}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {Object.entries(languages).map(([code, meta]) => (
                    <SelectItem key={code} value={code}>
                      {meta.name} ({meta.native})
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label>Diet</Label>
              <Select value={diet} onValueChange={setDiet}>
                <SelectTrigger className="w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Vegetarian">Vegetarian</SelectItem>
                  <SelectItem value="Eggetarian">Eggetarian</SelectItem>
                  <SelectItem value="Non-Vegetarian">Non-Vegetarian</SelectItem>
                  <SelectItem value="Vegan">Vegan</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ap-cond">Health notes</Label>
              <Input
                id="ap-cond"
                value={conditions}
                onChange={(e) => setConditions(e.target.value)}
                placeholder="Diabetes, knee care"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ap-cal">Daily calories</Label>
              <Input
                id="ap-cal"
                type="number"
                value={calories}
                onChange={(e) => setCalories(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="ap-prot">Daily protein (g)</Label>
              <Input
                id="ap-prot"
                type="number"
                value={protein}
                onChange={(e) => setProtein(e.target.value)}
              />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="ap-goal">Focus</Label>
            <Input
              id="ap-goal"
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="Steady evening sugar and gentle daily protein"
            />
          </div>
          <DialogFooter>
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" disabled={saving}>
              {saving && <Loader2 className="size-3.5 animate-spin" />}
              Add person
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
