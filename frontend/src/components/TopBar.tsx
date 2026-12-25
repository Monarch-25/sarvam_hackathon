import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type AppMode = "guardian" | "trainer" | "member";

interface TopBarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onAddPerson: () => void;
}

export function TopBar({ mode, onModeChange, onAddPerson }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-14 border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/85">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <div className="flex items-baseline gap-2 whitespace-nowrap">
          <span className="text-[15px] font-semibold tracking-tight">AaharSaathi</span>
          <span className="hidden text-xs text-muted-foreground sm:inline">आहार साथी</span>
        </div>

        <Tabs value={mode} onValueChange={(v) => onModeChange(v as AppMode)}>
          <TabsList>
            <TabsTrigger value="guardian">Guardian</TabsTrigger>
            <TabsTrigger value="trainer">Coach</TabsTrigger>
            <TabsTrigger value="member">Member</TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          variant="outline"
          size="sm"
          onClick={onAddPerson}
          aria-label="Add person"
          className="shrink-0"
        >
          <Plus className="size-4" />
          <span className="hidden sm:inline">Add person</span>
        </Button>
      </div>
    </header>
  );
}
