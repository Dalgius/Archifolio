import { AlertTriangle, CheckCircle2, Clock } from "lucide-react";
import type { CertificateStatus } from "@/types";
import { cn } from "@/lib/utils";

const STATUS = {
  mancante: { label: "Mancante", Icon: AlertTriangle, color: "text-red-600" },
  richiesto: { label: "Richiesto", Icon: Clock, color: "text-yellow-500" },
  ottenuto: { label: "Ottenuto", Icon: CheckCircle2, color: "text-green-600" },
} satisfies Record<CertificateStatus, unknown>;

// `isPartial`: obtained, but some category of the project is not certified.
export function CertificateStatusLabel({ status, isPartial = false }: { status: CertificateStatus; isPartial?: boolean }) {
  const { label, Icon, color } = isPartial && status === "ottenuto"
    ? { label: "Incompleto", Icon: AlertTriangle, color: STATUS.richiesto.color }
    : STATUS[status];
  return (
    <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
      <Icon className={cn("h-4 w-4 shrink-0", color)} aria-hidden />
      {label}
    </span>
  );
}
