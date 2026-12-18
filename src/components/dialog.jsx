import { useEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import i18n from 'i18next';
import { AlertTriangle, HelpCircle, Info } from 'lucide-react';
import './dialog.css';

// Fenêtres de dialogue du site, à la place de confirm() / prompt() / alert() du navigateur.
//   await confirmDialog({ message, title?, danger?, confirmLabel?, cancelLabel? })  -> true | false
//   await promptDialog({ message, label?, required?, requiredMessage?, danger?, ... }) -> texte | null (annulé)
//   await alertDialog(message)                                                        -> true
// Aucun montage à faire dans App.jsx : la fenêtre s'ouvre toute seule.

const LABELS = {
  fr: { ok: 'OK', confirm: 'Confirmer', cancel: 'Annuler', required: 'Ce champ est obligatoire.' },
  en: { ok: 'OK', confirm: 'Confirm', cancel: 'Cancel', required: 'This field is required.' },
  pt: { ok: 'OK', confirm: 'Confirmar', cancel: 'Cancelar', required: 'Este campo é obrigatório.' },
};
const labels = () => LABELS[(i18n.language || 'fr').slice(0, 2)] || LABELS.fr;

function Dialog({
  kind, title, message, label, placeholder, defaultValue = '', required = false,
  requiredMessage, danger = false, confirmLabel, cancelLabel, onDone,
}) {
  const L = labels();
  const tone = danger ? 'danger' : kind === 'alert' ? 'info' : 'ask';
  const Icon = danger ? AlertTriangle : kind === 'alert' ? Info : HelpCircle;
  const [value, setValue] = useState(defaultValue);
  const [error, setError] = useState('');
  const box = useRef(null);
  const input = useRef(null);
  const okButton = useRef(null);

  useEffect(() => {
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    (input.current || okButton.current)?.focus();
    return () => {
      document.body.style.overflow = previousOverflow;
      if (previousFocus && previousFocus.focus) previousFocus.focus();
    };
  }, []);

  const cancel = () => onDone(kind === 'prompt' ? null : kind === 'alert');

  const submit = () => {
    if (kind === 'prompt') {
      const text = value.trim();
      if (required && !text) {
        setError(requiredMessage || L.required);
        input.current?.focus();
        return;
      }
      onDone(text);
      return;
    }
    onDone(true);
  };

  const onKeyDown = (e) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
      return;
    }
    if (e.key === 'Tab') {
      // Le focus reste dans la fenêtre
      const items = box.current.querySelectorAll('input, button');
      const first = items[0];
      const last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  };

  return (
    <div className="dlg-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) cancel(); }} onKeyDown={onKeyDown}>
      <div className="dlg-box" role={kind === 'alert' ? 'alertdialog' : 'dialog'} aria-modal="true" ref={box}>
        <div className={`dlg-icon dlg-icon-${tone}`} aria-hidden="true">
          <Icon size={24} strokeWidth={2.2} />
        </div>
        {title && <h2 className="dlg-title">{title}</h2>}
        {message && <p className="dlg-message">{message}</p>}
        {kind === 'prompt' && (
          <div className="dlg-field">
            {label && <label className="dlg-label" htmlFor="dlg-input">{label}</label>}
            <input
              id="dlg-input"
              ref={input}
              className={`dlg-input${error ? ' dlg-input-error' : ''}`}
              type="text"
              value={value}
              placeholder={placeholder}
              onChange={(e) => { setValue(e.target.value); setError(''); }}
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); submit(); } }}
            />
            {error && <p className="dlg-error" role="alert">{error}</p>}
          </div>
        )}
        <div className="dlg-actions">
          {kind !== 'alert' && (
            <button type="button" className="dlg-btn dlg-btn-ghost" onClick={cancel}>
              {cancelLabel || L.cancel}
            </button>
          )}
          <button
            type="button"
            ref={okButton}
            className={`dlg-btn ${danger ? 'dlg-btn-danger' : 'dlg-btn-primary'}`}
            onClick={submit}
          >
            {confirmLabel || (kind === 'alert' ? L.ok : L.confirm)}
          </button>
        </div>
      </div>
    </div>
  );
}

function open(props) {
  return new Promise((resolve) => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    const done = (result) => {
      root.unmount();
      host.remove();
      resolve(result);
    };
    root.render(<Dialog {...props} onDone={done} />);
  });
}

export const confirmDialog = (options) => open({ kind: 'confirm', ...(typeof options === 'string' ? { message: options } : options) });
export const promptDialog = (options) => open({ kind: 'prompt', ...(typeof options === 'string' ? { message: options } : options) });
export const alertDialog = (options) => open({ kind: 'alert', ...(typeof options === 'string' ? { message: options } : options) });

// Action destructive (supprimer, annuler, suspendre, rembourser) : bouton rouge
export const confirmDanger = (options) =>
  confirmDialog(typeof options === 'string' ? { message: options, danger: true } : { danger: true, ...options });
