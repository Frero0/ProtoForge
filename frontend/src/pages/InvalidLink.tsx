import { Link } from 'react-router';
/** Un ID malformato si ferma qui: nessun login e nessuna chiamata. */
export function InvalidLink({ to, label }: { to: string; label: string }) {
  return <section><h1>ID non valido</h1><p>Il collegamento non contiene un identificativo completo. Nessun login o richiesta è stato avviato.</p><Link to={to}>{label}</Link></section>;
}
