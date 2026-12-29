"use client";

import * as React from "react";
import { AlertTriangle, CheckCircle2, ChevronRight, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { Project } from "@/types";
import { formatAmount, formatPeriod } from "@/lib/project-format";
import type { Certificates, CategoryRow } from "@/lib/tender";
import { WORK_CATEGORIES } from "@/lib/work-categories";
import { cn } from "@/lib/utils";
import { CertificateStatusLabel } from "./certificate-status";

interface CategorySummaryProps {
  rows: CategoryRow[];
  projectCount: number;
  certificates: Certificates;
  onEditProject: (project: Project) => void;
  onEditCertificate: (project: Project) => void;
}

const NUMBER = "text-right tabular-nums whitespace-nowrap";

export function CategorySummary({ rows, projectCount, certificates, onEditProject, onEditCertificate }: CategorySummaryProps) {
  const [open, setOpen] = React.useState<ReadonlySet<string>>(new Set());
  const toggle = (code: string) => setOpen((previous) => {
    const next = new Set(previous);
    if (!next.delete(code)) next.add(code);
    return next;
  });
  const total = (key: "completed" | "certified" | "inProgress") => rows.reduce((sum, row) => sum + row[key], 0);

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Categoria</TableHead>
            <TableHead className="text-right">Progetti</TableHead>
            <TableHead className="text-right">Completati</TableHead>
            <TableHead className="text-right">Di cui certificati</TableHead>
            <TableHead className="text-right">In corso</TableHead>
            <TableHead>Certificati</TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row) => {
            const isOpen = open.has(row.code);
            const share = row.completed > 0 ? Math.min(100, (row.certified / row.completed) * 100) : 0;
            return (
              <React.Fragment key={row.code}>
                <TableRow className="cursor-pointer" onClick={() => toggle(row.code)}>
                  <TableCell>
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      className="flex items-center gap-2 text-left"
                      onClick={(event) => { event.stopPropagation(); toggle(row.code); }}
                    >
                      <ChevronRight className={cn("h-4 w-4 shrink-0 transition-transform", isOpen && "rotate-90")} aria-hidden />
                      <span>
                        <span className="font-semibold">{row.code}</span>
                        <span className="block min-w-40 text-xs text-muted-foreground">{WORK_CATEGORIES[row.code]?.label}</span>
                      </span>
                    </button>
                  </TableCell>
                  <TableCell className={NUMBER}>{row.entries.length}</TableCell>
                  <TableCell className={cn(NUMBER, "font-medium")}>{formatAmount(row.completed)}</TableCell>
                  <TableCell className={NUMBER}>
                    {formatAmount(row.certified)}
                    <span className="ml-auto mt-1 block h-1.5 w-24 overflow-hidden rounded-full bg-muted" title={`${Math.round(share)}% certificato`}>
                      <span className="block h-full rounded-full bg-accent" style={{ width: `${share}%` }} />
                    </span>
                  </TableCell>
                  <TableCell className={cn(NUMBER, "text-muted-foreground")}>{row.inProgress > 0 ? formatAmount(row.inProgress) : "–"}</TableCell>
                  <TableCell className="whitespace-nowrap">
                    {row.missing > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <AlertTriangle className="h-4 w-4 text-amber-700" aria-hidden />
                        {row.missing === 1 ? "1 mancante" : `${row.missing} mancanti`}
                      </span>
                    ) : row.completed > 0 ? (
                      <span className="inline-flex items-center gap-1.5">
                        <CheckCircle2 className="h-4 w-4 text-emerald-700" aria-hidden />
                        Completi
                      </span>
                    ) : "–"}
                  </TableCell>
                </TableRow>
                {isOpen && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell colSpan={6} className="bg-muted/40 p-0">
                      <ul className="divide-y">
                        {row.entries.map(({ project, amount, certified, missing }) => (
                          <li key={project.id} className="flex flex-wrap items-center gap-x-6 gap-y-2 py-3 pl-10 pr-4">
                            <div className="min-w-0 flex-1 basis-72">
                              <p className="font-medium">{project.name}</p>
                              <p className="text-xs text-muted-foreground">
                                {[project.client, project.service, formatPeriod(project), project.status].filter(Boolean).join(" · ")}
                              </p>
                            </div>
                            <div className="text-right text-sm tabular-nums">
                              <p>{formatAmount(amount)}</p>
                              {certified > 0 && <p className="text-xs text-muted-foreground">certificati {formatAmount(certified)}</p>}
                            </div>
                            <div className="flex items-center gap-1">
                              {project.status === "Completato" && (
                                <Button variant="outline" size="sm" onClick={() => onEditCertificate(project)}>
                                  <CertificateStatusLabel status={certificates.get(project.id)?.status ?? "mancante"} isPartial={missing} />
                                </Button>
                              )}
                              <Button variant="ghost" size="icon" onClick={() => onEditProject(project)}>
                                <Pencil className="h-4 w-4" />
                                <span className="sr-only">Modifica progetto {project.name}</span>
                              </Button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    </TableCell>
                  </TableRow>
                )}
              </React.Fragment>
            );
          })}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">Nessun progetto corrisponde ai filtri.</TableCell>
            </TableRow>
          )}
        </TableBody>
        {rows.length > 0 && (
          <TableFooter>
            <TableRow>
              <TableCell>Totale</TableCell>
              <TableCell className={NUMBER}>{projectCount}</TableCell>
              <TableCell className={NUMBER}>{formatAmount(total("completed"))}</TableCell>
              <TableCell className={NUMBER}>{formatAmount(total("certified"))}</TableCell>
              <TableCell className={NUMBER}>{formatAmount(total("inProgress"))}</TableCell>
              <TableCell />
            </TableRow>
          </TableFooter>
        )}
      </Table>
      <p className="border-t px-4 py-3 text-xs text-muted-foreground">
        Un progetto con più categorie compare in ognuna, con la sua quota dell&apos;importo lavori. I progetti &quot;Da fare&quot; e
        &quot;Concettuale&quot; sono elencati ma non sommati.
      </p>
    </div>
  );
}
