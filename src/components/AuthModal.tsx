import React, { useState } from 'react';
import { signInWithEmail, signUpWithEmail } from '../auth';
import { SKATER_STANCE_LABELS, type SkaterStance } from '../social';
import { useLanguage } from '../i18n';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({ isOpen, onClose, onSuccess }) => {
  const { t } = useLanguage();
  const [isSignUp, setIsSignUp] = useState(false);
  const [email, setEmail] = useState('');
  const [username, setUsername] = useState('');
  const [stance, setStance] = useState<SkaterStance | ''>('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setInfo('');

    if (isSignUp && !stance) {
      setError(t.auth.chooseStanceError);
      return;
    }

    setLoading(true);
    try {
      if (isSignUp) {
        const res = await signUpWithEmail(email, password, username, stance);
        if (!res.session) {
          setInfo(t.auth.emailConfirmInfo);
          return;
        }
      } else {
        await signInWithEmail(email, password);
      }
      onSuccess();
      onClose();
    } catch (err: any) {
      setError(err.message || t.auth.authFailed);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/75 z-[100] flex items-center justify-center p-5 backdrop-blur-[4px]" onClick={onClose}>
      <div className="bg-card border border-border rounded-2xl w-full max-w-[400px] p-6 flex flex-col gap-4 animate-modal-in" onClick={e => e.stopPropagation()}>
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-bold text-foreground">
            {isSignUp ? t.auth.signUpTitle : t.auth.signInTitle}
          </h2>
          <button onClick={onClose} className="text-muted-foreground hover:text-foreground">✕</button>
        </div>
        {error && <div className="p-3 bg-miss/10 border border-miss/30 text-miss rounded-lg text-sm">{error}</div>}
        {info && <div className="p-3 bg-hit/10 border border-hit/30 text-hit rounded-lg text-sm">{info}</div>}
        <form onSubmit={handleSubmit} className="flex flex-col gap-3">
          {isSignUp && (
            <>
              <input
                type="text"
                placeholder={t.auth.usernamePlaceholder}
                value={username}
                onChange={e => setUsername(e.target.value)}
                required
                className="px-3.5 py-2.5 rounded-lg border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
              />
              <div className="flex flex-col gap-1.5">
                <span className="text-xs font-semibold text-muted-foreground">{t.auth.stanceLabel}</span>
                <div className="grid grid-cols-2 gap-2">
                  {(['regular', 'goofy'] as const).map((option) => {
                    const selected = stance === option;
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => setStance(option)}
                        className={`py-2.5 rounded-lg border text-sm font-bold transition-all ${
                          selected
                            ? 'border-primary bg-primary/15 text-primary'
                            : 'border-border bg-surface2 text-muted-foreground hover:border-[#444] hover:text-foreground'
                        }`}
                      >
                        {SKATER_STANCE_LABELS[option]}
                      </button>
                    );
                  })}
                </div>
              </div>
            </>
          )}
          <input
            type="email"
            placeholder={t.auth.emailPlaceholder}
            value={email}
            onChange={e => setEmail(e.target.value)}
            required
            className="px-3.5 py-2.5 rounded-lg border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
          />
          <input
            type="password"
            placeholder={t.auth.passwordPlaceholder}
            value={password}
            onChange={e => setPassword(e.target.value)}
            required
            className="px-3.5 py-2.5 rounded-lg border border-border bg-surface2 text-foreground text-sm focus:border-primary outline-none"
          />
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-primary text-primary-foreground font-bold text-sm transition-all hover:opacity-90 disabled:opacity-50"
          >
            {loading ? t.auth.processing : isSignUp ? t.auth.signUpButton : t.auth.signInButton}
          </button>
        </form>
        <button
          type="button"
          onClick={() => {
            setIsSignUp(!isSignUp);
            setError('');
            setInfo('');
          }}
          className="text-xs text-muted-foreground hover:text-primary text-center mt-2"
        >
          {isSignUp ? t.auth.hasAccount : t.auth.noAccount}
        </button>
      </div>
    </div>
  );
};
