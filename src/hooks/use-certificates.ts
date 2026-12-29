'use client';

import * as React from 'react';
import { collection, doc, onSnapshot, setDoc } from 'firebase/firestore';
import type { Certificate } from '@/types';
import { db } from '@/lib/firebase';

export const CERTIFICATES_COLLECTION = 'certificates';

export type CertificatesError = 'permission' | 'connection';

// Admin hook: certificates by project id. Private collection, see firestore.rules.
export function useCertificates() {
  const [certificates, setCertificates] = React.useState<ReadonlyMap<string, Certificate>>(new Map());
  const [isInitialized, setIsInitialized] = React.useState(false);
  const [error, setError] = React.useState<CertificatesError | null>(null);

  React.useEffect(() => onSnapshot(collection(db, CERTIFICATES_COLLECTION), (snapshot) => {
    setCertificates(new Map(snapshot.docs.map((d) => [d.id, d.data() as Certificate])));
    setError(null);
    setIsInitialized(true);
  }, (snapshotError) => {
    console.error('Error fetching certificates:', snapshotError);
    setError(snapshotError.code === 'permission-denied' ? 'permission' : 'connection');
    setIsInitialized(true);
  }), []);

  const saveCertificate = (projectId: string, certificate: Certificate) =>
    setDoc(doc(db, CERTIFICATES_COLLECTION, projectId), certificate);

  return { certificates, isInitialized, error, saveCertificate };
}
