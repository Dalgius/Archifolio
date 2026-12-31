"use client";

import * as React from "react";
import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { CertificateStatus, Project } from "@/types";
import { formatAmount, formatShortDate } from "@/lib/project-format";
import { byWorksAmountDesc, pendingCertificates, projectShares, type Certificates } from "@/lib/tender";
import { CertificateStatusLabel } from "./certificate-status";

interface CertificateListProps {
  projects: Project[];
  certificates: Certificates;
  onOpen: (project: Project) => void;
}

const ORDER: Record<CertificateStatus, number> = { mancante: 0, richiesto: 1, ottenuto: 2 };

// Read-only recap of the completed projects: certificates to ask for first, the largest amounts on top.
// Certificates are edited in the project form.
export function CertificateList({ projects, certificates, onOpen }: CertificateListProps) {
  const { rows, pending } = React.useMemo(() => {
    const pending = new Set(pendingCertificates(projects, certificates).map((project) => project.id));
    const order = (project: Project) =>
      pending.has(project.id) ? ORDER[certificates.get(project.id)?.status ?? "mancante"] : 3;
    const rows = projects.filter((project) => project.status === "Completato")
      .sort((a, b) => order(a) - order(b) || byWorksAmountDesc(a, b));
    return { rows, pending };
  }, [projects, certificates]);

  return (
    <div className="rounded-lg border bg-card">
      <Table>
        <TableHeader>
          <TableRow>
            <TableHead>Progetto completato</TableHead>
            <TableHead>Committente</TableHead>
            <TableHead>Categorie</TableHead>
            <TableHead className="text-right">Importo lavori</TableHead>
            <TableHead>Certificato</TableHead>
            <TableHead><span className="sr-only">Azioni</span></TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((project) => {
            const certificate = certificates.get(project.id);
            const status = certificate?.status ?? "mancante";
            const detail = status === "richiesto" && certificate?.requestDate
              ? `il ${formatShortDate(certificate.requestDate)}`
              : status === "ottenuto"
                ? [certificate?.protocol && `prot. ${certificate.protocol}`, certificate?.issueDate && `del ${formatShortDate(certificate.issueDate)}`].filter(Boolean).join(" ")
                : "";
            return (
              <TableRow key={project.id}>
                <TableCell className="min-w-64 font-medium">{project.name}</TableCell>
                <TableCell className="min-w-40">{project.client}</TableCell>
                <TableCell>{projectShares(project).map(({ code }) => code).join(", ")}</TableCell>
                <TableCell className="whitespace-nowrap text-right tabular-nums">{project.worksAmount ? formatAmount(project.worksAmount) : "–"}</TableCell>
                <TableCell>
                  <CertificateStatusLabel status={status} isPartial={pending.has(project.id)} />
                  {detail && <span className="block text-xs text-muted-foreground">{detail}</span>}
                </TableCell>
                <TableCell>
                  <div className="flex justify-end gap-1">
                    {certificate?.url && (
                      <Button variant="ghost" size="icon" asChild>
                        <a href={certificate.url} target="_blank" rel="noopener noreferrer">
                          <ExternalLink className="h-4 w-4" />
                          <span className="sr-only">Apri il certificato di {project.name}</span>
                        </a>
                      </Button>
                    )}
                    <Button variant="ghost" size="sm" onClick={() => onOpen(project)}>
                      Apri scheda<span className="sr-only"> di {project.name}</span>
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
          {rows.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} className="py-10 text-center text-muted-foreground">Nessun progetto completato corrisponde ai filtri.</TableCell>
            </TableRow>
          )}
        </TableBody>
      </Table>
    </div>
  );
}
