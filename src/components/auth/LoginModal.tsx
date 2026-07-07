'use client';

import { useState } from 'react';
import { X, Mail, Lock, Eye, EyeOff, Zap, Target, ShieldCheck, CheckCircle2, User, ArrowLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import styles from './LoginModal.module.css';

interface LoginModalProps {
  isOpen: boolean;
  onClose: () => void;
}

import { useRouter } from 'next/navigation';

export default function LoginModal({ isOpen, onClose }: LoginModalProps) {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [isSignUp, setIsSignUp] = useState(false);
  const [isForgotPassword, setIsForgotPassword] = useState(false);
  const [resetSent, setResetSent] = useState(false);

  if (!isOpen) return null;

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);

    try {
      if (isSignUp) {
        const { error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              full_name: name,
            }
          }
        });
        if (signUpError) throw signUpError;
        setSuccess(true);
        // Supabase handles the auto-login if email confirmations are disabled.
        setTimeout(() => {
          onClose();
          router.push('/dashboard');
        }, 1500);
      } else {
        const { data, error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (signInError) throw signInError;
        
        setSuccess(true);
        
        setTimeout(() => {
          onClose();
          router.push('/dashboard');
        }, 1500);
      }
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim()) {
      setError('Please enter your email address.');
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/dashboard`,
      });
      if (resetError) throw resetError;
      setResetSent(true);
    } catch (err: any) {
      setError(err.message || 'Failed to send reset email. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.overlay} onClick={onClose}>
      <div className={styles.modal} onClick={(e) => e.stopPropagation()}>
        <button className={styles.closeBtn} onClick={onClose}>
          <X size={24} />
        </button>

        <div className={styles.container}>
          {/* Left Column: Login Form */}
          <div className={styles.formSection}>
            <div className={styles.brand}>
              <div className={styles.logoIcon}>
                <span className={styles.logoS}>///</span>
              </div>
              <span className={styles.logoText}>SpendShredder</span>
            </div>

            <h2 className={styles.title}>
              {isForgotPassword ? 'Reset your password' : isSignUp ? 'Create an account' : 'Welcome back'}
            </h2>
            <p className={styles.subtitle}>
              {isForgotPassword
                ? 'Enter your email and we\'ll send you a link to reset your password.'
                : isSignUp 
                  ? 'Sign up to start shredding wasted ad spend.' 
                  : 'Log in to shred wasted ad spend, review reports, and download your action packs.'}
            </p>

            {isForgotPassword ? (
              /* Forgot Password View */
              <>
                {resetSent ? (
                  <div style={{ textAlign: 'center', padding: '24px 0' }}>
                    <CheckCircle2 size={48} style={{ color: '#16a34a', marginBottom: '16px' }} />
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: '#111', marginBottom: '8px' }}>Check your email</h3>
                    <p style={{ fontSize: '0.9rem', color: '#64748b', lineHeight: 1.6 }}>
                      We sent a password reset link to <strong>{email}</strong>. Click the link in the email to set a new password.
                    </p>
                    <button
                      className={styles.forgotLink}
                      onClick={() => { setIsForgotPassword(false); setResetSent(false); setError(null); }}
                      style={{ marginTop: '20px', display: 'inline-flex', alignItems: 'center', gap: '6px', background: 'none', border: 'none', cursor: 'pointer', fontSize: '0.9rem' }}
                    >
                      <ArrowLeft size={14} /> Back to login
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleForgotPassword} className={styles.form}>
                    <div className={styles.inputGroup}>
                      <label>Email address</label>
                      <div className={styles.inputWrapper}>
                        <Mail size={18} className={styles.inputIcon} />
                        <input 
                          type="email" 
                          placeholder="you@company.com" 
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          required
                        />
                      </div>
                    </div>

                    {error && <div className={styles.error}>{error}</div>}

                    <button 
                      type="submit" 
                      className={`btn-primary ${styles.submitBtn}`}
                      disabled={loading}
                    >
                      {loading ? <><Loader2 size={16} className="animate-spin" /> Sending...</> : 'Send Reset Link'}
                    </button>
                  </form>
                )}

                {!resetSent && (
                  <div className={styles.signupPrompt}>
                    <button 
                      className={styles.textBtn} 
                      onClick={() => { setIsForgotPassword(false); setError(null); }}
                      style={{ background: 'none', border: 'none', color: 'var(--color-accent-primary)', cursor: 'pointer', fontWeight: 500, fontSize: 'inherit', padding: 0, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <ArrowLeft size={14} /> Back to login
                    </button>
                  </div>
                )}
              </>
            ) : (
              /* Login / Sign Up View */
              <>


                <form onSubmit={handleAuth} className={styles.form}>
                  {isSignUp && (
                    <div className={styles.inputGroup}>
                      <label>Full Name</label>
                      <div className={styles.inputWrapper}>
                        <User size={18} className={styles.inputIcon} />
                        <input 
                          type="text" 
                          placeholder="Jane Doe" 
                          value={name}
                          onChange={(e) => setName(e.target.value)}
                          required
                        />
                      </div>
                    </div>
                  )}

                  <div className={styles.inputGroup}>
                    <label>Email address</label>
                    <div className={styles.inputWrapper}>
                      <Mail size={18} className={styles.inputIcon} />
                      <input 
                        type="email" 
                        placeholder="you@company.com" 
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className={styles.inputGroup}>
                    <label>Password</label>
                    <div className={styles.inputWrapper}>
                      <Lock size={18} className={styles.inputIcon} />
                      <input 
                        type={showPassword ? "text" : "password"} 
                        placeholder="Enter your password" 
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        required
                      />
                      <button 
                        type="button" 
                        className={styles.eyeBtn}
                        onClick={() => setShowPassword(!showPassword)}
                      >
                        {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                      </button>
                    </div>
                  </div>

                  {!isSignUp && (
                    <div className={styles.formOptions}>
                      <label className={styles.checkboxLabel}>
                        <input type="checkbox" />
                        <span>Remember me</span>
                      </label>
                      <button 
                        type="button"
                        className={styles.forgotLink}
                        onClick={() => { setIsForgotPassword(true); setError(null); }}
                        style={{ background: 'none', border: 'none', cursor: 'pointer' }}
                      >
                        Forgot password?
                      </button>
                    </div>
                  )}

                  {error && <div className={styles.error}>{error}</div>}
                  {success && <div className={styles.success}>Success! Redirecting...</div>}

                  <button 
                    type="submit" 
                    className={`btn-primary ${styles.submitBtn}`}
                    disabled={loading}
                  >
                    {loading ? 'Processing...' : (isSignUp ? 'Sign Up' : 'Log In')}
                  </button>
                </form>

                <div className={styles.signupPrompt}>
                  {isSignUp ? 'Already have an account? ' : 'New to SpendShredder? '}
                  <button 
                    className={styles.textBtn} 
                    onClick={() => { setIsSignUp(!isSignUp); setError(null); }}
                    style={{ background: 'none', border: 'none', color: 'var(--color-accent-primary)', cursor: 'pointer', fontWeight: 500, fontSize: 'inherit', padding: 0 }}
                  >
                    {isSignUp ? 'Log In' : 'Sign Up'}
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Right Column: Value Prop */}
          <div className={styles.valueSection}>
            <div className={styles.valueContent}>
              <h3 className={styles.valueTitle}>Shred wasted spend. Automatically.</h3>
              
              <ul className={styles.featuresList}>
                <li className={styles.featureItem}>
                  <div className={styles.featureIcon}>
                    <Zap size={18} />
                  </div>
                  <div>
                    <h4 className={styles.featureTitle}>Instant Action Packs</h4>
                    <p className={styles.featureDesc}>Stop downloading bulk sheets. Get ready-to-upload negated terms instantly.</p>
                  </div>
                </li>
                <li className={styles.featureItem}>
                  <div className={styles.featureIcon}>
                    <Target size={18} />
                  </div>
                  <div>
                    <h4 className={styles.featureTitle}>Smart Rule Engine</h4>
                    <p className={styles.featureDesc}>We analyze historical conversion thresholds to aggressively cut bleeding terms.</p>
                  </div>
                </li>
                <li className={styles.featureItem}>
                  <div className={styles.featureIcon}>
                    <ShieldCheck size={18} />
                  </div>
                  <div>
                    <h4 className={styles.featureTitle}>Growth Protection</h4>
                    <p className={styles.featureDesc}>Our algorithms ensure high-converting search terms are never mistakenly negated.</p>
                  </div>
                </li>
              </ul>
            </div>
            
            <div className={styles.socialProof}>
              <div className={styles.avatars}>
                <div className={styles.avatarMini} style={{ backgroundColor: '#2563eb' }}>TS</div>
                <div className={styles.avatarMini} style={{ backgroundColor: '#16a34a' }}>AL</div>
                <div className={styles.avatarMini} style={{ backgroundColor: '#9333ea' }}>MR</div>
              </div>
              <p>Join 200+ brands optimizing millions in ad spend every week.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
