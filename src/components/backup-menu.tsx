'use client';

import * as React from 'react';
import dynamic from 'next/dynamic';
import { format } from 'date-fns';
import { Archive, Download, Loader2, Upload } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useToast } from '@/hooks/use-toast';
import { isBackupDue } from '@/lib/backup';

const RestoreDialog = dynamic(() => import('./restore-dialog').then((module) => module.RestoreDialog), { ssr: false });

// Remembered per browser; storage can be unavailable (private mode).
const STORAGE_KEY = 'gdastudio.lastBackup';

const readLastBackup = () => {
  try {
    const date = new Date(window.localStorage.getItem(STORAGE_KEY) ?? '');
    return Number.isNaN(date.getTime()) ? null : date;
  } catch {
    return null;
  }
};

const count = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

// Downloads all the data in one file, or restores it. A dot reminds to do a backup when the last one is old.
export function BackupMenu({ hasProjects }: { hasProjects: boolean }) {
  const { toast } = useToast();
  const [isRunning, setIsRunning] = React.useState(false);
  const [restoreOpen, setRestoreOpen] = React.useState(false);
  const [lastBackup, setLastBackup] = React.useState<Date | null>(null);
  React.useEffect(() => setLastBackup(readLastBackup()), []);

  const isDue = hasProjects && isBackupDue(lastBackup, new Date());
  const lastLabel = lastBackup ? `Ultimo da questo browser: ${format(lastBackup, 'dd/MM/yyyy')}` : 'Mai eseguito da questo browser';

  const handleDownload = async () => {
    setIsRunning(true);
    try {
      const { downloadBackup } = await import('@/lib/download-backup');
      const { projects, images, missingImages } = await downloadBackup();
      const now = new Date();
      setLastBackup(now);
      try {
        window.localStorage.setItem(STORAGE_KEY, now.toISOString());
      } catch {
        // Not remembered: the reminder stays on.
      }
      const summary = `${count(projects, 'progetto', 'progetti')}, ${count(images, 'immagine', 'immagini')}.`;
      if (missingImages.length > 0) {
        toast({
          variant: 'destructive',
          title: 'Backup scaricato, ma mancano alcune immagini',
          description: `${summary} Senza immagine: ${missingImages.join(', ')}.`,
        });
      } else {
        toast({ title: 'Backup scaricato.', description: `${summary} Conservane una copia fuori da questo PC.` });
      }
    } catch (error) {
      console.error('Error creating the backup:', error);
      toast({
        variant: 'destructive',
        title: 'Backup non riuscito',
        description: 'Nessun file scaricato. Controlla la connessione e che le regole Firestore siano pubblicate.',
      });
    } finally {
      setIsRunning(false);
    }
  };

  return (
    <>
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button variant="outline" size="icon" className="relative" disabled={isRunning}>
                {isRunning ? <Loader2 className="h-4 w-4 animate-spin" /> : <Archive className="h-4 w-4" />}
                {isDue && !isRunning && <span className="absolute -right-1 -top-1 h-2.5 w-2.5 rounded-full bg-amber-500" aria-hidden />}
                <span className="sr-only">Backup{isDue && ' (da fare)'}</span>
              </Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Backup</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">{lastLabel}</DropdownMenuLabel>
          <DropdownMenuSeparator />
          <DropdownMenuItem onClick={handleDownload} disabled={!hasProjects}>
            <Download className="mr-2 h-4 w-4" />
            Scarica backup completo
          </DropdownMenuItem>
          <DropdownMenuItem onClick={() => setRestoreOpen(true)}>
            <Upload className="mr-2 h-4 w-4" />
            Ripristina da backup...
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {restoreOpen && <RestoreDialog onClose={() => setRestoreOpen(false)} />}
    </>
  );
}
