// Covers R13.3, R13.4 — Side navigation for viewports 768 px and wider

import React from 'react';
import { NavLink } from 'react-router-dom';
import { NAV_LINKS } from './navLinks';
import styles from './SideNav.module.css';

export default function SideNav(): React.ReactElement {
  return (
    <nav className={styles.sideNav} aria-label="Primary navigation">
      <ul className={styles.navList} role="list">
        {NAV_LINKS.map((link) => (
          <li key={link.to}>
            <NavLink
              to={link.to}
              className={({ isActive }) =>
                `touch-target ${styles.navItem} ${isActive ? styles.active : ''}`
              }
            >
              {link.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}
