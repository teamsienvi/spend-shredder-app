'use client';

import { useState } from 'react';
import { ChevronDown, Zap } from 'lucide-react';
import styles from './FAQ.module.css';

export default function FAQ() {
  const [openIndex, setOpenIndex] = useState<number | null>(0); // First one open by default

  const faqs = [
    {
      question: "Can I change plans or cancel anytime?",
      answer: "Yes! You can upgrade, downgrade, or cancel your plan at any time. No long-term contracts."
    },
    {
      question: "Is there a free trial?",
      answer: "Yes. All plans include a 7-day free trial. No credit card required."
    },
    {
      question: "What happens if I exceed my limits?",
      answer: "We'll notify you before you reach your limit. You can upgrade your plan or purchase additional credits."
    },
    {
      question: "How secure is my Amazon Ads data?",
      answer: "We use secure, read-only access via Amazon Marketing API. We never edit your campaigns or store sensitive credentials."
    }
  ];

  const toggleFAQ = (index: number) => {
    setOpenIndex(openIndex === index ? null : index);
  };

  return (
    <section className={`section-light ${styles.faqSection}`}>
      <div className="container">
        <div className="section-header text-center">
          <div className="section-subtitle">COMMON QUESTIONS</div>
          <h2 className="section-title">Frequently Asked Questions</h2>
        </div>

        <div className={styles.grid}>
          {faqs.map((faq, index) => (
            <div 
              key={index} 
              className={`${styles.faqItem} ${openIndex === index ? styles.open : ''}`}
            >
              <button 
                className={styles.questionBtn} 
                onClick={() => toggleFAQ(index)}
              >
                <div className={styles.questionText}>
                  <Zap size={18} className="text-accent" />
                  {faq.question}
                </div>
                <ChevronDown 
                  size={20} 
                  className={`${styles.chevron} ${openIndex === index ? styles.chevronOpen : ''}`} 
                />
              </button>
              <div 
                className={styles.answerContainer}
                style={{ maxHeight: openIndex === index ? '200px' : '0' }}
              >
                <div className={styles.answer}>
                  {faq.answer}
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
