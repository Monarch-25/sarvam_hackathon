import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

export type AppMode = "guardian" | "trainer" | "member";

interface TopBarProps {
  mode: AppMode;
  onModeChange: (mode: AppMode) => void;
  onAddPerson: () => void;
  onShowWelcome?: () => void;
}

export function TopBar({ mode, onModeChange, onAddPerson, onShowWelcome }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-16 border-b border-white/[0.07] bg-[#0A0A0C]/90 backdrop-blur supports-[backdrop-filter]:bg-[#0A0A0C]/80">
      <div className="mx-auto flex h-full max-w-5xl items-center justify-between gap-3 px-4 sm:px-6">
        <button
          onClick={onShowWelcome}
          className="flex items-center gap-2 whitespace-nowrap text-left transition-opacity hover:opacity-80"
          title="Back to role chooser"
        >
          <span className="size-2 rounded-full bg-[#F0442B]" aria-hidden="true" />
          <span className="text-[15px] font-semibold tracking-tight text-foreground">
            AaharSaathi
          </span>
          <span className="hidden text-xs text-muted-foreground sm:inline">आहार साथी</span>
        </button>

        <Tabs value={mode} onValueChange={(v) => onModeChange(v as AppMode)}>
          <TabsList className="h-10 rounded-full border border-white/[0.07] bg-[#16161A] p-1">
            <TabsTrigger
              value="guardian"
              className="rounded-full px-4 text-xs font-medium text-muted-foreground data-[state=active]:bg-[#F0442B] data-[state=active]:text-white data-[state=active]:shadow-none dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white sm:text-sm"
            >
              Guardian
            </TabsTrigger>
            <TabsTrigger
              value="trainer"
              className="rounded-full px-4 text-xs font-medium text-muted-foreground data-[state=active]:bg-[#F0442B] data-[state=active]:text-white data-[state=active]:shadow-none dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white sm:text-sm"
            >
              Coach
            </TabsTrigger>
            <TabsTrigger
              value="member"
              className="rounded-full px-4 text-xs font-medium text-muted-foreground data-[state=active]:bg-[#F0442B] data-[state=active]:text-white data-[state=active]:shadow-none dark:data-active:border-transparent dark:data-active:bg-[#F0442B] dark:data-active:text-white sm:text-sm"
            >
              Member
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <Button
          size="sm"
          onClick={onAddPerson}
          aria-label="Add person"
          className="h-9 shrink-0 rounded-full bg-white px-3.5 text-zinc-950 hover:bg-zinc-200 max-sm:size-9 max-sm:px-0"
        >
          <Plus className="size-4" />
          <span className="hidden sm:inline">Add person</span>
        </Button>
      </div>
    </header>
  );
}
