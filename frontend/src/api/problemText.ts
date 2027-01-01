import { ApiError, errorMessage, type ServiceName } from './client';
import type { Problem } from './problems';
export interface ProblemText { message: string; action?: string }
/** Ciò che il solo codice non dice: quale comando è stato rifiutato e per quale numero. */
export interface ProblemContext { completion?: boolean; number?: number }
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
  OPERATION_CHANGED: { message: 'La lavorazione è cambiata da quando l’hai letta: questo invio non ha registrato nulla.', action: 'Nessun nuovo invio parte da solo: controlla il piano e decidi di nuovo.' },
  LOT_NOT_FOUND: { message: 'Il lotto non è ancora aperto. Può dipendere da lavorazioni da completare, da un’informazione in viaggio o da una commessa inesistente: Qualità non distingue i tre casi.',
    action: 'Attendi: la pagina continua a controllare.' },
  LOT_NOT_OPEN: { message: 'Il lotto non è ancora aperto: la verifica non è stata registrata.', action: 'Attendi l’apertura, poi registra di nuovo.' },
  SPECIFICATION_UNAVAILABLE: { message: 'Produzione non ha fornito la specifica della commessa.', action: 'Riprova tra poco.' },
  INSPECTION_CONFLICT: { message: 'Questa verifica è già registrata con un contenuto diverso. Non si può correggere.', action: 'Leggi lo storico del pezzo.' },
  PIECE_ALREADY_ACCEPTED: { message: 'Il pezzo è già accettato.', action: 'Passa a un altro pezzo.' },
  REWORK_NOT_COMPLETED: { message: 'Il pezzo è respinto: si riverifica dopo la rilavorazione.', action: 'Attendi Produzione.' },
  OUTCOME_NOT_AVAILABLE: { message: 'L’esito di questa verifica non è ancora arrivato in Produzione.', action: 'Attendi qualche istante e riprova.' },
  PIECE_NOT_REJECTED: { message: 'Il pezzo non è respinto: non c’è nulla da rilavorare.', action: 'Aggiorna gli esiti.' },
  MACHINE_ALREADY_STOPPED: { message: 'La macchina ha già un fermo aperto: il tuo non è stato registrato.', action: 'Leggi il fermo aperto.' },
  MACHINE_NOT_STOPPED: { message: 'La macchina non ha un fermo aperto: non c’è nulla da ripristinare.', action: 'Leggi lo storico della macchina.' },
  REWORK_NOT_REQUESTED: { message: 'Per questa verifica non è stata decisa una rilavorazione.', action: 'Decidi prima la rilavorazione.' },
};
function conflict(what: string, number: number | undefined): ProblemText {
  return { message: `${what}${number === undefined ? '' : ` numero ${number}`} è già registrato con un contenuto diverso. Non si può correggere.`, action: 'Leggi lo storico della macchina.' };
}
export function problemText(error: unknown, service: ServiceName, { completion, number }: ProblemContext = {}): ProblemText {
  if (!(error instanceof ApiError)) return { message: 'La pagina ha incontrato un problema inatteso.' };
  const problem = error.problem as Problem | undefined;
  if (error.code === 'DATABASE_UNAVAILABLE') return { message: `Il database di ${service} non è disponibile.` };
  if (error.code === 'VALIDATION_ERROR') return { message: ['Richiesta non valida.', ...(problem?.errors ?? []).map(item => `${item.field}: ${item.message}.`)].join(' '), action: 'Correggi i dati.' };
  if (error.code === 'INSPECTION_NUMBER_UNEXPECTED') return { message: `Il pezzo è cambiato: ora è attesa la verifica numero ${problem?.expectedInspectionNumber}.`, action: 'Rileggi il pezzo e decidi di nuovo.' };
  if (error.code === 'STOPPAGE_NUMBER_UNEXPECTED') return { message: `La situazione della macchina è cambiata: ora è atteso il numero ${problem?.expectedStoppageNumber}.`, action: 'Leggi lo storico e decidi di nuovo.' };
  if (error.code === 'STOPPAGE_CONFLICT') return conflict('Il fermo', number);
  if (error.code === 'RESTORATION_CONFLICT') return conflict('Il ripristino del fermo', number);
  // In Manutenzione la macchina è nel percorso (404), nella pianificazione è una scelta del modulo (422).
  if (error.code === 'MACHINE_NOT_FOUND' && error.status === 404) return { message: 'Questa macchina non esiste.', action: 'Torna all’elenco delle macchine.' };
  if (error.code === 'MACHINE_STOPPED' && completion) return { message: 'La macchina assegnata è ferma: il completamento non è stato registrato.',
    action: 'Riassegna la lavorazione a un’altra macchina oppure attendi il ripristino. Un lavoro finito prima del guasto si registra dopo il ripristino.' };
  return texts[error.code ?? ''] ?? { message: errorMessage(error, service) };
}
