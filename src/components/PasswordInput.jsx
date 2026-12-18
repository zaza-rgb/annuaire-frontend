import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Eye, EyeOff } from 'lucide-react';

// Champ mot de passe avec un œil pour afficher ou cacher le texte.
// Reçoit les mêmes propriétés qu'un <input> (id, name, value, onChange, autoComplete…).
export default function PasswordInput({ style, ...props }) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const label = visible
    ? t('auth.hidePassword', 'Masquer le mot de passe')
    : t('auth.showPassword', 'Afficher le mot de passe');

  return (
    <div style={{ position: 'relative' }}>
      <input {...props} type={visible ? 'text' : 'password'} style={{ paddingRight: 44, ...style }} />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={label}
        aria-pressed={visible}
        title={label}
        style={{
          position: 'absolute',
          top: 0,
          bottom: 0,
          right: 0,
          width: 44,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'transparent',
          border: 0,
          padding: 0,
          cursor: 'pointer',
          color: 'inherit',
          opacity: 0.65,
        }}
      >
        {visible ? <EyeOff size={20} aria-hidden="true" /> : <Eye size={20} aria-hidden="true" />}
      </button>
    </div>
  );
}
