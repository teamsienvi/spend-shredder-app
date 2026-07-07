import { Check, Minus } from 'lucide-react';
import styles from './ComparePlans.module.css';

export default function ComparePlans() {
  const features = [
    { name: 'Reports per month', plans: ['10', 'Unlimited', 'Unlimited'] },
    { name: 'AI Insights (Ad Shredder™)', plans: ['250', '1,500', '5,000'] },
    { name: 'Downloads (CSV, Action Packs)', plans: ['25', '100', '500'] },
    { name: 'Action Packs (Ready-to-Implement)', plans: [true, true, true] },
    { name: 'Case Study Library Access', plans: ['Limited', 'Full Access', 'Full Access'] },
    { name: 'Team Members', plans: ['1', '5', 'Unlimited'] },
    { name: 'Integrations', plans: ['Amazon Ads', 'Amazon Ads', 'Amazon Ads'] },
    { name: 'Priority Support', plans: ['Email (2-3 days)', 'Email (<24 hrs)', 'Chat + Email (Same-day)'] },
    { name: 'Custom Dashboards', plans: [false, true, true] },
    { name: 'White-Label Reports', plans: [false, false, true] },
  ];

  return (
    <section className={`section-light ${styles.compareSection}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">COMPARE PLANS</div>
          <h2 className="section-title">Find the Right Plan for Your Business</h2>
        </div>

        <div className={styles.tableWrapper}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th className={styles.featureHeader}>FEATURES</th>
                <th className={styles.planHeader}>Founder Beta</th>
                <th className={`${styles.planHeader} ${styles.highlightHeader}`}>Growth</th>
                <th className={styles.planHeader}>Agency</th>
              </tr>
            </thead>
            <tbody>
              {features.map((feature, idx) => (
                <tr key={idx} className={styles.row}>
                  <td className={styles.featureName}>{feature.name}</td>
                  <td className={styles.cell}>
                    {typeof feature.plans[0] === 'boolean' ? 
                      (feature.plans[0] ? <Check size={18} className="text-accent" /> : <Minus size={18} className={styles.minus} />) 
                      : feature.plans[0]
                    }
                  </td>
                  <td className={`${styles.cell} ${styles.highlightCell}`}>
                    {typeof feature.plans[1] === 'boolean' ? 
                      (feature.plans[1] ? <Check size={18} color="white" /> : <Minus size={18} className={styles.minusWhite} />) 
                      : feature.plans[1]
                    }
                  </td>
                  <td className={styles.cell}>
                    {typeof feature.plans[2] === 'boolean' ? 
                      (feature.plans[2] ? <Check size={18} className="text-accent" /> : <Minus size={18} className={styles.minus} />) 
                      : feature.plans[2]
                    }
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}
