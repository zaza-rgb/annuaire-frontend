import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import api from '../../api';
import { apiMessage } from '../../eventUtils';

export default function InvitationList({ base }) {
  const { t } = useTranslation();
  const [items, setItems] = useState([]);
  const [passports, setPassports] = useState({});
  const [refusing, setRefusing] = useState(null);
  const [reason, setReason] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const url = `${base}/invitations`;
  const status = {
    pending: t('invitation.pending', 'En attente'),
    accepted: t('invitation.accepted', 'Acceptée'),
    refused: t('invitation.refused', 'Refusée'),
  };

  const load = useCallback(() => api.get(url).then(({ data }) => setItems(data))
    .catch((e) => setMessage(apiMessage(e, 'Chargement impossible.'))), [url]);
  useEffect(() => { load(); }, [load]);

  const run = async (action) => {
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (e) {
      setMessage(apiMessage(e, 'Action impossible.'));
    } finally {
      setBusy(false);
    }
  };
  const decide = (id, verb, body) => run(async () => {
    const { data } = await api.post(`${url}/${id}/${verb}`, body);
    const refund = data.refund === 'refunded' ? ' Le billet a été remboursé.'
      : data.refund === 'to_refund' ? ' Le billet est à rembourser depuis « Ventes ».' : '';
    setMessage((data.email_sent ? 'E-mail envoyé.' : "Enregistré, mais l'e-mail n'est pas parti.") + refund);
    setRefusing(null);
    setReason('');
    await load();
  });
  const download = (path, name) => run(async () => {
    const { data } = await api.get(path, { responseType: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = name || '';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'application/pdf': 'pdf' };
  const copy = (id) => run(async () => {
    const { data } = await api.get(`${url}/${id}/passport-file`, { responseType: 'blob' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(data);
    a.download = `passeport-${id}.${ext[data.type] || 'jpg'}`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });
  const show = (id) => run(async () => {
    const { data } = await api.get(`${url}/${id}/passport`);
    setPassports((p) => ({ ...p, [id]: data }));
  });
  const btn = 'ev-btn ev-btn-outline ev-btn-sm';
  const order = {
    paid: 'Billet payé',
    to_refund: 'À rembourser (voir « Ventes »)',
    refunded: 'Remboursé',
  };

  return (
    <section style={{ marginTop: 32 }}>
      <h2 className="org-h2">{t('invitation.listTitle', "Demandes d'invitation")} ({items.length})</h2>
      {message && <p role="status">{message}</p>}
      {!items.length && <p className="org-hint">{t('invitation.empty', 'Aucune demande pour le moment.')}</p>}
      {items.map((r) => (
        <article key={r.id} style={{ background: '#fff', border: '1px solid #eadfe6', borderRadius: 12, padding: 16, marginBottom: 12 }}>
          <strong>{r.last_name} {r.first_names}</strong> · {status[r.status]}
          {r.paid_ticket && <> · {order[r.order_status] ?? 'Billet payé'}</>}
          <p style={{ margin: '6px 0' }}>{r.email} · {r.phone} · {r.nationality}, {r.residence_city}</p>
          {passports[r.id] && (
            <p style={{ margin: '6px 0' }}>
              Passeport {passports[r.id].passport_number} ({passports[r.id].passport_issued_on} → {passports[r.id].passport_expires_on})
            </p>
          )}
          {r.refusal_reason && <p style={{ margin: '6px 0' }}>Motif : {r.refusal_reason}</p>}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
            <button className={btn} disabled={busy} onClick={() => show(r.id)}>Voir le passeport</button>
            <button className={btn} disabled={busy} onClick={() => copy(r.id)}>Télécharger la copie</button>
            {r.status === 'accepted' && (
              <>
                <button className={btn} disabled={busy} onClick={() => download(`${url}/${r.id}/letter`, `invitation-${r.id}.pdf`)}>Lettre PDF</button>
                <button className={btn} disabled={busy} onClick={() => decide(r.id, 'accept')}>Renvoyer</button>
              </>
            )}
            {r.status === 'pending' && (
              <>
                <button className="ev-btn ev-btn-orange ev-btn-sm" disabled={busy} onClick={() => decide(r.id, 'accept')}>Accepter</button>
                <button className={btn} disabled={busy} onClick={() => { setRefusing(r.id); setReason(''); }}>Refuser</button>
              </>
            )}
          </div>
          {refusing === r.id && (
            <div style={{ display: 'grid', gap: 8, marginTop: 10 }}>
              {r.paid_ticket && <p className="org-hint">Le billet payé sera remboursé et annulé.</p>}
              <textarea rows="2" maxLength="500" placeholder="Motif du refus" value={reason} onChange={(e) => setReason(e.target.value)} />
              <button className={btn} disabled={busy || !reason.trim()} onClick={() => decide(r.id, 'refuse', { reason })}>Confirmer le refus</button>
            </div>
          )}
        </article>
      ))}
    </section>
  );
}
