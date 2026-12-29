"use client";

import * as React from "react";
import { format } from "date-fns";
import { AlertTriangle, Download } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { ProjectForm } from "@/components/project-form-lazy";
import { CategorySummary } from "@/components/tender/category-summary";
import { CertificateDialog } from "@/components/tender/certificate-dialog";
import { CertificateList } from "@/components/tender/certificate-list";
import { TenderCheck } from "@/components/tender/tender-check";
import { useCertificates } from "@/hooks/use-certificates";
import { useProjects } from "@/hooks/use-projects";
import { formatAmount } from "@/lib/project-format";
import {
  SERVICE_KIND_LABELS, incompleteReasons, pendingCertificates, serviceKinds, summarizeByCategory, toCsv,
} from "@/lib/tender";
import type { Project } from "@/types";

const ANY = "any";
const TENDER_TAB = "bando";

// Tenders look at when a service ended; ongoing projects have only a start.
const referenceYear = (project: Project) =>
  Number((project.status === "Completato" ? project.endDate : project.startDate).slice(0, 4)) || 0;

export default function TenderPage() {
  const { projects, addProject, updateProject, isInitialized } = useProjects();
  const { certificates, isInitialized: certificatesReady, error, saveCertificate } = useCertificates();
  const [tab, setTab] = React.useState("riepilogo");
  const [service, setService] = React.useState(ANY);
  const [classification, setClassification] = React.useState(ANY);
  const [yearFrom, setYearFrom] = React.useState(ANY);
  const [yearTo, setYearTo] = React.useState(ANY);
  const [editingProject, setEditingProject] = React.useState<Project | null>(null);
  const [certificateProject, setCertificateProject] = React.useState<Project | null>(null);

  const options = React.useMemo(() => ({
    classifications: Array.from(new Set(projects.map((p) => p.classification).filter(Boolean))).sort(),
    years: Array.from(new Set(projects.map(referenceYear).filter(Boolean))).sort((a, b) => b - a),
    typologies: Array.from(new Set(projects.map((p) => p.typology).filter(Boolean))).sort(),
  }), [projects]);

  // The tender check has its own period, so the years don't apply there.
  const matching = React.useMemo(() => projects.filter((project) =>
    (service === ANY || serviceKinds(project.service).includes(service))
    && (classification === ANY || project.classification === classification)
  ), [projects, service, classification]);
  const filtered = React.useMemo(() => {
    const from = yearFrom === ANY ? -Infinity : Number(yearFrom);
    const to = yearTo === ANY ? Infinity : Number(yearTo);
    return matching.filter((project) => referenceYear(project) >= from && referenceYear(project) <= to);
  }, [matching, yearFrom, yearTo]);

  const rows = React.useMemo(() => summarizeByCategory(filtered, certificates), [filtered, certificates]);
  const pending = React.useMemo(() => pendingCertificates(filtered, certificates), [filtered, certificates]);
  const incomplete = React.useMemo(
    () => filtered.map((project) => ({ project, reasons: incompleteReasons(project) })).filter(({ reasons }) => reasons.length > 0),
    [filtered]
  );
  const completed = rows.reduce((sum, row) => sum + row.completed, 0);
  const certified = rows.reduce((sum, row) => sum + row.certified, 0);

  const handleExport = () => {
    const url = URL.createObjectURL(new Blob([toCsv(filtered, certificates)], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = `requisiti-gara-${format(new Date(), "yyyy-MM-dd")}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (!isInitialized || !certificatesReady) {
    return (
      <div className="space-y-6 p-4 md:p-6">
        <Skeleton className="h-8 w-64" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[...Array(4)].map((_, i) => <Skeleton key={i} className="h-24" />)}
        </div>
        <Skeleton className="h-80" />
      </div>
    );
  }

  const tiles = [
    { label: "Lavori completati", value: formatAmount(completed), detail: `${filtered.filter((p) => p.status === "Completato").length} progetti` },
    { label: "Di cui certificati", value: formatAmount(certified), detail: completed > 0 ? `${Math.round((certified / completed) * 100)}% dell'importo` : "–" },
    { label: "Certificati da ottenere", value: String(pending.length), detail: `${pending.filter((p) => certificates.get(p.id)?.status === "richiesto").length} già richiesti` },
    { label: "Dati incompleti", value: String(incomplete.length), detail: "categoria o importo lavori da sistemare" },
  ];

  return (
    <div className="flex h-full min-w-0 flex-col">
      <header className="flex flex-wrap items-center justify-between gap-2 border-b p-4">
        <h2 className="font-headline text-2xl font-bold">Requisiti di gara</h2>
        <Button variant="outline" onClick={handleExport} disabled={filtered.length === 0 || error !== null}>
          <Download className="mr-2 h-4 w-4" />
          Esporta CSV
        </Button>
      </header>

      <main className="min-w-0 flex-1 space-y-6 p-4 md:p-6">
        {error && (
          <Alert variant="destructive">
            <AlertTriangle className="h-4 w-4" />
            <AlertTitle>Certificati non disponibili</AlertTitle>
            <AlertDescription>
              {error === "permission"
                ? "Pubblica le regole aggiornate (firestore.rules) in Firebase Console → Firestore Database → Regole, poi ricarica la pagina. Fino ad allora tutti i certificati risultano mancanti."
                : "Errore di connessione: ricarica la pagina. I certificati mostrati potrebbero non essere aggiornati."}
            </AlertDescription>
          </Alert>
        )}

        <Tabs value={tab} onValueChange={setTab} className="space-y-6">
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="riepilogo">Categorie</TabsTrigger>
            <TabsTrigger value="certificati">Certificati</TabsTrigger>
            <TabsTrigger value={TENDER_TAB}>Verifica bando</TabsTrigger>
          </TabsList>

          <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
            <FilterSelect label="Prestazione" anyLabel="Tutte le prestazioni" value={service} onChange={setService} options={SERVICE_KIND_LABELS} />
            <FilterSelect label="Classificazione" anyLabel="Tutte le classificazioni" value={classification} onChange={setClassification} options={options.classifications} />
            {tab !== TENDER_TAB && (
              <>
                <FilterSelect label="Dall'anno" anyLabel="Dall'anno: tutti" prefix="Dal " value={yearFrom} onChange={setYearFrom} options={options.years.map(String)} />
                <FilterSelect label="All'anno" anyLabel="All'anno: tutti" prefix="Al " value={yearTo} onChange={setYearTo} options={options.years.map(String)} />
              </>
            )}
          </div>

          {tab !== TENDER_TAB && (
            <dl className="grid grid-cols-2 gap-4 lg:grid-cols-4">
              {tiles.map((tile) => (
                <div key={tile.label} className="rounded-lg border bg-card p-4">
                  <dt className="text-sm text-muted-foreground">{tile.label}</dt>
                  <dd className="mt-1 text-xl font-semibold md:text-2xl">{tile.value}</dd>
                  <dd className="text-xs text-muted-foreground">{tile.detail}</dd>
                </div>
              ))}
            </dl>
          )}

          <TabsContent value="riepilogo" className="space-y-6">
            <CategorySummary
              rows={rows}
              projectCount={filtered.length}
              certificates={certificates}
              onEditProject={setEditingProject}
              onEditCertificate={setCertificateProject}
            />
            {incomplete.length > 0 && (
              <section className="rounded-lg border bg-card">
                <h3 className="border-b p-4 font-semibold">Dati da completare</h3>
                <ul className="divide-y">
                  {incomplete.map(({ project, reasons }) => (
                    <li key={project.id} className="flex items-center justify-between gap-4 px-4 py-3 text-sm">
                      <div className="min-w-0">
                        <p className="font-medium">{project.name}</p>
                        <p className="text-muted-foreground">{reasons.join(", ")}</p>
                      </div>
                      <Button variant="outline" size="sm" onClick={() => setEditingProject(project)}>Completa</Button>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </TabsContent>
          <TabsContent value="certificati">
            <CertificateList projects={filtered} certificates={certificates} onEdit={setCertificateProject} />
          </TabsContent>
          {/* Kept mounted, so the requirements typed in are not lost when changing tab. */}
          <TabsContent value={TENDER_TAB} forceMount className="data-[state=inactive]:hidden">
            <TenderCheck projects={matching} certificates={certificates} />
          </TabsContent>
        </Tabs>
      </main>

      <Dialog open={editingProject !== null} onOpenChange={(isOpen) => !isOpen && setEditingProject(null)}>
        <DialogContent className="sm:max-w-4xl">
          <DialogHeader>
            <DialogTitle className="font-headline">Modifica Progetto</DialogTitle>
            <DialogDescription>Categorie e importi aggiornano subito i requisiti.</DialogDescription>
          </DialogHeader>
          {editingProject && (
            <ProjectForm
              onAddProject={addProject}
              onUpdateProject={updateProject}
              projectToEdit={editingProject}
              typologySuggestions={options.typologies}
              onClose={() => setEditingProject(null)}
            />
          )}
        </DialogContent>
      </Dialog>

      {certificateProject && (
        <CertificateDialog
          key={certificateProject.id}
          project={certificateProject}
          certificate={certificates.get(certificateProject.id)}
          onSave={saveCertificate}
          onClose={() => setCertificateProject(null)}
        />
      )}
    </div>
  );
}

interface FilterSelectProps {
  label: string;
  anyLabel: string;
  prefix?: string;
  value: string;
  onChange: (value: string) => void;
  options: string[];
}

function FilterSelect({ label, anyLabel, prefix = "", value, onChange, options }: FilterSelectProps) {
  return (
    <Select value={value} onValueChange={onChange}>
      <SelectTrigger aria-label={label}><SelectValue /></SelectTrigger>
      <SelectContent>
        <SelectItem value={ANY}>{anyLabel}</SelectItem>
        {options.map((option) => <SelectItem key={option} value={option}>{prefix}{option}</SelectItem>)}
      </SelectContent>
    </Select>
  );
}
