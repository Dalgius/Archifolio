"use client";

import { ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { CategoryAmount, CertificateStatus } from "@/types";
import { amountText, isWebUrl, type CertificateDraft } from "@/lib/certificate-draft";
import { formatAmount } from "@/lib/project-format";

interface CertificateFieldsProps {
  draft: CertificateDraft;
  shares: CategoryAmount[];
  error: string;
  onChange: (draft: CertificateDraft) => void;
}

// "Certificato" section of the project form.
export function CertificateFields({ draft, shares, error, onChange }: CertificateFieldsProps) {
  const update = (patch: Partial<CertificateDraft>) => onChange({ ...draft, ...patch });
  const url = draft.url.trim();

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2">
          <Label htmlFor="certificate-status">Stato</Label>
          <Select value={draft.status} onValueChange={(status) => update({ status: status as CertificateStatus })}>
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
          <Input id="certificate-request" type="date" value={draft.requestDate} onChange={(e) => update({ requestDate: e.target.value })} />
        </div>
      </div>

      {draft.status === "ottenuto" && (
        <>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="certificate-issue">Data certificato</Label>
              <Input id="certificate-issue" type="date" value={draft.issueDate} onChange={(e) => update({ issueDate: e.target.value })} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="certificate-protocol">Protocollo</Label>
              <Input id="certificate-protocol" value={draft.protocol} onChange={(e) => update({ protocol: e.target.value })} />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="certificate-url">Link al certificato</Label>
            <div className="flex gap-2">
              <Input id="certificate-url" inputMode="url" placeholder="https://drive.google.com/..." value={draft.url} onChange={(e) => update({ url: e.target.value })} />
              {isWebUrl(url) && (
                <Button variant="outline" size="icon" className="shrink-0" asChild>
                  <a href={url} target="_blank" rel="noopener noreferrer">
                    <ExternalLink className="h-4 w-4" />
                    <span className="sr-only">Apri il certificato</span>
                  </a>
                </Button>
              )}
            </div>
            <p className="text-sm text-muted-foreground">
              Il file resta nel tuo archivio (es. Google Drive): qui si salva solo il collegamento.
            </p>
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
                  value={amountText(draft, share)}
                  onChange={(e) => update({ edited: { ...draft.edited, [share.code]: e.target.value } })}
                />
              </div>
            ))}
          </fieldset>
        </>
      )}

      <div className="space-y-2">
        <Label htmlFor="certificate-notes">Note</Label>
        <Textarea id="certificate-notes" rows={2} value={draft.notes} onChange={(e) => update({ notes: e.target.value })} />
      </div>
      {error && <p role="alert" className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
}
