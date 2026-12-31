// Everything about the studio shown on the site and in the PDFs. To use this site for another studio
// edit this file and the admin UID in firestore.rules: see docs/guida-nuovo-studio.md.

// Name used in the browser tab, on Google, in social previews and in the exported PDFs.
export const SITE_NAME = 'GDAStudio';

// Description of the home page on Google and in social previews.
export const SITE_DESCRIPTION = 'Portfolio dei progetti di architettura di GDAStudio.';

// The logo is a dark square with two lines of text, on the site and in the PDFs.
// Best with 2-4 initials and a short second line; longer texts are shrunk to fit.
export const LOGO = {
  initials: 'GDA',
  caption: 'STUDIO',
};

// Studio details shown on the public site (Contatti section and footer).
// Set a field to '' (or remove a link) to hide it.
export const STUDIO = {
  name: 'GDA Studio',
  // Shown next to the logo in the header.
  owner: 'Giuseppe D’Alessio',
  profession: 'Architetto',
  email: 'arch.giuseppe.dalessio@gmail.com',
  phone: '',
  address: 'Via Bachelet 3',
  city: 'Isernia',
  links: [
    { label: 'LinkedIn', url: 'https://www.linkedin.com/in/giuseppe-d-alessio' },
  ] as { label: string; url: string }[],
};

// Absolute site URL for metadata, sitemap and robots: not to be edited. Netlify sets URL automatically;
// NEXT_PUBLIC_SITE_URL overrides it (e.g. with a custom domain).
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || process.env.URL || 'http://localhost:9002').replace(/\/$/, '');
