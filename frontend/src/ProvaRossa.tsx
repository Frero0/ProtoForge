// PROVA, NON INTEGRARE: violazione voluta di react-hooks/rules-of-hooks (TSK-07, AC07-06).
import { useState } from 'react';

export function ProvaRossa({ attivo }: { attivo: boolean }) {
  if (attivo) {
    const [valore] = useState(0);
    return <p>{valore}</p>;
  }
  return null;
}
