// Covers R13.4 — Bottom navigation bar for viewports narrower than 768 px

import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_LINKS } from './navLinks';
import styles from './BottomNav.module.css';

export default function BottomNav(): React.ReactElement {
  return (
    <nav className={styles.bottomNav} aria-label="Primary navigation">
      {NAV_LINKS.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          className={({ isActive }) =>
            `touch-target ${styles.navItem} ${isActive ? styles.active : ''}`
          }
          aria-label={link.label}
        >
          <span className={styles.label}>{link.shortLabel}</span>
        </NavLink>
      ))}
    </nav>
  );
}
