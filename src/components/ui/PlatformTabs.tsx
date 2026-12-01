// Covers R10.4: accessible tabs widget (WAI-ARIA tabs pattern)

import React, { useId, useRef, useState } from 'react';

import styles from './PlatformTabs.module.css';

export interface PlatformTab {
  id: string;
  label: string;
  content: React.ReactNode;
}

export interface PlatformTabsProps {
  tabs: PlatformTab[];
  defaultTabId?: string;
  ariaLabel?: string;
}

export default function PlatformTabs({
  tabs,
  defaultTabId,
  ariaLabel = 'Choose your phone',
}: PlatformTabsProps): React.ReactElement {
  const baseId = useId();
  const [selectedId, setSelectedId] = useState<string>(
    defaultTabId !== undefined && tabs.some((t) => t.id === defaultTabId)
      ? defaultTabId
      : (tabs[0]?.id ?? ''),
  );
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string, focus: boolean): void => {
    setSelectedId(id);
    if (focus) refs.current[id]?.focus();
  };

  const handleKeyDown = (e: React.KeyboardEvent, index: number): void => {
    const last = tabs.length - 1;
    let next = -1;
    if (e.key === 'ArrowRight') next = index === last ? 0 : index + 1;
    else if (e.key === 'ArrowLeft') next = index === 0 ? last : index - 1;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = last;
    if (next < 0) return;
    e.preventDefault();
    select(tabs[next].id, true);
  };

  return (
    <div className={styles.root}>
      <div role="tablist" aria-label={ariaLabel} className={styles.tablist}>
        {tabs.map((tab, i) => {
          const selected = tab.id === selectedId;
          return (
            <button
              key={tab.id}
              ref={(el) => {
                refs.current[tab.id] = el;
              }}
              type="button"
              role="tab"
              id={`${baseId}-tab-${tab.id}`}
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${tab.id}`}
              tabIndex={selected ? 0 : -1}
              className={selected ? `${styles.tab} ${styles.tabSelected}` : styles.tab}
              onClick={() => select(tab.id, false)}
              onKeyDown={(e) => handleKeyDown(e, i)}
            >
              {tab.label}
            </button>
          );
        })}
      </div>
      {tabs.map((tab) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={`${baseId}-panel-${tab.id}`}
          aria-labelledby={`${baseId}-tab-${tab.id}`}
          hidden={tab.id !== selectedId}
          tabIndex={0}
          className={styles.panel}
        >
          {tab.id === selectedId ? tab.content : null}
        </div>
      ))}
    </div>
  );
}
