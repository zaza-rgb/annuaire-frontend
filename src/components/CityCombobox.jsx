import { useEffect, useRef, useState } from 'react';
import { ChevronDown, X } from 'lucide-react';

// Enlève les accents et les majuscules pour comparer (« sao » trouve « São »)
const norm = (s) => String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

export default function CityCombobox({ value, onChange, options, placeholder, ariaLabel, clearLabel = 'Effacer' }) {
  const [open, setOpen] = useState(false);
  const ref = useRef(null);

  // Ferme la liste quand on clique ailleurs
  useEffect(() => {
    const onDoc = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', onDoc);
    return () => document.removeEventListener('mousedown', onDoc);
  }, []);

  const q = norm(value);
  const isExact = options.some((o) => norm(o) === q);
  // Champ vide ou ville déjà choisie : on montre toutes les villes
  const list = !q || isExact ? options : options.filter((o) => norm(o).includes(q));

  const pick = (city) => {
    onChange(city);
    setOpen(false);
  };

  return (
    <div className="ev-combo" ref={ref}>
      <input
        className="ev-city"
        autoComplete="off"
        role="combobox"
        aria-expanded={open}
        aria-label={ariaLabel}
        placeholder={placeholder}
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
        onKeyDown={(e) => {
          if (e.key === 'Escape') setOpen(false);
        }}
      />
      {value ? (
        <button type="button" className="ev-combo-btn" onClick={() => { onChange(''); setOpen(true); }} aria-label={clearLabel} title={clearLabel}>
          <X size={16} />
        </button>
      ) : (
        <button type="button" className="ev-combo-btn" onClick={() => setOpen((o) => !o)} aria-label={ariaLabel} tabIndex={-1}>
          <ChevronDown size={16} />
        </button>
      )}

      {open && list.length > 0 && (
        <ul className="ev-combo-list" role="listbox">
          {list.map((c) => (
            <li key={c}>
              <button
                type="button"
                role="option"
                aria-selected={norm(c) === q}
                className={norm(c) === q ? 'is-selected' : ''}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => pick(c)}
              >
                {c}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}