import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ArrowUpToLine, ChevronsUpDown, ArrowDownToLine } from 'lucide-react';

export default function ScrollNav() {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);
  const [zone, setZone] = useState('top'); // top | middle | bottom

  useEffect(() => {
    const onScroll = () => {
      const max = document.documentElement.scrollHeight - window.innerHeight;
      const y = window.scrollY;
      setVisible(y > 200 && max > 400);
      const ratio = max > 0 ? y / max : 0;
      setZone(ratio < 0.25 ? 'top' : ratio > 0.75 ? 'bottom' : 'middle');
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  const goTo = (where) => {
    const max = document.documentElement.scrollHeight - window.innerHeight;
    const target = where === 'top' ? 0 : where === 'bottom' ? max : max / 2;
    window.scrollTo({ top: target, behavior: 'smooth' });
  };

  return (
    <nav className={`scroll-nav ${visible ? 'is-shown' : ''}`} aria-label={t('scroll.label', 'Navigation dans la page')}>
      <button
        type="button"
        className={zone === 'top' ? 'is-active' : ''}
        onClick={() => goTo('top')}
        title={t('scroll.top', 'Haut de la page')}
        aria-label={t('scroll.top', 'Haut de la page')}
      >
        <ArrowUpToLine size={18} />
      </button>
      <button
        type="button"
        className={zone === 'middle' ? 'is-active' : ''}
        onClick={() => goTo('middle')}
        title={t('scroll.middle', 'Milieu de la page')}
        aria-label={t('scroll.middle', 'Milieu de la page')}
      >
        <ChevronsUpDown size={18} />
      </button>
      <button
        type="button"
        className={zone === 'bottom' ? 'is-active' : ''}
        onClick={() => goTo('bottom')}
        title={t('scroll.bottom', 'Bas de la page')}
        aria-label={t('scroll.bottom', 'Bas de la page')}
      >
        <ArrowDownToLine size={18} />
      </button>
    </nav>
  );
}