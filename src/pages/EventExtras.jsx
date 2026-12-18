import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import api from '../api';
import { eventPhotoUrl, formatEventDate } from '../eventUtils';
import './event-extras.css';

const EMPTY = { photos: [], similar: [], past: [] };

export function useExtras(id) {
  const [state, setState] = useState({ id: null, data: EMPTY });
  useEffect(() => {
    let alive = true;
    api.get(`/events/${id}/extras`).then(({ data }) => alive && setState({ id, data })).catch(() => {});
    return () => { alive = false; };
  }, [id]);
  return state.id === id ? state.data : EMPTY;
}

// Affiche puis photos de la galerie, qui défilent toutes les 4 secondes
export function HeroSlides({ main, photos }) {
  const slides = [main, ...photos.map((p) => eventPhotoUrl(p))].filter(Boolean);
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const count = slides.length;
  const current = index % (count || 1);

  useEffect(() => {
    if (count < 2 || paused || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;
    const timer = setTimeout(() => setIndex((i) => i + 1), 4000);
    return () => clearTimeout(timer);
  }, [count, paused, index]);

  if (count < 2 && main) return null;
  return (
    <div className="ex-slides" onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
      {slides.map((src, i) => <img key={src} src={src} alt="" className={i === current ? 'on' : ''} />)}
      {count > 1 && (
        <div className="ex-dots">
          {slides.map((src, i) => (
            <button key={src} type="button" aria-label={`Photo ${i + 1}`} aria-current={i === current} onClick={() => setIndex(i)} />
          ))}
        </div>
      )}
    </div>
  );
}

export function RelatedEvents({ data }) {
  const { t, i18n } = useTranslation();
  const groups = [
    [t('events.similar', 'Événements similaires'), data.similar],
    [t('events.pastByOrganizer', 'Événements passés du même organisateur'), data.past],
  ];
  return (
    <div className="ex-related">
      {groups.filter(([, list]) => list.length).map(([title, list]) => (
        <section key={title}>
          <h2>{title}</h2>
          <div className="ex-grid">
            {list.map((e) => (
              <Link key={e.id} to={`/events/${e.id}`} onClick={() => window.scrollTo(0, 0)}>
                {e.photo_path ? <img src={eventPhotoUrl(e.photo_path)} alt="" /> : <span className="ex-noimg" />}
                <strong>{e.title}</strong>
                <small>{[formatEventDate(e.starts_at, i18n.language), e.city].filter(Boolean).join(', ')}</small>
              </Link>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
