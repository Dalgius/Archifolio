
"use client";

import { Eye, EyeOff, MoreVertical, Star, Trash2 } from "lucide-react";
import type { Certificate, Project } from "@/types";
import { format, parseISO } from 'date-fns';
import { formatExactAmount, formatShortDate } from '@/lib/project-format';
import {
  Card,
  CardContent,
} from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Badge } from "@/components/ui/badge";
import { Button } from "./ui/button";
import { AdminProjectImage } from "./admin-project-image";
import { CertificateStatusLabel } from "./tender/certificate-status";
import { isCertificateIncomplete } from "@/lib/tender";
import { cn } from "@/lib/utils";


interface ProjectCardProps {
  project: Project;
  // undefined: none saved; null: not available (loading or error).
  certificate: Certificate | undefined | null;
  onEdit?: (project: Project) => void;
  onDelete?: (project: Project) => void;
  onToggleVisibility?: (project: Project) => void;
  onToggleFavorite?: (project: Project) => void;
}

export function ProjectCard({ project, certificate, onEdit, onDelete, onToggleVisibility, onToggleFavorite }: ProjectCardProps) {
  const startDateFormatted = format(parseISO(project.startDate), 'dd/MM/yyyy');
  // Only completed projects have a real end date.
  const endDateFormatted = project.status === "Completato" ? formatShortDate(project.endDate) : "";

  return (
    <Card className="relative overflow-hidden hover:shadow-md focus-within:ring-2 focus-within:ring-ring transition-all duration-300 ease-in-out h-full flex flex-col group">
      <div className="relative h-32">
        <AdminProjectImage project={project} thumbnail />
        {!project.isPublic && (
          <Badge variant="secondary" className="absolute top-2 left-2 gap-1 bg-black/60 text-white hover:bg-black/60">
            <EyeOff className="h-3 w-3" />
            Privato
          </Badge>
        )}
        {/* Above the title button, which covers the whole card. */}
        <div className="absolute top-2 right-2 z-10">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="secondary" size="icon" className="h-8 w-8 bg-black/50 hover:bg-black/75 text-white">
                <MoreVertical className="h-4 w-4" />
                <span className="sr-only">Altre azioni per {project.name}</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              {onToggleVisibility && (
                <DropdownMenuItem onClick={() => onToggleVisibility(project)}>
                  {project.isPublic ? <EyeOff className="mr-2 h-4 w-4" /> : <Eye className="mr-2 h-4 w-4" />}
                  <span>{project.isPublic ? "Rendi privato" : "Rendi pubblico"}</span>
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onClick={() => onDelete?.(project)} className="text-destructive focus:text-destructive">
                <Trash2 className="mr-2 h-4 w-4" />
                <span>Elimina</span>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        {onToggleFavorite && (
          <Button
            variant="secondary"
            size="icon"
            aria-pressed={Boolean(project.isFavorite)}
            title={project.isFavorite ? "Togli dai preferiti" : "Aggiungi ai preferiti"}
            onClick={() => onToggleFavorite(project)}
            className="absolute bottom-2 right-2 z-10 h-8 w-8 bg-black/50 text-white hover:bg-black/75"
          >
            <Star className={cn("h-4 w-4", project.isFavorite && "fill-amber-400 text-amber-400")} />
            <span className="sr-only">Preferito: {project.name}</span>
          </Button>
        )}
      </div>
      <CardContent className="p-3 flex-grow flex flex-col">
          <h3 className="text-xs font-bold leading-tight mb-1">
            <button
              type="button"
              onClick={() => onEdit?.(project)}
              aria-label={`Modifica ${project.name}`}
              title={project.name}
              className="block w-full truncate text-left uppercase focus-visible:outline-none after:absolute after:inset-0"
            >
              {/* The ::after covers the card: a click anywhere opens the project. */}
              {project.name}
            </button>
          </h3>
          <p className="text-sm font-semibold text-muted-foreground mb-2">{project.location}</p>
          <div className="space-y-1 text-xs text-muted-foreground/80 flex-grow mt-auto">
              <p><strong className="font-medium text-muted-foreground">Committente:</strong> {project.client}</p>
              <p className="flex flex-wrap gap-x-3">
                <span><strong className="font-medium text-muted-foreground">Inizio:</strong> {startDateFormatted}</span>
                {endDateFormatted && (
                  <span><strong className="font-medium text-muted-foreground">Fine:</strong> {endDateFormatted}</span>
                )}
              </p>
              <p><strong className="font-medium text-muted-foreground">Costo complessivo:</strong> {formatExactAmount(project.amount)}</p>
              <p><strong className="font-medium text-muted-foreground">Importo lavori:</strong> {project.worksAmount ? formatExactAmount(project.worksAmount) : "da indicare"}</p>
              <p><strong className="font-medium text-muted-foreground">Prestazione:</strong> {project.service}</p>
              <p><strong className="font-medium text-muted-foreground">Categorie:</strong> {project.category || "–"}</p>
              {project.status === "Completato" && certificate !== null && (
                <p className="flex flex-wrap items-center gap-x-1">
                  <strong className="font-medium text-muted-foreground">Certificato:</strong>
                  <CertificateStatusLabel
                    status={certificate?.status ?? "mancante"}
                    isPartial={isCertificateIncomplete(project, certificate)}
                  />
                </p>
              )}
          </div>
      </CardContent>
    </Card>
  );
}
