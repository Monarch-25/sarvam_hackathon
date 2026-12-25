import { useEffect, useState } from "react";
import { Badge } from "@/components/ui/badge";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { api } from "@/lib/api";
import type { TelemetryResponse } from "@/lib/types";

interface TelemetryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function TelemetryDialog({ open, onOpenChange }: TelemetryDialogProps) {
  const [data, setData] = useState<TelemetryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    api
      .telemetry()
      .then(setData)
      .catch((e) => setError(e instanceof Error ? e.message : "Failed to load telemetry"));
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[85vh] overflow-y-auto border-white/[0.08] bg-[#131317] sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Powered by Sarvam AI</DialogTitle>
          <DialogDescription>
            Six models powering voice, vision, risk assessment, and translation.
          </DialogDescription>
        </DialogHeader>

        {error && <p className="text-sm text-[#F0442B]">{error}</p>}
        {!data && !error && <Skeleton className="h-32 w-full" />}

        {data && (
          <div className="space-y-5">
            <div className="rounded-lg border">
              <Table>
                <TableHeader>
                  <TableRow className="hover:bg-transparent">
                    <TableHead>Product</TableHead>
                    <TableHead>Model</TableHead>
                    <TableHead className="text-right">Status</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.integrated_products.map((p) => {
                    const stat = data.summary.find((s) => s.product === p.name);
                    return (
                      <TableRow key={p.name}>
                        <TableCell>
                          <div className="font-medium">{p.name}</div>
                          <div className="text-xs text-muted-foreground">{p.role}</div>
                        </TableCell>
                        <TableCell className="text-xs text-muted-foreground">
                          <code className="rounded bg-muted px-1.5 py-0.5">{p.model}</code>
                        </TableCell>
                        <TableCell className="text-right">
                          {stat ? (
                            <span className="text-xs font-medium tabular-nums text-[#22C57E]">
                              {stat.calls} · {stat.avg_latency_ms}ms
                            </span>
                          ) : (
                            <Badge variant="secondary">Ready</Badge>
                          )}
                        </TableCell>
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            <Separator />

            <div className="space-y-2">
              <h3 className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                Recent live calls
              </h3>
              {data.logs.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                  Log a meal or send a voice note to inspect live API calls here.
                </p>
              ) : (
                <div className="divide-y rounded-lg border">
                  {data.logs.slice(0, 10).map((l) => (
                    <div
                      key={l.id}
                      className="flex items-center justify-between gap-3 px-3 py-2 text-xs"
                    >
                      <div className="min-w-0">
                        <div className="truncate font-medium">
                          {l.product} <span className="text-muted-foreground">· {l.endpoint}</span>
                        </div>
                        <div className="truncate text-muted-foreground">{l.summary}</div>
                      </div>
                      <Badge
                        variant={l.status_code === 200 ? "secondary" : "destructive"}
                        className="shrink-0 tabular-nums"
                      >
                        {l.status_code} · {l.latency_ms}ms
                      </Badge>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
