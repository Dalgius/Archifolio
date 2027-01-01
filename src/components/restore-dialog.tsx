'use client';

import * as React from 'react';
import { format } from 'date-fns';
import { Loader2 } from 'lucide-react';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useToast } from '@/hooks/use-toast';
import { BackupFileError, type BackupFile, type RestoreEntry, type RestorePlan } from '@/lib/restore';
import { prepareRestore, runRestore } from '@/lib/restore-backup';

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

function EntryList({ entries }: { entries: RestoreEntry[] }) {
  return (
    <ul className="max-h-32 list-disc overflow-y-auto rounded-md border py-2 pl-7 pr-3 text-xs text-muted-foreground">
      {entries.map(({ id, name }) => <li key={id}>{name}</li>)}
    </ul>
  );
}

// Choose a backup, see what would change, confirm. Nothing is written before the confirmation.
export function RestoreDialog({ onClose }: { onClose: () => void }) {
  const { toast } = useToast();
  const [isReading, setIsReading] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState<{ backup: BackupFile; plan: RestorePlan } | null>(null);
  const [overwrite, setOverwrite] = React.useState(false);
  const [done, setDone] = React.useState<number | null>(null); // Not null while restoring

  const isRestoring = done !== null;
  const plan = ready?.plan;
  const entries = plan ? [...plan.missing, ...(overwrite ? plan.changed : [])] : [];

  const handleFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    setReady(null);
    setError(null);
    setOverwrite(false);
    if (!file) return;
    setIsReading(true);
    try {
      setReady(await prepareRestore(file));
    } catch (e) {
      console.error('Error reading the backup:', e);
      setError(e instanceof BackupFileError ? e.message : 'Impossibile leggere i dati online. Controlla la connessione e riprova.');
    } finally {
      setIsReading(false);
    }
  };

  const handleRestore = async () => {
    if (!ready) return;
    let restored = 0;
    setDone(0);
    setError(null);
    try {
      await runRestore(ready.backup, entries, overwrite && ready.plan.changed.length > 0, (n) => {
        restored = n;
        setDone(n);
      });
      toast({ title: 'Ripristino completato.', description: `${count(restored, 'progetto ripristinato', 'progetti ripristinati')}.` });
      onClose();
    } catch (e) {
      console.error('Error restoring the backup:', e);
      setError(restored > 0
        ? `Ripristino interrotto: ${restored} di ${entries.length} progetti ripristinati. Seleziona di nuovo il file per completarlo.`
        : 'Ripristino non riuscito: nessun progetto è stato modificato. Controlla la connessione e riprova.');
      // The comparison is out of date.
      setReady(null);
    } finally {
      setDone(null);
    }
  };

  return (
    <Dialog open onOpenChange={(open) => { if (!open && !isRestoring) onClose(); }}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle className="font-headline">Ripristina da backup</DialogTitle>
          <DialogDescription>Scegli il file ZIP del backup, senza estrarlo. Prima di scrivere vedrai che cosa cambia.</DialogDescription>
        </DialogHeader>

        <div className="space-y-4 text-sm">
          <div className="space-y-2">
            <Label htmlFor="backup-file">File di backup</Label>
            <Input id="backup-file" type="file" accept=".zip,application/zip" onChange={handleFile} disabled={isReading || isRestoring} />
          </div>

          {isReading && (
            <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" />Confronto con i dati online...</p>
          )}
          {error && <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>}

          {ready && plan && (
            <div className="space-y-4">
              <p>
                Backup del <strong>{format(ready.backup.createdAt, 'dd/MM/yyyy HH:mm')}</strong>, con{' '}
                {count(Object.keys(ready.backup.projects).length, 'progetto', 'progetti')}.
              </p>

              {plan.missing.length > 0 && (
                <div className="space-y-2">
                  <p><strong>{count(plan.missing.length, 'progetto mancante', 'progetti mancanti')}</strong> da ricreare, con immagine e certificato:</p>
                  <EntryList entries={plan.missing} />
                </div>
              )}

              {plan.changed.length > 0 && (
                <div className="space-y-2">
                  <p><strong>{count(plan.changed.length, 'progetto è diverso', 'progetti sono diversi')}</strong> dal backup:</p>
                  <EntryList entries={plan.changed} />
                  <div className="flex items-start gap-2">
                    <Checkbox id="overwrite" className="mt-0.5" checked={overwrite} disabled={isRestoring} onCheckedChange={(checked) => setOverwrite(checked === true)} />
                    <Label htmlFor="overwrite" className="font-normal leading-snug">
                      Riporta anche questi alla versione del backup. Le modifiche successive, visibilità sul sito compresa, vanno perse:
                      prima viene scaricato un backup della situazione attuale.
                    </Label>
                  </div>
                </div>
              )}

              {plan.missing.length + plan.changed.length === 0 && <p>I dati online corrispondono già al backup: non c&apos;è nulla da ripristinare.</p>}

              <p className="text-muted-foreground">
                {plan.unchanged > 0 && `${count(plan.unchanged, 'progetto è già uguale', 'progetti sono già uguali')}. `}
                {plan.onlyOnline > 0 && `${count(plan.onlyOnline, 'progetto non è nel backup e resta', 'progetti non sono nel backup e restano')} come ora.`}
              </p>
            </div>
          )}
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={isRestoring}>{ready && entries.length === 0 ? 'Chiudi' : 'Annulla'}</Button>
          <Button onClick={handleRestore} disabled={entries.length === 0 || isRestoring}>
            {isRestoring && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {isRestoring ? `Ripristino ${done} di ${entries.length}...` : entries.length > 0 ? `Ripristina ${count(entries.length, 'progetto', 'progetti')}` : 'Ripristina'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
