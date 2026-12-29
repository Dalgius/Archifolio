"use client";

import dynamic from "next/dynamic";
import { Loader2 } from "lucide-react";

// The form (validation, calendar, image compression) is loaded when its dialog opens.
export const ProjectForm = dynamic(
  () => import("./project-form").then((module) => module.ProjectForm),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-96 items-center justify-center">
        <Loader2 className="h-8 w-8 animate-spin text-muted-foreground" />
      </div>
    ),
  },
);
