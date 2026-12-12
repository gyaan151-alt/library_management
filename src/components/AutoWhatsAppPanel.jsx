import React, { useState } from 'react';
import { toWa91, daysRemaining, formatINR, isInAutoReminderWindow } from '../securityUtils';

export default function AutoWhatsAppPanel({ students = [], library = null, onSendWhatsApp, onReleaseSeat }) {
  const [lang, setLang] = useState('hinglish');
  const [note, setNote] = useState('');
  const [includeQr, setIncludeQr] = useState(true);
  const [sentLog, setSentLog] = useState({});

  const now = Date.now();
  const candidates = students
    .filter((st) => st && st.phone_91 && st.status !== 'deactive')
    .filter((st) => isInAutoReminderWindow(st.exp_ts, now) || daysRemaining(st.exp_ts, now) < -2)
    .sort((a, b) => Number(a.exp_ts || 0) - Number(b.exp_ts || 0));

  function buildReminderText(st) {
    const d = daysRemaining(st.exp_ts, now);
    const libName = library?.name || 'Library';
    const expStr = new Date(st.exp_ts).toLocaleDateString('en-IN');
    const seatInfo = `${st.seat ? `Seat ${st.seat}` : 'Seat -'} | ${st.shift || ''}`;
    const payLine = library?.upi ? `\n💳 UPI: ${library.upi}` : '';
    const extraNote = note.trim() ? `\n${note.trim()}` : '';
    const qrLine = includeQr ? '\n(Fee QR enabled)' : '';

    if (lang === 'hindi') {
      if (d < -2) {
        return `⚠️ *महत्वपूर्ण सूचना (${Math.abs(d)} दिन विलंब)*\nनमस्ते ${st.name} जी,\nआपकी *${libName}* (${seatInfo}) की सदस्यता ${expStr} को समाप्त हो चुकी है। कृपया *${formatINR(st.fee)}* शुल्क जमा करके तुरंत नवीनीकरण कराएं।${payLine}${extraNote}${qrLine}`;
      }
      const whenHi = d === 0 ? '*आज* (' + expStr + ')' : d > 0 ? `*${d} दिन बाद* (${expStr})` : `*${Math.abs(d)} दिन पहले* (${expStr})`;
      return `नमस्ते ${st.name} जी,\nआपकी *${libName}* (${seatInfo}) की सदस्यता ${whenHi} समाप्त होने वाली है। कृपया *${formatINR(st.fee)}* शुल्क जमा करके नवीनीकरण करा लें।${payLine}${extraNote}${qrLine}`;
    }

    if (lang === 'english') {
      if (d < -2) {
        return `⚠️ *OVERDUE NOTICE (${Math.abs(d)}d Late)*\nHello ${st.name},\nYour membership at *${libName}* (${seatInfo}) expired on ${expStr}. Please pay *${formatINR(st.fee)}* immediately to keep your seat.${payLine}${extraNote}${qrLine}`;
      }
      const whenEn = d === 0 ? '*today* (' + expStr + ')' : d > 0 ? `in *${d} day(s)* (${expStr})` : `*${Math.abs(d)} day(s) ago* (${expStr})`;
      return `Hello ${st.name},\nYour membership at *${libName}* (${seatInfo}) is due ${whenEn}. Please pay *${formatINR(st.fee)}* to renew.${payLine}${extraNote}${qrLine}`;
    }

    if (d < -2) {
      return `⚠️ *OVERDUE ALERT (${Math.abs(d)} Din Late)*\nHello ${st.name},\nAapki *${libName}* (${seatInfo}) ki membership ${expStr} ko expire ho chuki hai. Kripya *${formatINR(st.fee)}* fee jama karke turant renewal kara lein.${payLine}${extraNote}${qrLine}`;
    }
    const whenHg = d === 0 ? '*aaj* (' + expStr + ')' : d > 0 ? `*${d} din baad* (${expStr})` : `*${Math.abs(d)} din pehle* (${expStr})`;
    return `Hello ${st.name},\nAapki *${libName}* (${seatInfo}) ki membership ${whenHg} expire hone wali hai. Kripya *${formatINR(st.fee)}* fee jama karke renewal kara lein.${payLine}${extraNote}${qrLine}`;
  }

  function triggerReminder(st) {
    const tag = `${st.id}_${new Date().toISOString().slice(0, 10)}`;
    setSentLog((prev) => ({ ...prev, [tag]: Date.now() }));
    if (onSendWhatsApp) onSendWhatsApp(st, buildReminderText(st));
  }

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderLeft: '5px solid #16a34a', borderRadius: 14, padding: 14, marginBottom: 12 }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <div>
          <b style={{ fontSize: 16 }}>⚡ 2-Day Pre &amp; 2-Day Post-Expiry Auto WA</b>
          <div style={{ fontSize: 12, color: '#64748b' }}>
            Auto window: <b>2 din pehle se expiry ke 2 din baad tak</b> · 2+ din baad manual
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIncludeQr((v) => !v)}
          style={{ padding: '6px 10px', fontSize: 12, border: 0, borderRadius: 8, background: includeQr ? '#0284c7' : '#64748b', color: '#fff' }}
        >
          {includeQr ? 'QR: ON' : 'QR: OFF'}
        </button>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
        <select value={lang} onChange={(e) => setLang(e.target.value)} style={{ padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}>
          <option value="hinglish">Hinglish</option>
          <option value="hindi">हिंदी (Hindi)</option>
          <option value="english">English</option>
        </select>
        <input
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Extra note (e.g. QR par pay karein)"
          style={{ flex: 1, minWidth: 160, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
        />
      </div>

      {candidates.length === 0 ? (
        <p style={{ fontSize: 13, color: '#64748b', marginBottom: 0 }}>
          Abhi -2 se +2 din ya overdue list mein koi student nahi hai.
        </p>
      ) : (
        candidates.map((st) => {
          const d = daysRemaining(st.exp_ts, now);
          const tag = `${st.id}_${new Date().toISOString().slice(0, 10)}`;
          const badgeLabel = d < -2 ? `Manual · ${Math.abs(d)}d late` : d < 0 ? `Auto Post ${Math.abs(d)}/2d` : d === 0 ? 'Auto · Today' : `Auto · ${d}d left`;
          return (
            <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed #e2e8f0', paddingTop: 8, marginTop: 8 }}>
              <div>
                <b>{st.name}</b> · <small>{toWa91(st.phone_91)}</small>
                <div style={{ fontSize: 12, color: '#64748b' }}>
                  Seat {st.seat || '-'} · {formatINR(st.fee)} · <span style={{ color: d < 0 ? '#dc2626' : '#d97706' }}>{badgeLabel}</span>
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                <button
                  type="button"
                  onClick={() => triggerReminder(st)}
                  style={{ padding: '6px 12px', fontSize: 12, border: 0, borderRadius: 8, background: sentLog[tag] ? '#64748b' : '#16a34a', color: '#fff' }}
                >
                  {sentLog[tag] ? 'Send Again' : 'Send WA'}
                </button>
                {d < 0 && onReleaseSeat && (
                  <button
                    type="button"
                    onClick={() => onReleaseSeat(st.id)}
                    style={{ padding: '6px 10px', fontSize: 12, border: 0, borderRadius: 8, background: '#dc2626', color: '#fff' }}
                  >
                    Confirm Expiry / Release Seat
                  </button>
                )}
              </div>
            </div>
          );
        })
      )}
    </div>
  );
}
