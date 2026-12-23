import { ApiError, errorMessage, type ServiceName } from './client';
import type { Problem } from './problems';
export interface ProblemText { message: string; action?: string }
const texts: Record<string, ProblemText> = {
  UNSUPPORTED_MEDIA_TYPE: { message: 'Il servizio non ha accettato il formato della richiesta.', action: 'Non c’è nulla da correggere nel modulo: è un difetto da segnalare.' },
  ORDER_NOT_FOUND: { message: 'Commessa non trovata.', action: 'Cerca un’altra commessa.' },
  PIECE_NOT_FOUND: { message: 'Questo pezzo non appartiene alla commessa.', action: 'Torna all’elenco dei pezzi e scegline un altro.' },
  OPERATION_NOT_FOUND: { message: 'Questa lavorazione non esiste nella commessa.', action: 'Aggiorna il piano.' },
  OPERATION_ALREADY_COMPLETED: { message: 'La lavorazione è già completata: l’assegnazione non si può cambiare.', action: 'Passa alla lavorazione successiva.' },
  MATERIALS_NOT_RESERVED: { message: 'Prima di assegnare serve una riserva materiali confermata.', action: 'Apri la commessa e richiedi la riserva.' },
  OPERATION_OUT_OF_SEQUENCE: { message: 'Prima va completata la lavorazione precedente.', action: 'Lavora su quella indicata come prossima.' },
  OPERATION_NOT_ASSIGNED: { message: 'Non si può completare una lavorazione senza macchina e operatore.', action: 'Assegnala prima di completarla.' },
  MACHINE_NOT_FOUND: { message: 'La macchina scelta non esiste.', action: 'Scegline un’altra.' },
  OPERATOR_NOT_FOUND: { message: 'L’operatore scelto non esiste.', action: 'Scegline un altro.' },
  MACHINE_INCOMPATIBLE: { message: 'La macchina non può eseguire questa lavorazione.', action: 'Scegli una macchina compatibile.' },
  OPERATOR_NOT_QUALIFIED: { message: 'L’operatore non è qualificato per questa lavorazione.', action: 'Scegli un operatore qualificato.' },
  MACHINE_STOPPED: { message: 'La macchina è ferma.', action: 'Scegli un’altra macchina.' },
  MACHINE_BUSY: { message: 'La macchina è impegnata in un’altra lavorazione.', action: 'Scegline un’altra o attendi che si liberi.' },
  OPERATOR_BUSY: { message: 'L’operatore è impegnato in un’altra lavorazione.', action: 'Scegline un altro o attendi che si liberi.' },
  OPERATION_CHANGED: { message: 'La lavorazione è cambiata da quando l’hai letta: nulla è stato registrato.', action: 'Rileggi il piano e decidi di nuovo.' },
  LOT_NOT_FOUND: { message: 'Il lotto non è ancora aperto. Può dipendere da lavorazioni da completare, da un’informazione in viaggio o da una commessa inesistente: Qualità non distingue i tre casi.',
    action: 'Attendi: la pagina continua a controllare.' },
  LOT_NOT_OPEN: { message: 'Il lotto non è ancora aperto: la verifica non è stata registrata.', action: 'Attendi l’apertura, poi registra di nuovo.' },
  INSPECTION_CONFLICT: { message: 'Questa verifica è già registrata con un contenuto diverso. Non si può correggere.', action: 'Leggi lo storico del pezzo.' },
  PIECE_ALREADY_ACCEPTED: { message: 'Il pezzo è già accettato.', action: 'Passa a un altro pezzo.' },
  REWORK_NOT_COMPLETED: { message: 'Il pezzo è respinto: si riverifica dopo la rilavorazione.', action: 'Attendi Produzione.' },
  OUTCOME_NOT_AVAILABLE: { message: 'L’esito di questa verifica non è ancora arrivato in Produzione.', action: 'Attendi qualche istante e riprova.' },
  PIECE_NOT_REJECTED: { message: 'Il pezzo non è respinto: non c’è nulla da rilavorare.', action: 'Aggiorna gli esiti.' },
  REWORK_NOT_REQUESTED: { message: 'Per questa verifica non è stata decisa una rilavorazione.', action: 'Decidi prima la rilavorazione.' },
};
export function problemText(error: unknown, service: ServiceName): ProblemText {
  if (!(error instanceof ApiError)) return { message: 'La pagina ha incontrato un problema inatteso.' };
  const problem = error.problem as Problem | undefined;
  if (error.code === 'DATABASE_UNAVAILABLE') return { message: `Il database di ${service} non è disponibile.` };
  if (error.code === 'VALIDATION_ERROR') return { message: ['Richiesta non valida.', ...(problem?.errors ?? []).map(item => `${item.field}: ${item.message}.`)].join(' '), action: 'Correggi i dati.' };
  if (error.code === 'INSPECTION_NUMBER_UNEXPECTED') return { message: `Il pezzo è cambiato: ora è attesa la verifica numero ${problem?.expectedInspectionNumber}.`, action: 'Rileggi il pezzo e decidi di nuovo.' };
  return texts[error.code ?? ''] ?? { message: errorMessage(error, service) };
}
