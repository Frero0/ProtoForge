import { useId } from 'react';
import { Link } from 'react-router';
import arrow from '../design/assets/arrow.svg';
import styles from './AccessCard.module.css';

type Props = {
  to: string;
  title: string;
  description: string;
  icon: string;
  action: string;
  warm?: boolean;
};

export function AccessCard({ to, title, description, icon, action, warm }: Props) {
  const actionId = useId();
  return <Link className={styles.card} to={to} aria-labelledby={actionId}>
    <span className={warm ? styles.warmIcon : styles.icon}><img src={icon} alt="" /></span>
    <div className={styles.copy}>
      <h3>{title}</h3>
      <p>{description}</p>
    </div>
    <span id={actionId} className={styles.action}>{action}<img src={arrow} alt="" /></span>
  </Link>;
}
