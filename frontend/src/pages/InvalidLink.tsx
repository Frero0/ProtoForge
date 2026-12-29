import { Link } from 'react-router';
import { MessageCard } from '../components/MessageCard';
import shared from './Shared.module.css';
/** Un ID malformato si ferma qui: nessun login e nessuna chiamata. */
export function InvalidLink({ to, label, text = 'Il collegamento non contiene un identificativo completo. Nessun login o richiesta è stato avviato.' }: { to: string; label: string; text?: string }) {
  return <MessageCard sign="missing" title="ID non valido"><p>{text}</p><Link className={shared.secondary} to={to}>{label}</Link></MessageCard>;
}
