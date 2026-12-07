import { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api';

export default function Login() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const location = useLocation();
  // Page à retrouver après la connexion (ex. l'événement qu'on voulait rejoindre).
  // Elle n'existe que si le visiteur vient d'un bouton d'inscription à un événement.
  const rawFrom = location.state?.from;
  const from = typeof rawFrom === 'string' && rawFrom.startsWith('/events/') ? rawFrom : null;
  const [form, setForm] = useState({ email: '', password: '' });
  const [errors, setErrors] = useState({});
  const [message, setMessage] = useState('');
  const [messageKind, setMessageKind] = useState('error'); // 'error' ou 'info' (compte en attente)
  const [loading, setLoading] = useState(false);

  // Deuxième étape : code reçu par e-mail ou code de Google Authenticator
  const [step, setStep] = useState('credentials'); // 'credentials' ou 'twoFactor'
  const [method, setMethod] = useState('totp'); // 'email' ou 'totp'
  const [emailHint, setEmailHint] = useState('');
  const [challengeToken, setChallengeToken] = useState('');
  const [code, setCode] = useState('');
  const [useRecovery, setUseRecovery] = useState(false);
  const [cooldown, setCooldown] = useState(0); // secondes avant de pouvoir renvoyer le code par e-mail
  const [info, setInfo] = useState('');

  // Compte à rebours du bouton « Renvoyer le code »
  useEffect(() => {
    if (cooldown <= 0) return undefined;
    const timer = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleChange = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
  };

  // Traduit le refus 403 de l'API (compte en attente ou suspendu)
  const forbiddenMessage = (apiText = '') => {
    const text = apiText.toLowerCase();
    if (text.includes('attente')) {
      setMessageKind('info');
      return t('auth.login.pending', apiText);
    }
    if (text.includes('suspendu')) {
      setMessageKind('error');
      return t('auth.login.suspended', apiText);
    }
    setMessageKind('error');
    return apiText || t('common.error');
  };

  // Connexion réussie : on mémorise le jeton puis on redirige
  const finishLogin = (data) => {
    localStorage.setItem('token', data.token);
    localStorage.setItem('user', JSON.stringify(data.user));

    // Si le visiteur venait d'un événement, on le ramène là où il voulait aller
    if (from) {
      navigate(from, { replace: true });
      return;
    }

    // Sinon, chaque rôle arrive sur sa page d'accueil
    const role = data.user?.role;
    if (role === 'merchant') navigate('/merchant');
    else if (role === 'admin') navigate('/admin');
    else if (role === 'organizer') navigate('/organizer/events');
    else navigate('/businesses');
  };

  // Retour à la première étape (session expirée ou trop d'essais)
  const backToCredentials = (text = '') => {
    setStep('credentials');
    setMessage(text);
    setInfo('');
    setErrors({});
    setCode('');
    setForm((f) => ({ ...f, password: '' }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrors({});
    setMessage('');
    setMessageKind('error');
    setLoading(true);

    try {
      const res = await api.post('/login', form);

      // Double authentification : l'API ne donne pas encore de jeton
      if (res.data.two_factor_required) {
        const m = res.data.method || 'totp';
        setMethod(m);
        setEmailHint(res.data.email_hint || '');
        setChallengeToken(res.data.two_factor_token);
        setCode('');
        setUseRecovery(false);
        setInfo('');
        setCooldown(m === 'email' ? 60 : 0);
        setStep('twoFactor');
        return;
      }

      finishLogin(res.data);
    } catch (error) {
      if (error.response?.status === 422) {
        setErrors(error.response.data.errors);
      } else if (error.response?.status === 403) {
        setMessage(forbiddenMessage(error.response.data?.message));
      } else if (error.response?.status === 503) {
        setMessage(error.response.data?.message || t('common.error'));
      } else {
        setMessage(t('common.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleChallenge = async (e) => {
    e.preventDefault();
    setErrors({});
    setMessage('');
    setInfo('');
    setLoading(true);

    try {
      const body = { two_factor_token: challengeToken };
      body[useRecovery ? 'recovery_code' : 'code'] = code.trim();
      const res = await api.post('/two-factor/challenge', body);
      finishLogin(res.data);
    } catch (error) {
      const data = error.response?.data;
      if (error.response?.status === 422 && data?.errors) {
        // Trop d'essais : la tentative est annulée, on revient à la première étape
        if (data.errors.code?.[0]?.includes('Reconnecte')) {
          backToCredentials(data.errors.code[0]);
        } else {
          setErrors(data.errors);
        }
      } else if (error.response?.status === 422) {
        // Session expirée : il faut se reconnecter
        backToCredentials(data?.message || t('common.error'));
      } else {
        setMessage(t('common.error'));
      }
    } finally {
      setLoading(false);
    }
  };

  // Renvoyer le code par e-mail (1 par minute)
  const handleResend = async () => {
    setErrors({});
    setMessage('');
    setInfo('');
    try {
      await api.post('/two-factor/resend', { two_factor_token: challengeToken });
      setInfo(t('auth.login.resent', 'Nouveau code envoyé.'));
      setCooldown(60);
    } catch (error) {
      const status = error.response?.status;
      const data = error.response?.data;
      if (status === 429) {
        const wait = Number(error.response.headers?.['retry-after']);
        if (wait > 0) setCooldown(wait);
        setMessage(data?.message || t('common.error'));
      } else if (status === 422) {
        backToCredentials(data?.message || t('common.error'));
      } else {
        setMessage(data?.message || t('common.error'));
      }
    }
  };

  const err = (field) =>
    errors[field] ? <p className="field-error">{errors[field][0]}</p> : null;

  // Étape 2 : code reçu par e-mail ou code de l'application
  if (step === 'twoFactor') {
    const byEmail = method === 'email';

    return (
      <div className="page narrow-520">
        <div className="panel big">
          <h2>{t('auth.login.twoFactorTitle', 'Vérification en deux étapes')}</h2>
          <p className="lead">
            {byEmail
              ? t('auth.login.emailLead', { email: emailHint, defaultValue: 'Nous avons envoyé un code à 6 chiffres à {{email}}.' })
              : useRecovery
                ? t('auth.login.recoveryLead', "Saisis l'un de tes codes de secours.")
                : t('auth.login.twoFactorLead', 'Saisis le code à 6 chiffres de Google Authenticator.')}
          </p>

          {info && <p className="alert alert-info">{info}</p>}
          {message && (
            <p className="alert alert-error" role="alert">
              {message}
            </p>
          )}

          <form onSubmit={handleChallenge}>
            <div className="field">
              <label htmlFor="code">
                {useRecovery
                  ? t('auth.login.recoveryLabel', 'Code de secours')
                  : t('auth.login.codeLabel', 'Code')}
              </label>
              <input
                id="code"
                name="code"
                autoFocus
                autoComplete="one-time-code"
                inputMode={useRecovery ? 'text' : 'numeric'}
                maxLength={useRecovery ? 32 : 6}
                placeholder={useRecovery ? 'xxxxx-xxxxx' : '123456'}
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
              {err('code')}
            </div>

            <button className="btn btn-primary btn-block" type="submit" disabled={loading || code.trim() === ''}>
              {loading ? t('auth.login.verifying', 'Vérification…') : t('auth.login.verify', 'Valider')}
            </button>
          </form>

          <p className="auth-foot">
            {byEmail ? (
              <button type="button" className="btn btn-light" onClick={handleResend} disabled={cooldown > 0}>
                {cooldown > 0
                  ? t('auth.login.resendIn', { s: cooldown, defaultValue: 'Renvoyer dans {{s}} s' })
                  : t('auth.login.resend', 'Renvoyer le code')}
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-light"
                onClick={() => {
                  setUseRecovery((v) => !v);
                  setCode('');
                  setErrors({});
                }}
              >
                {useRecovery
                  ? t('auth.login.useApp', "Utiliser l'application")
                  : t('auth.login.useRecovery', 'Utiliser un code de secours')}
              </button>
            )}{' '}
            <button
              type="button"
              className="btn btn-light"
              onClick={() => backToCredentials('')}
            >
              {t('auth.login.backToLogin', 'Retour')}
            </button>
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="page narrow-520">
      <div className="panel big">
      
        <h2>{t('auth.login.title')}</h2>
        <p className="lead">{t('auth.login.lead')}</p>

        {message && (
          <p className={`alert ${messageKind === 'info' ? 'alert-info' : 'alert-error'}`} role="alert">
            {message}
          </p>
        )}

        <form onSubmit={handleSubmit}>
          <div className="field">
            <label htmlFor="email">{t('auth.login.email')}</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder={t('auth.login.emailPlaceholder')}
              value={form.email}
              onChange={handleChange}
            />
            {err('email')}
          </div>

          <div className="field">
            <label htmlFor="password">{t('auth.login.password')}</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="••••••••"
              value={form.password}
              onChange={handleChange}
            />
            {err('password')}
          </div>

          <button className="btn btn-primary btn-block" type="submit" disabled={loading}>
            {loading ? t('auth.login.submitting') : t('auth.login.submit')}
          </button>
        </form>

        <p className="auth-foot">
          {t('auth.login.noAccount')}{' '}
          <Link to="/register" state={from ? { from } : undefined}>
            {t('auth.login.createAccount')}
          </Link>
        </p>
      </div>
    </div>
  );
}
