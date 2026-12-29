import type { Project } from '@/types';

// Used by the public pages: keep this file free of Firebase imports, or the whole
// SDK ends up in the JavaScript sent to every visitor.

// Public URL served by src/app/images/[id]/[version]/route.ts. The version changes
// whenever a new image is uploaded, so the URL can be cached forever.
export const projectImageUrl = (project: Pick<Project, 'id' | 'imageVersion'>) =>
  project.imageVersion ? `/images/${project.id}/${project.imageVersion}` : null;
