import { Bell } from 'lucide-react';
import styles from './TopNav.module.css';

interface TopNavProps {
  breadcrumbs: { label: string; href?: string }[];
}

export default function TopNav({ breadcrumbs }: TopNavProps) {
  return (
    <div className={styles.topnav}>
      <div className={styles.breadcrumbs}>
        {breadcrumbs.map((crumb, index) => (
          <span key={index} className={styles.crumbItem}>
            {crumb.href ? (
              <a href={crumb.href} className={styles.crumbLink}>{crumb.label}</a>
            ) : (
              <span className={styles.crumbActive}>{crumb.label}</span>
            )}
            {index < breadcrumbs.length - 1 && <span className={styles.separator}>/</span>}
          </span>
        ))}
      </div>

      <div className={styles.actions}>
        <div className={styles.bellWrapper}>
          <button className={styles.bellBtn}>
            <Bell size={20} />
          </button>
        </div>
      </div>
    </div>
  );
}
