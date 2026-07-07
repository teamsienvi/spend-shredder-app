import { FileText, Sparkles, Target, BarChart2 } from 'lucide-react';
import styles from './WhatYouGet.module.css';

export default function WhatYouGet() {
  const items = [
    {
      title: "Optimized Report",
      desc: "A cleaned search term report with action recommendations.",
      icon: <FileText size={20} />,
      iconClass: styles.iconGreen
    },
    {
      title: "Suggested Keywords",
      desc: "High-performing keywords to add to your campaigns.",
      icon: <Sparkles size={20} />,
      iconClass: styles.iconPurple
    },
    {
      title: "Product Targets",
      desc: "Competitor keyword insights mapped to your products.",
      icon: <Target size={20} />,
      iconClass: styles.iconBlue
    },
    {
      title: "Summary Metrics",
      desc: "Wasted spend, actions identified, and projected impact.",
      icon: <BarChart2 size={20} />,
      iconClass: styles.iconOrange
    }
  ];

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <h3 className={styles.title}>What you'll get</h3>
      </div>

      <div className={styles.grid}>
        {items.map((item, index) => (
          <div key={index} className={styles.itemCard}>
            <div className={`${styles.iconWrapper} ${item.iconClass}`}>
              {item.icon}
            </div>
            <div>
              <h4 className={styles.itemTitle}>{item.title}</h4>
              <p className={styles.itemDesc}>{item.desc}</p>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
