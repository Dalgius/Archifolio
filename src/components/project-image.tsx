import Image from 'next/image';
import type { Project } from '@/types';
import { cn } from '@/lib/utils';
import { projectImageUrl } from '@/lib/project-image-url';
import { GDAStudioLogo } from './icons';

interface ProjectImageProps {
  project: Pick<Project, 'id' | 'name' | 'imageVersion'>;
  sizes: string;
  className?: string;
  priority?: boolean;
}

export function ImagePlaceholder({ className }: { className?: string }) {
  return (
    <div className={cn('absolute inset-0 flex items-center justify-center bg-muted', className)}>
      <GDAStudioLogo className="w-1/4 max-w-16 opacity-20" />
    </div>
  );
}

// Public site: fills its (relatively positioned) parent with the image of a public project.
// The admin uses AdminProjectImage, which needs the Firebase SDK.
export function ProjectImage({ project, sizes, className, priority = false }: ProjectImageProps) {
  const src = projectImageUrl(project);

  if (!src) {
    return <ImagePlaceholder />;
  }

  return (
    <Image
      src={src}
      alt={project.name}
      fill
      sizes={sizes}
      className={cn('object-cover', className)}
      priority={priority}
    />
  );
}
