import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { ArrowLeft, Calendar, MapPin } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { apiMessage, formatEventDate } from '../eventUtils';
import TicketCard from '../components/TicketCard';
import '../events.css';

// Route : /events/:id/register
export default function EventRegisterForm() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t } = useTranslation();

  const [event, setEvent] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [form, setForm] = useState({ full_name: '', email: '', phone: '' });
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [registration, setRegistration] = useState(null);
  const [justRegistered, setJustRegistered] = useState(false);

  useEffect(() => {
    // Un compte connecté reste obligatoire
    if (!localStorage.getItem('token')) {
      navigate('/login');
      return;
    }

    setLoading(true);
    setNotFound(false);

    api
      .get(`/events/${id}`)
      .then((res) => setEvent(res.data))
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));

    // Nom et e-mail préremplis depuis le compte
    api
      .get('/me')
      .then((res) => {
        const me = res.data?.user || res.data || {};
        setForm((f) => ({
          full_name: f.full_name || me.name || '',
          email: f.email || me.email || '',
          phone: f.phone || me.phone || '',
        }));
      })
      .catch(() => {});

    // Déjà inscrit : on affiche directement le billet
    api
      .get('/my-registrations')
      .then((res) => {
        const list = Array.isArray(res.data) ? res.data : res.data?.data || [];
        setRegistration(list.find((r) => String(r.event_id) === String(id)) || null);
      })
      .catch(() => {});
  }, [id, navigate]);

  const setField = (name) => (e) => setForm((f) => ({ ...f, [name]: e.target.value }));

  const submit = async (e) => {
    e.preventDefault();
    setError('');
    if (!accepted) {
      setError(t('events.registerForm.consentRequired', "Tu dois accepter les conditions pour t'inscrire."));
      return;
    }
    setBusy(true);
    try {
      const body = {
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        accept_terms: true,
      };
      if (form.phone.trim() !== '') body.phone = form.phone.trim();
      const { data } = await api.post(`/events/${id}/registrations`, body);
      setRegistration(data);
      setJustRegistered(true);
    } catch (err) {
      setError(apiMessage(err, t('events.registerError', "Impossible de t'inscrire.")));
    } finally {
      setBusy(false);
    }
  };

  const back = (
    <Link className="ev-back" to={`/events/${id}`}>
      <ArrowLeft size={16} /> {t('events.registerForm.backToEvent', "Retour à l'événement")}
    </Link>
  );

  if (loading) {
    return (
      <div className="ev">
        <div className="ev-wrap">
          <p className="ev-count">{t('events.loading', 'Chargement…')}</p>
        </div>
      </div>
    );
  }

  if (notFound || !event) {
    return (
      <div className="ev">
        <div className="ev-wrap">
          <Link className="ev-back" to="/events">
            <ArrowLeft size={16} /> {t('events.backToList', 'Retour aux événements')}
          </Link>
          <div className="ev-empty">{t('events.notFound', 'Événement introuvable.')}</div>
        </div>
      </div>
    );
  }

  const full = event.places_left === 0;

  return (
    <div className="ev">
      <div className="ev-wrap">
        {back}

        <div className="ev-detail">
          <div>
            <h1>{t('events.registerForm.title', "Inscription à l'événement")}</h1>

            {registration ? (
              <>
                <p className="ev-alert ev-alert-success">
                  {justRegistered
                    ? t('events.registerForm.success', "Inscription confirmée. Garde ton code d'entrée.")
                    : t('events.registerForm.alreadyRegistered', 'Tu es déjà inscrit à cet événement.')}
                </p>
                <TicketCard registration={registration} />
              </>
            ) : (
              <form className="ev-panel" onSubmit={submit}>
                <p style={{ marginTop: 0 }}>
                  {t('events.registerForm.subtitle', 'Vérifie tes informations pour recevoir ton billet.')}
                </p>

                {error && <p className="ev-alert ev-alert-error">{error}</p>}

                <div className="ev-field" style={{ marginBottom: 12 }}>
                  <label htmlFor="rf-name">{t('events.registerForm.fullName', 'Nom complet')}</label>
                  <input
                    id="rf-name"
                    required
                    maxLength={150}
                    value={form.full_name}
                    onChange={setField('full_name')}
                  />
                </div>

                <div className="ev-field" style={{ marginBottom: 12 }}>
                  <label htmlFor="rf-email">{t('events.registerForm.email', 'E-mail')}</label>
                  <input
                    id="rf-email"
                    type="email"
                    required
                    maxLength={255}
                    value={form.email}
                    onChange={setField('email')}
                  />
                </div>

                <div className="ev-field" style={{ marginBottom: 12 }}>
                  <label htmlFor="rf-phone">{t('events.registerForm.phone', 'Téléphone (facultatif)')}</label>
                  <input id="rf-phone" type="tel" maxLength={30} value={form.phone} onChange={setField('phone')} />
                </div>

                <label style={{ display: 'flex', gap: 8, alignItems: 'flex-start', marginBottom: 16 }}>
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                    style={{ marginTop: 3 }}
                  />
                  <span>
                    {t(
                      'events.registerForm.consent',
                      "J'accepte les conditions d'utilisation et la politique de confidentialité."
                    )}
                  </span>
                </label>

                <button className="ev-btn ev-btn-orange ev-btn-block" type="submit" disabled={busy || full}>
                  {full
                    ? t('events.full', 'Complet')
                    : busy
                      ? t('events.registerForm.submitting', 'Inscription…')
                      : t('events.registerForm.submit', 'Confirmer mon inscription')}
                </button>
              </form>
            )}
          </div>

          {/* Récapitulatif de l'événement */}
          <aside className="ev-side">
            <div className="ev-eyebrow">{t('events.registerForm.summary', 'Récapitulatif')}</div>
            <h2 style={{ marginTop: 0 }}>{event.title}</h2>
            <ul className="ev-info">
              <li>
                <span className="ico"><Calendar size={17} /></span>
                <span>{formatEventDate(event.starts_at)}</span>
              </li>
              <li>
                <span className="ico"><MapPin size={17} /></span>
                <span>{event.address}, {event.city}</span>
              </li>
            </ul>
          </aside>
        </div>
      </div>
    </div>
  );
}
