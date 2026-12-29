"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { Certificate, CertificateStatus, Project } from "@/types";
import { useToast } from "@/hooks/use-toast";
import { formatAmount } from "@/lib/project-format";
import { parseAmount, projectShares } from "@/lib/tender";
import { normalizeCategory } from "@/lib/work-categories";

interface CertificateDialogProps {
  project: Project;
  certificate: Certificate | undefined;
  onSave: (projectId: string, certificate: Certificate) => Promise<void>;
  onClose: () => void;
}

const toText = (amount: number) => String(amount).replace(".", ",");

const isWebUrl = (url: string) => /^https?:\/\/\S+$/i.test(url);

// Mounted only while open (keyed by project), so its state always starts from the saved data.
export function CertificateDialog({ project, certificate, onSave, onClose }: CertificateDialogProps) {
  const { toast } = useToast();
  const shares = projectShares(project);
  const [form, setForm] = React.useState({
    status: certificate?.status ?? ("mancante" as CertificateStatus),
    requestDate: certificate?.requestDate ?? "",
    issueDate: certificate?.issueDate ?? "",
    protocol: certificate?.protocol ?? "",
    url: certificate?.url ?? "",
    notes: certificate?.notes ?? "",
  });
  // Until a certificate is obtained, propose the amounts of the project.
  const [amounts, setAmounts] = React.useState<string[]>(() => shares.map((share) => toText(
    certificate?.status === "ottenuto"
      ? certificate.amounts.find(({ code }) => normalizeCategory(code) === share.code)?.amount ?? 0
      : share.amount
  )));
  const [error, setError] = React.useState("");
  const [isSaving, setIsSaving] = React.useState(false);
  const update = (patch: Partial<typeof form>) => {
    setError("");
    setForm((previous) => ({ ...previous, ...patch }));
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const url = form.url.trim();
    const parsed = shares.map((share, index) => ({ code: share.code, amount: parseAmount(amounts[index]) }));
    if (url && !isWebUrl(url)) return setError("Il link deve iniziare con http:// o https://");
    if (form.status === "ottenuto" && parsed.some(({ amount }) => !(amount >= 0))) {
      return setError("Gli importi certificati devono essere numeri positivi.");
    }
    setError("");
    setIsSaving(true);
    try {
      await onSave(project.id, {
        ...form, url, protocol: form.protocol.trim(), notes: form.notes.trim(),
        amounts: form.status === "ottenuto" ? parsed : [],
      });
      toast({ title: "Certificato aggiornato." });
      onClose();
    } catch (saveError) {
      console.error("Error saving certificate:", saveError);
      setError("Salvataggio non riuscito. Verifica la connessione e le regole Firestore.");
      setIsSaving(false);
    }
  };

  return (
    <Dialog open onOpenChange={(isOpen) => !isOpen && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle className="font-headline">Certificato</DialogTitle>
          <DialogDescription>{project.name} · {project.client}</DialogDescription>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="certificate-status">Stato</Label>
              <Select value={form.status} onValueChange={(status) => update({ status: status as CertificateStatus })}>
                <SelectTrigger id="certificate-status"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="mancante">Mancante</SelectItem>
                  <SelectItem value="richiesto">Richiesto</SelectItem>
                  <SelectItem value="ottenuto">Ottenuto</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label htmlFor="certificate-request">Data richiesta</Label>
              <Input id="certificate-request" type="date" value={form.requestDate} onChange={(e) => update({ requestDate: e.target.value })} />
            </div>
          </div>

          {form.status === "ottenuto" && (
            <>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <Label htmlFor="certificate-issue">Data certificato</Label>
                  <Input id="certificate-issue" type="date" value={form.issueDate} onChange={(e) => update({ issueDate: e.target.value })} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="certificate-protocol">Protocollo</Label>
                  <Input id="certificate-protocol" value={form.protocol} onChange={(e) => update({ protocol: e.target.value })} />
                </div>
              </div>
              <fieldset className="space-y-2">
                <legend className="text-sm font-medium">Importi certificati (€)</legend>
                {shares.map((share, index) => (
                  <div key={share.code} className="grid grid-cols-2 items-center gap-4">
                    <Label htmlFor={`certificate-amount-${index}`} className="font-normal">
                      {share.code} {share.amount > 0 && <span className="text-muted-foreground">su {formatAmount(share.amount)}</span>}
                    </Label>
                    <Input
                      id={`certificate-amount-${index}`}
                      inputMode="decimal"
                      className="text-right tabular-nums"
                      value={amounts[index]}
                      onChange={(e) => setAmounts(amounts.map((amount, i) => (i === index ? e.target.value : amount)))}
                    />
                  </div>
                ))}
              </fieldset>
              <div className="space-y-2">
                <Label htmlFor="certificate-url">Link al file</Label>
                <Input id="certificate-url" placeholder="https://drive.google.com/..." value={form.url} onChange={(e) => update({ url: e.target.value })} />
              </div>
            </>
          )}

          <div className="space-y-2">
            <Label htmlFor="certificate-notes">Note</Label>
            <Textarea id="certificate-notes" rows={2} value={form.notes} onChange={(e) => update({ notes: e.target.value })} />
          </div>
          {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
          <DialogFooter>
            <Button type="button" variant="outline" onClick={onClose}>Annulla</Button>
            <Button type="submit" disabled={isSaving}>{isSaving ? "Salvataggio..." : "Salva"}</Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
