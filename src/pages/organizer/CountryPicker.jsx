import { useState } from 'react';
import { DIAL_CODES } from '../../components/dialCodes';
import { countryName } from '../../components/countryName';

const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Pays : on tape quelques lettres ou on fait défiler la liste
export default function CountryPicker({ id, value, onChange, lang, empty }) {
  const [query, setQuery] = useState(null);
  const [active, setActive] = useState(0);
  const open = query !== null;
  const all = Object.keys(DIAL_CODES)
    .map((code) => [code, countryName(code, lang)])
    .sort((a, b) => a[1].localeCompare(b[1], lang));
  const found = open ? all.filter(([, name]) => plain(name).includes(plain(query))) : [];
  const pick = (code) => { onChange(code); setQuery(null); };

  const onKey = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      if (open && found[active]) pick(found[active][0]);
    } else if (e.key === 'Escape') {
      setQuery(null);
    } else if (open && (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
      e.preventDefault();
      const next = Math.max(0, Math.min(found.length - 1, active + (e.key === 'ArrowDown' ? 1 : -1)));
      setActive(next);
      document.getElementById(`${id}-${next}`)?.scrollIntoView({ block: 'nearest' });
    }
  };

  return (
    <div className="evf-country">
      <input id={id} name={id} role="combobox" aria-expanded={open} aria-controls={`${id}-list`} autoComplete="off"
        value={open ? query : all.find(([code]) => code === value)?.[1] || ''}
        onFocus={() => { setQuery(''); setActive(0); }}
        onClick={() => !open && setQuery('')}
        onChange={(e) => { setQuery(e.target.value); setActive(0); }}
        onBlur={() => setQuery(null)} onKeyDown={onKey} />
      {open && (
        <ul id={`${id}-list`} role="listbox">
          {found.map(([code, name], i) => (
            <li key={code} id={`${id}-${i}`} role="option" aria-selected={i === active}
              onMouseDown={(e) => { e.preventDefault(); pick(code); }}>{name}</li>
          ))}
          {!found.length && <li>{empty}</li>}
        </ul>
      )}
    </div>
  );
}
