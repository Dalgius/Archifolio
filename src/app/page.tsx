import PublicLayout from '@/components/public-layout';
import { ProjectIndex } from '@/components/project-index';
import { ContactSection } from '@/components/contact-section';
import { getPublicProjects } from '@/lib/public-data';

// Admin changes refresh the page right away (/api/revalidate); this is the fallback, in seconds.
export const revalidate = 600;

export default async function PortfolioPage() {
  const projects = await getPublicProjects();
  return (
    <PublicLayout>
      <ProjectIndex projects={projects} />
      <ContactSection />
    </PublicLayout>
  );
}
