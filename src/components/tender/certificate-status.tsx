import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { CertificateStatus } from "@/types";
import { cn } from "@/lib/utils";

const STATUS = {
  mancante: { label: "Mancante", Icon: AlertTriangle, color: "text-amber-700" },
  richiesto: { label: "Richiesto", Icon: Clock, color: "text-sky-700" },
  ottenuto: { label: "Ottenuto", Icon: CheckCircle2, color: "text-emerald-700" },
} satisfies Record<CertificateStatus, unknown>;

// `isPartial`: obtained, but some category of the project is not certified.
export function CertificateStatusLabel({ status, isPartial = false }: { status: CertificateStatus; isPartial?: boolean }) {
  const { label, Icon, color } = isPartial && status === "ottenuto"
    ? { ...STATUS.mancante, label: "Incompleto" }
    : STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon className={cn("h-4 w-4 shrink-0", color)} aria-hidden />
      {label}
    </span>
  );
}
