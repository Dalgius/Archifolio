'use client';

import * as React from 'react';
import Image from 'next/image';
import type { Project } from '@/types';
import { useProjectImageData } from '@/hooks/use-project-image';
import { ImagePlaceholder } from './project-image';

interface AdminProjectImageProps {
  project: Pick<Project, 'id' | 'name' | 'imageVersion'>;
  // Small copy, loaded only when it gets close to the visible area.
  thumbnail?: boolean;
}

// Fills its (relatively positioned) parent with the project image, read straight from Firestore
// (signed in): it also works for private projects and for images saved a moment ago.
export function AdminProjectImage({ project, thumbnail = false }: AdminProjectImageProps) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [isNear, setIsNear] = React.useState(!thumbnail);

  React.useEffect(() => {
    if (isNear || !ref.current) return;
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) setIsNear(true);
    }, { rootMargin: '300px' });
    observer.observe(ref.current);
    return () => observer.disconnect();
  }, [isNear]);

  const src = useProjectImageData(isNear ? project.id : null, project.imageVersion, thumbnail);

  return (
    <div ref={ref} className="absolute inset-0">
      {src ? <Image src={src} alt={project.name} fill className="object-cover" unoptimized /> : <ImagePlaceholder />}
    </div>
  );
}
