// Covers R15.8: three-step explanation of the haunting

import type { ReactNode } from 'react';

import { useReveal } from '../../hooks/useReveal';

import styles from './HowItWorks.module.css';

const REVEAL_STEP_MS = 150;

const ICON_PROPS = {
  xmlns: 'http://www.w3.org/2000/svg',
  viewBox: '0 0 48 48',
  width: 48,
  height: 48,
  fill: 'none',
  stroke: 'currentColor',
  strokeWidth: 2,
  strokeLinecap: 'round' as const,
  strokeLinejoin: 'round' as const,
  'aria-hidden': true,
  focusable: false,
};

const EyeIcon = (
  <svg {...ICON_PROPS}>
    <path d="M3 24c5-9 12-14 21-14s16 5 21 14c-5 9-12 14-21 14S8 33 3 24z" />
    <circle cx="24" cy="24" r="7" />
    <circle cx="24" cy="24" r="2.5" fill="currentColor" />
  </svg>
);

const PinIcon = (
  <svg {...ICON_PROPS}>
    <path d="M24 44S10 30 10 19a14 14 0 0 1 28 0c0 11-14 25-14 25z" />
    <circle cx="24" cy="19" r="5" />
  </svg>
);

const ClosedEyeIcon = (
  <svg {...ICON_PROPS}>
    <path d="M5 21c5 8 12 12 19 12s14-4 19-12" />
    <path d="M10 28l-4 5M24 33v6M38 28l4 5" />
  </svg>
);

interface Step {
  title: string;
  text: string;
  icon: ReactNode;
}

const STEPS: readonly Step[] = [
  {
    title: 'The Ghost Speaks',
    text: 'The ghost reads your photos and tells you, in its own words, what they reveal.',
    icon: EyeIcon,
  },
  {
    title: 'The Map',
    text: 'Every location your photos leaked, pinned on one Google Map, with satellite view.',
    icon: PinIcon,
  },
  {
    title: 'Blind the Ghost',
    text: 'Strip the metadata and download clean copies that reveal nothing.',
    icon: ClosedEyeIcon,
  },
];

interface StepCardProps {
  step: Step;
  index: number;
}

function StepCard({ step, index }: StepCardProps) {
  const ref = useReveal<HTMLLIElement>({ delay: index * REVEAL_STEP_MS });
  return (
    <li ref={ref} className={styles.card}>
      <span className={styles.numeral} aria-hidden="true">
        {index + 1}
      </span>
      <span className={styles.icon}>{step.icon}</span>
      <h3 className={styles.cardTitle}>{step.title}</h3>
      <p className={styles.cardText}>{step.text}</p>
    </li>
  );
}

export default function HowItWorks() {
  return (
    <section id="how-it-works" className={styles.section} aria-labelledby="how-title">
      <h2 id="how-title" className={styles.title}>
        How the haunting works
      </h2>
      <ol className={styles.steps}>
        {STEPS.map((step, i) => (
          <StepCard key={step.title} step={step} index={i} />
        ))}
      </ol>
    </section>
  );
}
