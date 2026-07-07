'use client';

import { Info } from 'lucide-react';
import styles from './ShredConfig.module.css';

interface ShredConfigProps {
  acos: string;
  setAcos: (val: string) => void;
  riskMode: string;
  setRiskMode: (val: string) => void;
}

export default function ShredConfig({ acos, setAcos, riskMode, setRiskMode }: ShredConfigProps) {

  const modes = [
    { id: 'conservative', label: 'Conservative', desc: 'Fewer changes' },
    { id: 'standard', label: 'Standard', desc: 'Balanced approach' },
    { id: 'aggressive', label: 'Aggressive', desc: 'More opportunities' }
  ];

  return (
    <div className={styles.card}>
      <div className={styles.header}>
        <div className={styles.stepCircle}>4</div>
        <h3 className={styles.title}>Shred Configuration</h3>
      </div>

      <div className={styles.formGrid}>
        
        {/* ACOS Target */}
        <div className={styles.inputGroup}>
          <label className={styles.label}>
            ACOS Target (%) <Info size={14} className={styles.infoIcon} />
          </label>
          <div className={styles.inputWrapper}>
            <input 
              type="number" 
              className={styles.input} 
              value={acos}
              onChange={(e) => setAcos(e.target.value)}
            />
            <span className={styles.percentSymbol}>%</span>
          </div>
          <div className={styles.helperText}>We'll prioritize actions to help you reach this ACOS.</div>
        </div>

        {/* Risk Mode */}
        <div className={styles.inputGroup}>
          <label className={styles.label}>
            Risk Mode <Info size={14} className={styles.infoIcon} />
          </label>
          
          <div className={styles.radioGroup}>
            {modes.map((mode) => (
              <button
                key={mode.id}
                className={`${styles.radioBtn} ${riskMode === mode.id ? styles.radioActive : ''}`}
                onClick={() => setRiskMode(mode.id)}
              >
                <div className={styles.radioTop}>
                  <div className={styles.radioOuter}>
                    {riskMode === mode.id && <div className={styles.radioInner}></div>}
                  </div>
                  <span className={styles.radioLabel}>{mode.label}</span>
                </div>
                <div className={styles.radioDesc}>{mode.desc}</div>
              </button>
            ))}
          </div>
        </div>

      </div>
    </div>
  );
}
