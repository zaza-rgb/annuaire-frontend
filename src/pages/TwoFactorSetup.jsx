import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { QRCodeSVG } from 'qrcode.react';
import { ShieldCheck } from 'lucide-react';
import api from '../api';
import '../two-factor.css';

// Premier message d'erreur de l'API (champ invalide) ou message général
function apiError(err, fallback) {
  const errors = err.response?.data?.errors;
  if (errors) return Object.values(errors)[0]?.[0] || fallback;
  return err.response?.data?.message || fallback;
}

// Routes : /merchant/security et /organizer/security
// Activer Google Authenticator, voir les codes de secours, les refaire, désactiver.
export default function TwoFactorSetup() {
  const { t } = useTranslation();
  const [me, setMe] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [setup, setSetup] = useState(null); // { secret, otpauth_url } pendant l'activation
  const [code, setCode] = useState('');
  const [recovery, setRecovery] = useState(null); // codes de secours à montrer une seule fois
  const [saved, setSaved] = useState(false);
  const [copied, setCopied] = useState(false);

  const [mode, setMode] = useState('none'); // 'none' | 'disable' | 'regenerate'
  const [password, setPassword] = useState('');
  const [reauthCode, setReauthCode] = useState('');

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const load = useCallback(() => {
    return api
      .get('/me')
      .then((res) => setMe(res.data?.user || res.data))
      .catch(() => setLoadError(t('twoFactor.loadError', 'Impossible de charger la page.')))
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const backTo = me?.role === 'organizer' ? '/organizer' : '/merchant';

  const startSetup = async () => {
    setBusy(true);
    setError('');
    setInfo('');
    try {
      const res = await api.post('/two-factor/setup');
      setSetup(res.data);
      setCode('');
    } catch (e) {
      setError(apiError(e, t('twoFactor.setupError', "Impossible de démarrer l'activation.")));
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/two-factor/confirm', { code: code.trim() });
      setRecovery(res.data.recovery_codes);
      setSaved(false);
      setSetup(null);
      setCode('');
    } catch (err) {
      setError(apiError(err, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  // Désactiver ou refaire les codes de secours : mot de passe + code de l'application (ou code de secours)
  const reauth = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setInfo('');
    const body = { password };
    const value = reauthCode.trim();
    if (/^\d{6}$/.test(value)) body.code = value;
    else body.recovery_code = value;

    try {
      if (mode === 'disable') {
        await api.post('/two-factor/disable', body);
        setInfo(t('twoFactor.disabledOk', 'Google Authenticator est désactivé.'));
        await load();
      } else {
        const res = await api.post('/two-factor/recovery-codes', body);
        setRecovery(res.data.recovery_codes);
        setSaved(false);
      }
      setMode('none');
      setPassword('');
      setReauthCode('');
    } catch (err) {
      setError(apiError(err, t('common.error')));
    } finally {
      setBusy(false);
    }
  };

  const copyCodes = async () => {
    try {
      await navigator.clipboard.writeText(recovery.join('\n'));
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      /* presse-papiers indisponible : on ignore */
    }
  };

  const downloadCodes = () => {
    const blob = new Blob([`AfroPonte\n\n${recovery.join('\n')}\n`], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'afroponte-codes-de-secours.txt';
    a.click();
    URL.revokeObjectURL(url);
  };

  const finishRecovery = async () => {
    setRecovery(null);
    await load();
  };

  if (loading) {
    return (
      <div className="tf-page">
        <p>{t('twoFactor.loading', 'Chargement…')}</p>
      </div>
    );
  }

  if (loadError || !me) {
    return (
      <div className="tf-page">
        <p className="alert alert-error">{loadError || t('common.error')}</p>
      </div>
    );
  }

  return (
    <div className="tf-page">
      <div className="tf-head">
        <ShieldCheck size={28} aria-hidden="true" />
        <h2>{t('twoFactor.title', 'Sécurité du compte')}</h2>
      </div>
      <p className="lead">
        {t(
          'twoFactor.lead',
          'À la connexion, un code de vérification est demandé : envoyé par e-mail, ou donné par Google Authenticator si tu l’actives.'
        )}
      </p>

      {error && (
        <p className="alert alert-error" role="alert">
          {error}
        </p>
      )}
      {info && <p className="alert alert-info">{info}</p>}

      {/* Visiteurs et particuliers : non concernés */}
      {!me.two_factor_available && (
        <div className="panel tf-card">
          <p>{t('twoFactor.notAvailable', 'Cette protection est réservée aux commerçants et aux organisateurs.')}</p>
        </div>
      )}

      {/* Codes de secours : montrés une seule fois */}
      {me.two_factor_available && recovery && (
        <div className="panel tf-card">
          <h3>{t('twoFactor.recoveryTitle', 'Tes codes de secours')}</h3>
          <p>
            {t(
              'twoFactor.recoveryText',
              "Garde-les en lieu sûr. Chacun ne sert qu'une fois si tu perds ton téléphone. Ils ne seront plus affichés."
            )}
          </p>
          <div className="tf-codes">
            {recovery.map((c) => (
              <code key={c}>{c}</code>
            ))}
          </div>
          <div className="tf-actions">
            <button type="button" className="btn btn-light" onClick={copyCodes}>
              {copied ? t('twoFactor.copied', 'Copié') : t('twoFactor.copy', 'Copier')}
            </button>
            <button type="button" className="btn btn-light" onClick={downloadCodes}>
              {t('twoFactor.download', 'Télécharger')}
            </button>
          </div>
          <label className="tf-check">
            <input type="checkbox" checked={saved} onChange={(e) => setSaved(e.target.checked)} />
            <span>{t('twoFactor.saved', "J'ai enregistré mes codes")}</span>
          </label>
          <button type="button" className="btn btn-primary" disabled={!saved} onClick={finishRecovery}>
            {t('twoFactor.done', 'Terminer')}
          </button>
        </div>
      )}

      {/* Pas encore activé */}
      {me.two_factor_available && !recovery && !me.two_factor_enabled && (
        <div className="panel tf-card">
          {me.two_factor_method === 'email' ? (
            <>
              <span className="tf-status">{t('twoFactor.emailActive', 'Code par e-mail activé')}</span>
              <p style={{ marginTop: 12 }}>
                {t(
                  'twoFactor.emailText',
                  'À chaque connexion, un code à 6 chiffres est envoyé à ton adresse e-mail. Pour plus de sécurité, tu peux utiliser Google Authenticator à la place.'
                )}
              </p>
            </>
          ) : (
            <span className="tf-status is-off">{t('twoFactor.disabledTitle', "Google Authenticator n'est pas activé")}</span>
          )}

          {!setup ? (
            <p style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-primary" onClick={startSetup} disabled={busy}>
                {me.two_factor_method === 'email'
                  ? t('twoFactor.switch', 'Utiliser Google Authenticator')
                  : t('twoFactor.start', 'Activer Google Authenticator')}
              </button>
            </p>
          ) : (
            <form onSubmit={confirm}>
              <p style={{ marginTop: 16 }}>
                {t(
                  'twoFactor.step1',
                  "1. Scanne ce QR code avec l'application Google Authenticator (ou une application équivalente)."
                )}
              </p>
              <div className="tf-qr">
                <QRCodeSVG value={setup.otpauth_url} size={200} />
              </div>
              <p>{t('twoFactor.manual', 'Ou saisis cette clé à la main :')}</p>
              <code className="tf-secret">{setup.secret}</code>

              <p>{t('twoFactor.step2', "2. Saisis le code à 6 chiffres affiché par l'application.")}</p>
              <div className="field">
                <label htmlFor="tf-code">{t('twoFactor.codeLabel', 'Code à 6 chiffres')}</label>
                <input
                  id="tf-code"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  placeholder="123456"
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                />
              </div>
              <div className="tf-actions">
                <button className="btn btn-primary" type="submit" disabled={busy || code.trim().length !== 6}>
                  {busy ? t('twoFactor.confirming', 'Vérification…') : t('twoFactor.confirm', 'Confirmer')}
                </button>
                <button type="button" className="btn btn-light" onClick={() => setSetup(null)}>
                  {t('twoFactor.cancel', 'Annuler')}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      {/* Déjà activé */}
      {me.two_factor_available && !recovery && me.two_factor_enabled && (
        <div className="panel tf-card">
          <span className="tf-status">{t('twoFactor.enabledTitle', 'Google Authenticator est activé')}</span>

          {mode === 'none' ? (
            <div className="tf-actions" style={{ marginTop: 16 }}>
              <button type="button" className="btn btn-light" onClick={() => { setMode('regenerate'); setError(''); setInfo(''); }}>
                {t('twoFactor.regenerate', 'Refaire les codes de secours')}
              </button>
              <button type="button" className="btn btn-light" onClick={() => { setMode('disable'); setError(''); setInfo(''); }}>
                {t('twoFactor.disable', 'Désactiver Google Authenticator')}
              </button>
            </div>
          ) : (
            <form onSubmit={reauth} style={{ marginTop: 16 }}>
              <div className="field">
                <label htmlFor="tf-password">{t('twoFactor.password', 'Mot de passe')}</label>
                <input
                  id="tf-password"
                  type="password"
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <div className="field">
                <label htmlFor="tf-reauth">
                  {t('twoFactor.codeOrRecovery', "Code de l'application ou code de secours")}
                </label>
                <input
                  id="tf-reauth"
                  autoComplete="one-time-code"
                  maxLength={32}
                  value={reauthCode}
                  onChange={(e) => setReauthCode(e.target.value)}
                />
              </div>
              <div className="tf-actions">
                <button
                  className="btn btn-primary"
                  type="submit"
                  disabled={busy || password === '' || reauthCode.trim() === ''}
                >
                  {mode === 'disable'
                    ? t('twoFactor.disable', 'Désactiver Google Authenticator')
                    : t('twoFactor.regenerate', 'Refaire les codes de secours')}
                </button>
                <button
                  type="button"
                  className="btn btn-light"
                  onClick={() => {
                    setMode('none');
                    setPassword('');
                    setReauthCode('');
                    setError('');
                  }}
                >
                  {t('twoFactor.cancel', 'Annuler')}
                </button>
              </div>
            </form>
          )}
        </div>
      )}

      <p style={{ marginTop: 20 }}>
        <Link to={backTo} className="btn btn-light">
          {t('twoFactor.backToSpace', 'Retour à mon espace')}
        </Link>
      </p>
    </div>
  );
}
