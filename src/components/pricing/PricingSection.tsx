'use client';

import { useState } from 'react';
import { CheckCircle2, ArrowRight, Download, Mail, Zap, Check } from 'lucide-react';
import styles from './PricingSection.module.css';

export default function PricingSection() {
  const [isYearly, setIsYearly] = useState(false);

  // Pricing data
  const plans = [
    {
      name: 'Founder Beta',
      desc: 'Perfect for solo sellers getting clarity.',
      monthlyPrice: 49,
      yearlyPrice: Math.round(49 * 0.8),
      features: [
        { icon: <Zap size={18} />, text: '10 Reports / month', subtext: 'Sponsored Products & Brands' },
        { icon: <Zap size={18} />, text: '250 AI Insights / month', subtext: 'Ad Shredder™ AI' },
        { icon: <Download size={18} />, text: '25 Downloads / month', subtext: 'CSV, Action Packs' },
        { icon: <Mail size={18} />, text: 'Email Support', subtext: '2-3 business day response' },
      ],
      isPopular: false,
    },
    {
      name: 'Growth',
      desc: 'Built for growing brands serious about results.',
      monthlyPrice: 119,
      yearlyPrice: Math.round(119 * 0.8),
      features: [
        { icon: <Zap size={18} />, text: 'Unlimited Reports', subtext: 'Sponsored Products & Brands' },
        { icon: <Zap size={18} />, text: '1,500 AI Insights / month', subtext: 'Ad Shredder™ AI' },
        { icon: <Download size={18} />, text: '100 Downloads / month', subtext: 'CSV, Action Packs' },
        { icon: <Mail size={18} />, text: 'Priority Email Support', subtext: 'Within 24 hours' },
      ],
      isPopular: true,
    },
    {
      name: 'Agency',
      desc: 'Scale client performance and reporting.',
      monthlyPrice: 299,
      yearlyPrice: Math.round(299 * 0.8),
      features: [
        { icon: <Zap size={18} />, text: 'Unlimited Reports', subtext: 'Sponsored Products & Brands' },
        { icon: <Zap size={18} />, text: '5,000 AI Insights / month', subtext: 'Ad Shredder™ AI' },
        { icon: <Download size={18} />, text: '500 Downloads / month', subtext: 'CSV, Action Packs' },
        { icon: <Mail size={18} />, text: 'Priority Support', subtext: 'Chat + Email (Same-day response)' },
      ],
      isPopular: false,
    }
  ];

  return (
    <section className={styles.pricingSection}>
      <div className={styles.glowBg}></div>
      <div className="container">
        {/* Hero Area */}
        <div className={styles.heroArea}>
          <div className={styles.heroContent}>
            <h1 className={styles.title}>
              Simple Pricing for<br />
              Smarter Amazon<br />
              <span className="text-accent">Ad Decisions</span>
            </h1>
            <p className={styles.desc}>
              Choose the plan that fits your business. Get clear insights, take action, and stop wasting ad spend.
            </p>
            <div className={styles.guarantees}>
              <div className={styles.guarantee}><CheckCircle2 size={16} /> No long-term contracts</div>
              <div className={styles.guarantee}><CheckCircle2 size={16} /> Cancel anytime</div>
              <div className={styles.guarantee}><CheckCircle2 size={16} /> 30-day money-back guarantee</div>
            </div>
          </div>
          
          <div className={styles.heroActions}>
            <div className={styles.toggleContainer}>
              <button 
                className={`${styles.toggleBtn} ${!isYearly ? styles.active : ''}`}
                onClick={() => setIsYearly(false)}
              >
                Monthly
              </button>
              <button 
                className={`${styles.toggleBtn} ${isYearly ? styles.active : ''}`}
                onClick={() => setIsYearly(true)}
              >
                Yearly
                <span className={styles.saveBadge}>Save 20%</span>
              </button>
            </div>
            <div className={styles.billingNote}>All plans in USD. Cancel anytime.</div>
          </div>
        </div>

        {/* Pricing Cards */}
        <div className={styles.cardsGrid}>
          {plans.map((plan, index) => (
            <div key={index} className={`${styles.card} ${plan.isPopular ? styles.popularCard : ''}`}>
              {plan.isPopular && <div className={styles.popularBadge}>MOST POPULAR</div>}
              
              <div className={styles.cardHeader}>
                <h3 className={styles.planName}>{plan.name}</h3>
                <p className={styles.planDesc}>{plan.desc}</p>
                <div className={styles.priceContainer}>
                  <span className={styles.currency}>$</span>
                  <span className={styles.price}>{isYearly ? plan.yearlyPrice : plan.monthlyPrice}</span>
                  <span className={styles.period}>/month</span>
                </div>
                {isYearly && (
                  <div className={styles.billedYearly}>Billed ${plan.yearlyPrice * 12} annually</div>
                )}
              </div>
              
              <div className={styles.featuresList}>
                {plan.features.map((feature, fIndex) => (
                  <div key={fIndex} className={styles.featureItem}>
                    <div className={styles.featureIcon}>{feature.icon}</div>
                    <div>
                      <div className={styles.featureText}>{feature.text}</div>
                      <div className={styles.featureSubtext}>{feature.subtext}</div>
                    </div>
                  </div>
                ))}
              </div>
              
              <button className={`${plan.isPopular ? 'btn-primary' : 'btn-secondary'} ${styles.ctaBtn}`}>
                Start Free Trial <ArrowRight size={16} />
              </button>
            </div>
          ))}
        </div>
        
        {/* Footer Note */}
        <div className={styles.footerNote}>
          <div className={styles.noteItem}><Check size={16} className="text-accent" /> All plans include <strong>Amazon</strong> Ads data connectivity</div>
          <span className={styles.dot}>•</span>
          <div className={styles.noteItem}>Secure & SOC 2 Ready</div>
          <span className={styles.dot}>•</span>
          <div className={styles.noteItem}>Regular product updates</div>
        </div>
      </div>
    </section>
  );
}
