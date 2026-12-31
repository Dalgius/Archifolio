"use client";

import * as React from "react";
import { format } from "date-fns";
import { AlertTriangle, CheckCircle2, Plus, Trash2, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Project } from "@/types";
import { formatAmount, formatShortDate } from "@/lib/project-format";
import { evaluateTender, parseAmount, tenderPeriodStart, type Certificates, type TenderResult } from "@/lib/tender";
import { WORK_CATEGORIES } from "@/lib/work-categories";
import { cn } from "@/lib/utils";

interface TenderCheckProps {
  projects: Project[];
  certificates: Certificates;
}

const EMPTY_ROW = { code: "", total: "", peak: "" };

const OUTCOMES = {
  "coperto": { label: "Coperto", Icon: CheckCircle2, color: "text-emerald-700" },
  "coperto-complessita": { label: "Coperto solo con categorie di pari o maggiore complessità", Icon: AlertTriangle, color: "text-amber-700" },
  "scoperto": { label: "Non coperto", Icon: XCircle, color: "text-red-700" },
} as const;

// Empty or unreadable numbers fall back, within sensible limits.
const toInteger = (text: string, fallback: number, max: number, min = 1) => {
  const value = text.trim() ? Math.floor(Number(text)) : NaN;
  return value >= min ? Math.min(value, max) : fallback;
};

export function TenderCheck({ projects, certificates }: TenderCheckProps) {
  const [rows, setRows] = React.useState([EMPTY_ROW]);
  const [date, setDate] = React.useState(() => format(new Date(), "yyyy-MM-dd"));
  const [years, setYears] = React.useState("10");
  const [peakCount, setPeakCount] = React.useState("2");
  const [onlyCertified, setOnlyCertified] = React.useState(false);

  const updateRow = (index: number, patch: Partial<typeof EMPTY_ROW>) =>
    setRows(rows.map((row, i) => (i === index ? { ...row, ...patch } : row)));

  const period = { date, years: toInteger(years, 10, 100), peakCount: toInteger(peakCount, 2, 20, 0) };
  const hasPeaks = period.peakCount > 0;
  const isInvalid = (text: string) => !(parseAmount(text) >= 0);
  const filled = rows.filter((row) => row.code.trim() && !isInvalid(row.total) && (!hasPeaks || !isInvalid(row.peak))
    && (parseAmount(row.total) > 0 || (hasPeaks && parseAmount(row.peak) > 0)));
  const results = date
    ? evaluateTender(projects, certificates, {
      ...period, onlyCertified,
      requirements: filled.map((row) => ({ code: row.code, total: parseAmount(row.total), peak: parseAmount(row.peak) })),
    })
    : [];

  return (
    <div className="space-y-6">
      <div className="space-y-5 rounded-lg border bg-card p-4">
        <div className="grid gap-4 sm:grid-cols-3">
          <div className="space-y-2">
            <Label htmlFor="tender-date">Data del bando</Label>
            <Input id="tender-date" type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tender-years">Periodo utile (anni)</Label>
            <Input id="tender-years" type="number" min={1} max={100} value={years} onChange={(e) => setYears(e.target.value)} />
          </div>
          <div className="space-y-2">
            <Label htmlFor="tender-peaks">Numero di servizi di punta</Label>
            <Input id="tender-peaks" type="number" min={0} max={20} value={peakCount} onChange={(e) => setPeakCount(e.target.value)} />
            {!hasPeaks && <p className="text-xs text-muted-foreground">Nessun servizio di punta richiesto: conta solo l&apos;importo complessivo.</p>}
          </div>
        </div>

        <div className="space-y-2">
          <div className="hidden grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.5rem] gap-2 text-sm font-medium sm:grid">
            <span>Categoria richiesta</span>
            <span>Importo complessivo (€)</span>
            <span className={cn(!hasPeaks && "text-muted-foreground")}>Servizi di punta, somma (€)</span>
          </div>
          {rows.map((row, index) => (
            <div key={index} className="grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_2.5rem]">
              <Input list="tender-categories" placeholder="es. E.22" aria-label={`Categoria richiesta ${index + 1}`}
                value={row.code} onChange={(e) => updateRow(index, { code: e.target.value })} />
              <Input inputMode="decimal" placeholder="Importo complessivo" aria-label={`Importo complessivo ${index + 1}`}
                aria-invalid={isInvalid(row.total)} className={cn("text-right", isInvalid(row.total) && "border-destructive")}
                value={row.total} onChange={(e) => updateRow(index, { total: e.target.value })} />
              <Input inputMode="decimal" placeholder="Servizi di punta" aria-label={`Servizi di punta ${index + 1}`}
                disabled={!hasPeaks} aria-invalid={hasPeaks && isInvalid(row.peak)}
                className={cn("text-right", hasPeaks && isInvalid(row.peak) && "border-destructive")}
                value={hasPeaks ? row.peak : ""} onChange={(e) => updateRow(index, { peak: e.target.value })} />
              <Button variant="ghost" size="icon" disabled={rows.length === 1} onClick={() => setRows(rows.filter((_, i) => i !== index))}>
                <Trash2 className="h-4 w-4 text-destructive" />
                <span className="sr-only">Rimuovi requisito</span>
              </Button>
            </div>
          ))}
          <datalist id="tender-categories">
            {Object.entries(WORK_CATEGORIES).map(([code, { label }]) => <option key={code} value={code}>{label}</option>)}
          </datalist>
          <Button variant="outline" size="sm" onClick={() => setRows([...rows, EMPTY_ROW])}>
            <Plus className="mr-2 h-4 w-4" />
            Aggiungi categoria
          </Button>
        </div>

        <label className="flex items-center gap-2 text-sm">
          <Checkbox checked={onlyCertified} onCheckedChange={(checked) => setOnlyCertified(Boolean(checked))} />
          Conta solo gli importi certificati
        </label>
      </div>

      {results.length > 0 ? (
        <>
          <p className="text-sm text-muted-foreground">
            Progetti completati dal {formatShortDate(tenderPeriodStart(date, period.years))} al {formatShortDate(date)}.
          </p>
          {results.map((result, index) => <ResultCard key={index} result={result} peakCount={period.peakCount} />)}
          <p className="text-xs text-muted-foreground">
            Verifica indicativa. L&apos;ammissibilità delle categorie di maggiore complessità, le quote di prestazione e i
            documenti richiesti dipendono dal disciplinare di gara.
          </p>
        </>
      ) : (
        <p className="rounded-lg border-2 border-dashed p-8 text-center text-sm text-muted-foreground">
          Inserisci almeno una categoria con l&apos;importo richiesto dal bando.
        </p>
      )}
    </div>
  );
}

