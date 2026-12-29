import { Link } from 'react-router';
import type { Menu } from '../auth/oidc';
import { AccessCard } from '../components/AccessCard';
import diagnostics from '../design/assets/card-diagnostics.svg';
import jobs from '../design/assets/card-jobs.svg';
import machine from '../design/assets/card-machine.svg';
import printer from '../design/assets/printer.svg';
import { maintenancePath, stoppedMachinesPath } from '../routing';
import styles from './ProductionHome.module.css';

export function ProductionHome({ menu, message }: { menu: Menu; message?: string }) {
  return <div className={styles.home}>
    <section className={styles.hero} aria-labelledby="production-title">
      <div className={styles.intro}>
        <p className={styles.eyebrow}>Laboratorio di produzione</p>
        <h1 id="production-title">Produzione</h1>
        <p>Da qui accedi alle commesse, alle macchine ferme e alla diagnostica del laboratorio.</p>
      </div>
      <img className={styles.printer} src={printer} alt="" />
    </section>
    {message && <p role="status">{message}</p>}
    <section className={styles.operations} aria-labelledby="production-areas">
      <h2 id="production-areas">Aree operative</h2>
      <p>Seleziona una sezione per proseguire.</p>
      <div className={styles.cards}>
        <AccessCard to="/commesse" title="Commesse" icon={jobs} action="Apri Commesse"
          description="Consulta le commesse di produzione e i relativi dettagli." />
        <AccessCard to={stoppedMachinesPath} title="Macchine ferme" icon={machine} action="Apri Macchine ferme"
          description="Consulta le macchine ferme e le informazioni sul fermo." warm />
        <AccessCard to="/diagnostica" title="Diagnostica" icon={diagnostics} action="Apri Diagnostica"
          description="Consulta le informazioni di diagnostica del laboratorio." />
      </div>
      {(menu.quality || menu.maintenance) && <div className={styles.otherAreas}>
        {menu.quality && <Link className="button" to="/qualita">Apri i lotti da verificare</Link>}
        {menu.maintenance && <Link className="button" to={maintenancePath}>Apri la manutenzione</Link>}
      </div>}
    </section>
  </div>;
}
