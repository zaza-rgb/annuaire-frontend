// Téléphone international : drapeau, indicatif du pays, puis numéro.
// `value` et `onChange` utilisent le numéro complet (ex. « +22890123456 »), ou '' si vide.
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown, Search } from 'lucide-react';
import { DIAL_CODES } from './dialCodes';
import './phone-input.css';

// Pays partageant un indicatif : celui choisi par défaut quand on relit un numéro
const MAIN = { 1: 'US', 7: 'RU', 39: 'IT', 44: 'GB', 47: 'NO', 61: 'AU', 212: 'MA', 262: 'RE', 290: 'SH', 358: 'FI', 590: 'GP', 599: 'CW' };
// Pays où le 0 du début disparaît après l'indicatif
const DROP_ZERO = ['FR', 'GB', 'DE', 'BE', 'CH', 'NL', 'MA', 'DZ', 'NG', 'GH', 'KE', 'ZA', 'CD'];

const flag = (iso) => `https://flagcdn.com/w40/${iso.toLowerCase()}.png`;

function split(value) {
  const digits = String(value ?? '').replace(/[^\d+]/g, '');
  if (!digits.startsWith('+')) return { iso: null, number: digits };
  for (let len = 4; len > 0; len -= 1) {
    const dial = digits.slice(1, 1 + len);
    const iso = MAIN[dial] ?? Object.keys(DIAL_CODES).find((c) => DIAL_CODES[c] === dial);
    if (iso) return { iso, number: digits.slice(1 + dial.length) };
  }
  return { iso: null, number: digits.slice(1) };
}

export default function PhoneInput({ value, onChange, id, defaultCountry = 'BR', fixedCountry, ...inputProps }) {
  const { i18n } = useTranslation();
  const parsed = split(value);
  const [chosen, setChosen] = useState(parsed.iso);
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState('');
  const box = useRef(null);

  // Le pays choisi reste tant que son indicatif correspond au numéro
  // Sans choix ni numéro : le pays par défaut (celui de l'événement)
  const current = chosen ?? (DIAL_CODES[defaultCountry] ? defaultCountry : 'BR');
  const iso = fixedCountry ?? (parsed.iso && DIAL_CODES[parsed.iso] !== DIAL_CODES[current] ? parsed.iso : current);

  const countries = useMemo(() => {
    let names = null;
    try { names = new Intl.DisplayNames([i18n.language], { type: 'region' }); } catch { /* vieux navigateur */ }
    return Object.keys(DIAL_CODES)
      .map((code) => ({ code, dial: DIAL_CODES[code], name: names?.of(code) ?? code }))
      .sort((a, b) => a.name.localeCompare(b.name, i18n.language));
  }, [i18n.language]);

  const plain = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const q = plain(search.trim()).replace(/^\+/, '');
  const shown = q ? countries.filter((c) => plain(c.name).includes(q) || c.dial.startsWith(q)) : countries;

  useEffect(() => {
    if (!open) return undefined;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, [open]);

  const emit = (code, number) => {
    const clean = DROP_ZERO.includes(code) ? number.replace(/^0+/, '') : number;
    onChange(clean ? `+${DIAL_CODES[code]}${clean}` : '');
  };

  const pick = (code) => {
    setChosen(code);
    setOpen(false);
    setSearch('');
    emit(code, parsed.number);
  };

  const type = (raw) => {
    // Pays imposé : chiffres seulement, sans le 0 du début ; un « +55 » collé est retiré
    if (fixedCountry) {
      let digits = raw.replace(/\D/g, '');
      if (raw.trim().startsWith('+') && digits.startsWith(DIAL_CODES[iso])) digits = digits.slice(DIAL_CODES[iso].length);
      emit(iso, digits.replace(/^0+/, ''));
      return;
    }
    // Numéro complet collé avec « + » : on reconnaît le pays
    if (raw.trim().startsWith('+')) {
      const full = split(raw);
      if (full.iso && full.number) { setChosen(full.iso); emit(full.iso, full.number); return; }
    }
    emit(iso, raw.replace(/\D/g, ''));
  };

  return (
    <div className="phone-input" ref={box}>
      {fixedCountry ? (
        <span className="phone-input-country" style={{ cursor: 'default' }}>
          <img src={flag(iso)} alt={iso} width="24" />
          <span>+{DIAL_CODES[iso]}</span>
        </span>
      ) : (
        <button type="button" className="phone-input-country" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
          <img src={flag(iso)} alt={iso} width="24" />
          <span>+{DIAL_CODES[iso]}</span>
          <ChevronDown size={16} aria-hidden="true" />
        </button>
      )}
      <input {...inputProps} id={id} type="tel" inputMode="tel" autoComplete="tel-national" value={parsed.number} onChange={(e) => type(e.target.value)} />
      {open && (
        <div className="phone-input-menu">
          <div className="phone-input-search">
            <Search size={16} aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={search}
              aria-label="search"
              onChange={(e) => setSearch(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Escape') setOpen(false);
                if (e.key === 'Enter') { e.preventDefault(); if (shown[0]) pick(shown[0].code); }
              }}
            />
          </div>
          <ul>
            {shown.map((c) => (
              <li key={c.code}>
                <button type="button" onClick={() => pick(c.code)}>
                  <img src={flag(c.code)} alt="" width="22" loading="lazy" />
                  <span>{c.name}</span>
                  <small>+{c.dial}</small>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