function ResultCard({ result, peakCount }: { result: TenderResult; peakCount: number }) {
  const { code, requirement, exact, withHigher, services } = result;
  const { label, Icon, color } = OUTCOMES[result.outcome];
  const hasHigher = withHigher.total > exact.total;
  const lines = [
    { name: "Importo complessivo", required: requirement.total, exact: exact.total, higher: withHigher.total },
    { name: `Servizi di punta (primi ${peakCount})`, required: requirement.peak, exact: exact.peak, higher: withHigher.peak },
  ].filter((line) => line.required > 0);

  return (
    <section className="rounded-lg border bg-card">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <h3 className="font-semibold">
          {code} <span className="text-sm font-normal text-muted-foreground">{WORK_CATEGORIES[code]?.label ?? "categoria non riconosciuta come ID Opere"}</span>
        </h3>
        <p className="flex items-center gap-1.5 text-sm font-medium">
          <Icon className={cn("h-5 w-5 shrink-0", color)} aria-hidden />
          {label}
        </p>
      </header>
      <div className="space-y-4 p-4 text-sm">
        <dl className="grid gap-4 sm:grid-cols-2">
          {lines.map((line) => {
            const gap = line.required - line.exact;
            return (
              <div key={line.name}>
                <dt className="font-medium">{line.name}</dt>
                <dd className="mt-1 space-y-0.5 tabular-nums text-muted-foreground">
                  <p>Richiesto {formatAmount(line.required)}</p>
                  <p className="text-foreground">Disponibile in {code}: {formatAmount(line.exact)}</p>
                  {hasHigher && <p>Con pari o maggiore complessità: {formatAmount(line.higher)}</p>}
                  {gap > 0 && <p className="font-medium text-foreground">Mancano {formatAmount(gap)} in {code}</p>}
                </dd>
              </div>
            );
          })}
        </dl>
        <p className="text-muted-foreground">
          Importo certificato in {code}: <span className="tabular-nums text-foreground">{formatAmount(exact.certified)}</span>
          {exact.certified < exact.total && " · alcuni progetti hanno certificati mancanti o parziali"}
        </p>
        {services.length > 0 && (
          <div>
            <h4 className="font-medium">Progetti utilizzabili</h4>
            <ul className="mt-1 divide-y">
              {services.map(({ project, codes, amount, certified, suggested, startedBefore }) => (
                <li key={project.id} className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 py-2">
                  <div className="min-w-0 flex-1 basis-64">
                    <p className={cn(suggested && "font-medium")}>{project.name}</p>
                    <p className="text-xs text-muted-foreground">
                      {[
                        suggested && "Consigliato",
                        codes.join(", "),
                        project.client,
                        `fine ${formatShortDate(project.endDate)}`,
                        startedBefore && "avviato prima del periodo utile: verificare la quota ammessa",
                      ].filter(Boolean).join(" · ")}
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p>{formatAmount(amount)}</p>
                    <p className="text-xs text-muted-foreground">{certified > 0 ? `certificati ${formatAmount(certified)}` : "certificato mancante"}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
