'use client';

import { collection, doc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import type { Project } from '@/types';

// Invented projects, to see how the site and the tender requirements work: to be deleted afterwards.
const sampleProjects: Omit<Project, 'id'>[] = [
  {
    name: 'ESEMPIO - RESTAURO DI UNA CHIESA',
    imageVersion: null,
    location: 'Comune di esempio',
    startDate: '2022-03-01',
    endDate: '2023-10-31',
    classification: 'Enti pubblici',
    category: 'E.22, S.04',
    categories: [{ code: 'E.22', amount: 300000 }, { code: 'S.04', amount: 120000 }],
    worksAmount: 420000,
    typology: 'Chiesa',
    intervention: 'Restauro',
    client: 'Committente di esempio',
    service: 'Progetto Esecutivo e D.L.',
    amount: 560000,
    status: 'Completato',
    works: ['Consolidamento delle murature', 'Rifacimento della copertura'],
    description: 'Progetto inventato, con due categorie di opere.',
    isPublic: true,
  },
  {
    name: 'ESEMPIO - MANUTENZIONE DI UNA SCUOLA',
    imageVersion: null,
    location: 'Comune di esempio',
    startDate: '2025-02-01',
    endDate: '2026-12-31',
    classification: 'Enti pubblici',
    category: 'E.20',
    categories: [{ code: 'E.20', amount: 250000 }],
    worksAmount: 250000,
    typology: 'Scuola',
    intervention: 'Ristrutturazione',
    client: 'Committente di esempio',
    service: 'Progetto Esecutivo, D.L., C.S.E.',
    amount: 330000,
    status: 'In Corso',
    works: ['Sostituzione degli infissi'],
    description: 'Progetto inventato, ancora in corso: non conta nei requisiti di gara.',
    isPublic: true,
  },
  {
    name: 'ESEMPIO - INTERNI DI UN APPARTAMENTO',
    imageVersion: null,
    location: 'Comune di esempio',
    startDate: '2024-01-15',
    endDate: '2024-06-30',
    classification: 'Privati',
    category: 'E.06',
    categories: [{ code: 'E.06', amount: 60000 }],
    worksAmount: 60000,
    typology: 'Residenziale',
    intervention: 'Interni',
    client: 'Committente di esempio',
    service: 'Progetto Esecutivo e D.L.',
    amount: 75000,
    status: 'Completato',
    works: [],
    description: 'Progetto inventato e privato: si vede solo in /admin.',
    isPublic: false,
  },
];

export async function seedProjects() {
  const batch = writeBatch(db);
  sampleProjects.forEach((project) => batch.set(doc(collection(db, 'projects')), project));
  // Errors reach the admin page, which shows a toast.
  await batch.commit();
}
