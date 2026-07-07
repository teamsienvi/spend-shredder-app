import { useState, useEffect } from 'react';
import { Loader2 } from 'lucide-react';

const LOADING_PHRASES = [
  "Initializing SpendShredder core algorithms...",
  "Analyzing search term report for massive bleeders...",
  "Interrogating Jeff Bezos for your missing margins...",
  "Cross-referencing ASINs against profitable targets...",
  "Applying the 'Winner's Circle' bid logic...",
  "Pruning unprofitable keywords from existence...",
  "Converting raw data into pure profit...",
  "Crafting your customized Amazon Bulk Sheet...",
  "Almost there! Wrapping up the Action Pack..."
];

export default function LoadingOverlay() {
  const [phraseIndex, setPhraseIndex] = useState(0);

  useEffect(() => {
    const interval = setInterval(() => {
      setPhraseIndex((prev) => (prev + 1) % LOADING_PHRASES.length);
    }, 3500); // Change phrase every 3.5 seconds
    return () => clearInterval(interval);
  }, []);

  return (
    <div style={{
      position: 'fixed',
      top: 0, left: 0, right: 0, bottom: 0,
      backgroundColor: 'rgba(255, 255, 255, 0.85)',
      backdropFilter: 'blur(10px)',
      WebkitBackdropFilter: 'blur(10px)', // for Safari
      zIndex: 9999,
      display: 'flex',
      flexDirection: 'column',
      alignItems: 'center',
      justifyContent: 'center',
      animation: 'fadeIn 0.3s ease-out'
    }}>
      <style>{`
        @keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
        
        .loading-phrase {
          animation: slideUpFade 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }
        @keyframes slideUpFade {
          from { opacity: 0; transform: translateY(10px); }
          to { opacity: 1; transform: translateY(0); }
        }

        /* Premium Orb Animation */
        .orb-container {
          position: relative;
          width: 120px;
          height: 120px;
          margin-bottom: 40px;
          display: flex;
          align-items: center;
          justify-content: center;
        }

        .orb-ring {
          position: absolute;
          border-radius: 50%;
          border: 2px solid transparent;
        }

        .orb-ring-1 {
          width: 100%;
          height: 100%;
          border-top-color: #FF3E00;
          border-bottom-color: #FF3E00;
          animation: spin 2s cubic-bezier(0.68, -0.55, 0.265, 1.55) infinite;
        }

        .orb-ring-2 {
          width: 80%;
          height: 80%;
          border-left-color: #FF6B3D;
          border-right-color: #FF6B3D;
          animation: spin-reverse 1.5s cubic-bezier(0.68, -0.55, 0.265, 1.55) infinite;
        }

        .orb-ring-3 {
          width: 60%;
          height: 60%;
          border-top-color: #FFB09A;
          animation: spin 1s linear infinite;
        }

        .orb-core {
          width: 40px;
          height: 40px;
          background: linear-gradient(135deg, #FF3E00 0%, #CC3200 100%);
          border-radius: 50%;
          display: flex;
          align-items: center;
          justify-content: center;
          color: white;
          box-shadow: 0 0 20px rgba(255, 62, 0, 0.6);
          animation: pulse-core 1.5s ease-in-out infinite alternate;
        }

        .core-icon {
          animation: spin 3s linear infinite;
        }

        @keyframes spin {
          0% { transform: rotate(0deg); }
          100% { transform: rotate(360deg); }
        }
        
        @keyframes spin-reverse {
          0% { transform: rotate(360deg); }
          100% { transform: rotate(0deg); }
        }

        @keyframes pulse-core {
          0% { transform: scale(0.9); box-shadow: 0 0 10px rgba(255, 62, 0, 0.4); }
          100% { transform: scale(1.1); box-shadow: 0 0 30px rgba(255, 62, 0, 0.8); }
        }
      `}</style>
      
      <div className="orb-container">
        <div className="orb-ring orb-ring-1"></div>
        <div className="orb-ring orb-ring-2"></div>
        <div className="orb-ring orb-ring-3"></div>
        <div className="orb-core">
          <Loader2 size={24} className="core-icon" />
        </div>
      </div>
      
      <h2 style={{
        fontSize: '2rem',
        fontWeight: 800,
        color: '#0f172a',
        marginBottom: '16px',
        textAlign: 'center',
        letterSpacing: '-0.02em'
      }}>
        Shredding your reports...
      </h2>
      
      <div style={{
        height: '40px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        overflow: 'hidden'
      }}>
        <p 
          key={phraseIndex} 
          className="loading-phrase"
          style={{
            margin: 0,
            fontSize: '1.15rem',
            color: '#475569',
            fontWeight: 500,
            textAlign: 'center'
          }}
        >
          {LOADING_PHRASES[phraseIndex]}
        </p>
      </div>
    </div>
  );
}
