
'use client';

import * as React from 'react';
import {
  collection, deleteDoc, deleteField, doc, onSnapshot, updateDoc, writeBatch,
  type QueryDocumentSnapshot, type WriteBatch,
} from 'firebase/firestore';
import type { Certificate, Project, ProjectFields } from '@/types';
import { db } from '@/lib/firebase';
import { createThumbnail, projectImageRef, projectThumbnailRef } from '@/lib/project-images';
import { refreshPublicSite } from '@/lib/refresh-public-site';
import { CERTIFICATES_COLLECTION } from './use-certificates';
import { useToast } from './use-toast';

const sortByStartDateDesc = (a: Project, b: Project) =>
  new Date(b.startDate).getTime() - new Date(a.startDate).getTime();

// Older documents kept the image (base64 data URL or placeholder URL) in an `image` field.
const toProject = (snapshot: QueryDocumentSnapshot): Project => {
  const { image: _legacyImage, ...data } = snapshot.data();
  return { id: snapshot.id, ...data, imageVersion: data.imageVersion ?? null } as Project;
};

// Moves legacy `image` fields into projectImages/{id}, one batch per project
// (each image can be close to Firestore's 1 MB document limit).
async function migrateLegacyImage(snapshot: QueryDocumentSnapshot) {
  const image = snapshot.data().image as string;
  const batch = writeBatch(db);
  if (image.startsWith('data:image/')) {
    batch.set(projectImageRef(snapshot.id), { data: image });
    batch.update(snapshot.ref, { image: deleteField(), imageVersion: Date.now() });
  } else {
    batch.update(snapshot.ref, { image: deleteField(), imageVersion: null });
  }
  await batch.commit();
}

// Adds a new image and its thumbnail to a batch.
async function setImage(batch: WriteBatch, projectId: string, data: string, version: number) {
  batch.set(projectImageRef(projectId), { data });
  try {
    batch.set(projectThumbnailRef(projectId), { data: await createThumbnail(data), version });
  } catch (error) {
    // The admin cards create the missing thumbnail when they need it.
    console.error('Error creating thumbnail:', error);
  }
}

// Admin hook: manages all projects (public and private) and syncs them with Firestore.
// Firestore rules allow this only for the authenticated admin.
export function useProjects() {
  const [projects, setProjects] = React.useState<Project[]>([]);
  const [isInitialized, setIsInitialized] = React.useState(false);
  const { toast } = useToast();
  const migrationStarted = React.useRef(false);

  React.useEffect(() => {
    const unsubscribe = onSnapshot(collection(db, 'projects'), (snapshot) => {
      setProjects(snapshot.docs.map(toProject).sort(sortByStartDateDesc));
      setIsInitialized(true);

      const legacyDocs = snapshot.docs.filter((d) => typeof d.data().image === 'string');
      if (legacyDocs.length > 0 && !migrationStarted.current) {
        migrationStarted.current = true;
        toast({ title: "Aggiornamento immagini...", description: `Conversione di ${legacyDocs.length} progetti al nuovo formato.` });
        Promise.all(legacyDocs.map(migrateLegacyImage))
          .then(() => {
            toast({ title: "Immagini aggiornate." });
            refreshPublicSite();
          })
          .catch((error) => {
            console.error("Error migrating images:", error);
            toast({ variant: "destructive", title: "Errore", description: "Impossibile aggiornare le immagini. Verifica le regole Firestore." });
          });
      }
    }, (error) => {
      console.error("Error fetching projects with listener:", error);
      toast({
        variant: "destructive",
        title: "Errore di connessione",
        description: "Impossibile caricare i progetti in tempo reale.",
      });
      setIsInitialized(true); // Set to true to unblock UI even on error
    });

    // Cleanup listener on unmount
    return () => unsubscribe();
  }, [toast]);

  // The mutations below show an error toast and re-throw, so callers
  // don't report success or close their dialogs when a write fails.
  const runWrite = async (write: () => Promise<void>, title: string, description: string, isPublicData = true) => {
    try {
      // The onSnapshot listener will update the UI.
      await write();
      // In the background: saving doesn't wait for the public pages.
      if (isPublicData) refreshPublicSite();
    } catch (error) {
      console.error(`${title}:`, error);
      toast({ variant: "destructive", title, description });
      throw error;
    }
  };

  // `newImage` is a data URL when the user uploaded a new image, otherwise null.
  // `certificate` is null when it was not edited.
  const addProject = (fields: ProjectFields, newImage: string | null, certificate: Certificate | null) =>
    runWrite(async () => {
      const projectRef = doc(collection(db, 'projects'));
      const batch = writeBatch(db);
      const imageVersion = newImage ? Date.now() : null;
      if (newImage && imageVersion) await setImage(batch, projectRef.id, newImage, imageVersion);
      batch.set(projectRef, { ...fields, imageVersion });
      if (certificate) batch.set(doc(db, CERTIFICATES_COLLECTION, projectRef.id), certificate);
      await batch.commit();
    }, "Errore di salvataggio", "Impossibile aggiungere il nuovo progetto.");

  const updateProject = (id: string, fields: ProjectFields, newImage: string | null, certificate: Certificate | null) =>
    runWrite(async () => {
      const batch = writeBatch(db);
      if (newImage) {
        const imageVersion = Date.now();
        await setImage(batch, id, newImage, imageVersion);
        batch.update(doc(db, 'projects', id), { ...fields, imageVersion });
      } else {
        batch.update(doc(db, 'projects', id), { ...fields });
      }
      if (certificate) batch.set(doc(db, CERTIFICATES_COLLECTION, id), certificate);
      await batch.commit();
    }, "Errore di aggiornamento", "Impossibile aggiornare il progetto.");

  const setProjectVisibility = (id: string, isPublic: boolean) =>
    runWrite(
      () => updateDoc(doc(db, 'projects', id), { isPublic }),
      "Errore di aggiornamento", "Impossibile cambiare la visibilità del progetto.",
    );

  const setProjectFavorite = (id: string, isFavorite: boolean) =>
    runWrite(
      () => updateDoc(doc(db, 'projects', id), { isFavorite }),
      "Errore di aggiornamento", "Impossibile aggiornare i preferiti.", false,
    );

  const deleteProject = (projectId: string) =>
    runWrite(async () => {
      const batch = writeBatch(db);
      batch.delete(doc(db, 'projects', projectId));
      batch.delete(projectImageRef(projectId));
      batch.delete(projectThumbnailRef(projectId));
      await batch.commit();
      // Outside the batch: if the rules for certificates are not published yet, the project is still deleted.
      deleteDoc(doc(db, CERTIFICATES_COLLECTION, projectId))
        .catch((error) => console.error("Error deleting certificate:", error));
    }, "Errore di eliminazione", "Impossibile eliminare il progetto.");

  return {
    projects,
    isInitialized,
    addProject,
    updateProject,
    setProjectVisibility,
    setProjectFavorite,
    deleteProject,
  };
}
