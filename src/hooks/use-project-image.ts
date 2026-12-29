'use client';

import * as React from 'react';
import { fetchProjectImageData, fetchProjectThumbnail } from '@/lib/project-images';

// Admin hook: loads a project's image (or its thumbnail) as a data URL straight from Firestore.
export function useProjectImageData(projectId: string | null, imageVersion: number | null, thumbnail = false) {
  const [data, setData] = React.useState<string | null>(null);

  React.useEffect(() => {
    setData(null);
    if (!projectId || !imageVersion) return;

    let cancelled = false;
    (thumbnail ? fetchProjectThumbnail(projectId, imageVersion) : fetchProjectImageData(projectId))
      .then((result) => { if (!cancelled) setData(result); })
      .catch((error) => console.error(`Error loading image for project ${projectId}:`, error));
    return () => { cancelled = true; };
  }, [projectId, imageVersion, thumbnail]);

  return data;
}
