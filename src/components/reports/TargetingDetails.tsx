'use client';

import { useState } from 'react';

import { Info, X } from 'lucide-react';
import styles from './TargetingDetails.module.css';

interface TargetingDetailsProps {
  keyword: string;
  setKeyword: (val: string) => void;
  asins: string[];
  setAsins: (asins: string[]) => void;
}

export default function TargetingDetails({ keyword, setKeyword, asins, setAsins }: TargetingDetailsProps) {
  // Use a local state just for the text input of the ASIN tagger
  const [asinInput, setAsinInput] = useState('');

  const handleAsinKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && asinInput.trim()) {
      e.preventDefault();
      if (asins.length < 10 && !asins.includes(asinInput.trim())) {
        setAsins([...asins, asinInput.trim().toUpperCase()]);
      }
      setAsinInput('');
    }
  };

  const removeAsin = (asinToRemove: string) => {
    setAsins(asins.filter(asin => asin !== asinToRemove));
  };

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.stepCircle}>3</div>
        <h3 className={styles.title}>Campaign & Targeting Details</h3>
      </div>

      <div className={styles.formGrid}>
        
        {/* Main Keyword */}
        <div className={styles.inputGroup}>
          <label className={styles.label}>
            Main Keyword <Info size={14} className={styles.infoIcon} />
          </label>
          <input 
            type="text" 
            className={styles.input} 
            placeholder="Enter your main keyword" 
            value={keyword}
            onChange={(e) => setKeyword(e.target.value)}
          />
          <div className={styles.helperText}>The primary keyword your campaign targets.</div>
        </div>

        {/* Competitor ASINs */}
        <div className={styles.inputGroup}>
          <label className={styles.label}>
            Competitor ASINs (up to 10) <Info size={14} className={styles.infoIcon} />
          </label>
          
          <div className={styles.tagsInputContainer}>
            {asins.map((asin) => (
              <span key={asin} className={styles.tag}>
                {asin}
                <button 
                  type="button" 
                  className={styles.tagRemoveBtn}
                  onClick={() => removeAsin(asin)}
                >
                  <X size={12} />
                </button>
              </span>
            ))}
            {asins.length < 10 && (
              <input 
                type="text" 
                className={styles.tagInput} 
                placeholder={asins.length === 0 ? "Add ASIN and press Enter" : "Add another"}
                value={asinInput}
                onChange={(e) => setAsinInput(e.target.value)}
                onKeyDown={handleAsinKeyDown}
              />
            )}
          </div>
          <div className={styles.helperText}>Add competitor ASINs to uncover their winning keywords.</div>
        </div>

      </div>
    </div>
  );
}
