import styles from './DemoDataBadge.module.css';

interface DemoDataBadgeProps {
  className?: string;
}

export default function DemoDataBadge({ className }: DemoDataBadgeProps) {
  const cls = className ? `${styles.badge} ${className}` : styles.badge;
  return <span className={cls}>Demo Data</span>;
}
