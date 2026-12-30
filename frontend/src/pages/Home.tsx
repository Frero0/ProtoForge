import type { ReactNode } from 'react';
import { useId } from 'react';
import { useLocation } from 'react-router';
import { menuFor, type Menu } from '../auth/oidc';
import { useSession } from '../auth/SessionContext';
import { AccessCard } from '../components/AccessCard';
import caliper from '../design/assets/caliper.svg';
import diagnostics from '../design/assets/card-diagnostics.svg';
import jobs from '../design/assets/card-jobs.svg';
import machine from '../design/assets/card-machine.svg';
import gear from '../design/assets/gear.svg';
import printer from '../design/assets/printer.svg';
import protoforge from '../design/assets/protoforge.svg';
import { roleLabels } from '../design/roleLabels';
import { maintenancePath, stoppedMachinesPath } from '../routing';
import shared from './Shared.module.css';
import styles from './Home.module.css';

const areas = {
  production: {
    illustration: printer,
    description: 'Da qui accedi alle commesse, alle macchine ferme e alla diagnostica del laboratorio.',
    cards: [
      { to: '/commesse', title: 'Commesse', icon: jobs, action: 'Apri Commesse',
        description: 'Consulta le commesse di produzione e i relativi dettagli.' },
      { to: stoppedMachinesPath, title: 'Macchine ferme', icon: machine, action: 'Apri Macchine ferme',
        description: 'Consulta le macchine ferme e le informazioni sul fermo.', warm: true },
      { to: '/diagnostica', title: 'Diagnostica', icon: diagnostics, action: 'Apri Diagnostica',
        description: 'Consulta le informazioni di diagnostica del laboratorio.' },
    ],
  },
  quality: {
    illustration: caliper,
    description: 'Consulta i lotti in attesa di verifica e accedi alle schede dei pezzi da controllare.',
    cards: [
      { to: '/qualita', title: 'Lotti da verificare', icon: jobs, action: 'Apri i lotti da verificare',
        description: 'Consulta i lotti e scegli il pezzo da verificare o riverificare.' },
    ],
  },
  maintenance: {
    illustration: gear,
    description: 'Consulta lo stato delle macchine e accedi alle schede per registrare fermi e ripristini.',
    cards: [
      { to: maintenancePath, title: 'Macchine', icon: machine, action: 'Apri la manutenzione',
        description: 'Consulta lo stato delle macchine e lo storico dei fermi.' },
    ],
  },
} satisfies Record<keyof Menu, { illustration: string; description: string; cards: Parameters<typeof AccessCard>[0][] }>;

const areaOrder = ['production', 'quality', 'maintenance'] as const;

function HomeHero({ title, description, illustration = printer, children, publicHome }: {
  title: string; description: string; illustration?: string; children?: ReactNode; publicHome?: boolean;
}) {
  const titleId = useId();
  return <section className={publicHome ? `${styles.hero} ${styles.publicHero}` : styles.hero} aria-labelledby={titleId}>
    <div className={styles.intro}>
      <p className={styles.eyebrow}>{publicHome ? 'Gestionale industriale' : 'Laboratorio di produzione'}</p>
      <h1 id={titleId}>{title}</h1>
      <p>{description}</p>
      {children}
    </div>
    <img className={styles.illustration} src={illustration} alt="" />
  </section>;
}

export function Home() {
  const session = useSession();
  const location = useLocation();
  const busy = session.status === 'loading' || session.status === 'redirecting';

  if (session.status !== 'authenticated') return <div className={styles.home}>
    <HomeHero publicHome title="Gestione del laboratorio di produzione" illustration={protoforge}
      description="Accedi a ProtoForge per seguire le commesse, le verifiche di qualità e i fermi delle macchine.">
      {busy ? <p className={styles.sessionMessage} role="status">Attendi il completamento dell’accesso…</p>
        : <>
          <button className={shared.primary} onClick={() => void session.login(location.pathname)}>Accedi con Keycloak</button>
          {session.message && <p className={styles.sessionMessage} role="status">{session.message}</p>}
        </>}
    </HomeHero>
  </div>;

  const menu = menuFor(session.user?.access_token);
  const visible = areaOrder.filter(area => menu[area]);
  const singleArea = visible.length === 1 ? visible[0] : undefined;
  return <div className={styles.home}>
    <HomeHero title={singleArea ? roleLabels[singleArea] : 'Aree di lavoro'}
      description={singleArea ? areas[singleArea].description : 'Accedi alle aree abilitate per il tuo account.'}
      illustration={singleArea && areas[singleArea].illustration} />
    {session.message && <p role="status">{session.message}</p>}
    <section className={styles.operations} aria-labelledby="operating-areas">
      <h2 id="operating-areas">Aree operative</h2>
      <p>Seleziona una sezione per proseguire.</p>
      <div className={styles.cards}>
        {visible.flatMap(area => areas[area].cards.map(card => <AccessCard key={card.to} {...card} />))}
      </div>
    </section>
  </div>;
}
