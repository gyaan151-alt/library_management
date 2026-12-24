import React, { useEffect, useState } from 'react';

function SettingsSection({ lib, cfg, putCfg, onBack, sbUrl, sbKey }) {
  const url = (sbUrl || 'https://bcdagnpebhgjnzvullly.supabase.co').replace(/\/+$/, '');
  const key = (sbKey || '').trim();

  const settings = cfg?.settings || {
    regFee: 200,
    lockerFee: 100,
    lateFeePerDay: 0,
    trialDays: 1,
    defaultPage: 'Dashboard',
    waPref: 'ask',
    msgTemplates: {
      reminder: 'Hello {name}, aapki {lib} ki fees {date} ko expire ho rahi hai. Kripya renew karwayein.',
      receipt: 'Payment Received! {name} (Seat {seat}) - Rs.{amount}. Valid till {date}.',
    },
  };

  const [editing, setEditing] = useState(null);
  const [tempVal, setTempVal] = useState('');
  const [tplRem, setTplRem] = useState(settings.msgTemplates?.reminder || '');
  const [tplRec, setTplRec] = useState(settings.msgTemplates?.receipt || '');

  const activeRole = String(
    cfg?.role || cfg?.userRole || lib?.role || 'admin'
  ).toLowerCase();
  const canChangePassword = activeRole === 'admin' || activeRole === 'owner';

  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [passMsg, setPassMsg] = useState('');
  const [passBusy, setPassBusy] = useState(false);

  // Email & WhatsApp Automation (Auto vs Manual)
  const [autoCfg, setAutoCfg] = useState({
    auto_email_enabled: true,
    email_days_before: 2,
    email_days_after: 2,
    auto_admission_email: true,
    auto_wa_enabled: false,
    wa_days_before: 2,
    wa_days_after: 2,
    auto_admission_wa_receipt: false,
    wa_phone_number_id: '',
    wa_access_token: '',
  });
  const [autoMsg, setAutoMsg] = useState('');
  const [autoBusy, setAutoBusy] = useState(false);

  const saveSetting = (patch) => {
    const next = { ...settings, ...patch };
    putCfg({ ...cfg, settings: next });
    setEditing(null);
  };

  const openEditor = (editorKey, currentVal) => {
    setTempVal(currentVal ?? '');
    if (editorKey === 'msgTemplates') {
      setTplRem(settings.msgTemplates?.reminder || '');
      setTplRec(settings.msgTemplates?.receipt || '');
    }
    setEditing(editorKey);
  };

  const handleClearCache = () => {
    if (window.confirm('Kya aap local cache & temporary data clear karna chahte hain? (Aapka cloud data safe rahega)')) {
      localStorage.clear();
      sessionStorage.clear();
      window.location.reload();
    }
  };

  const items = [
    {
      key: 'regFee',
      icon: '🪪',
      bg: '#008940',
      title: 'Library registration fee',
      sub: settings.regFee > 0 ? `Library charge ₹${Number(settings.regFee).toFixed(2)} for registration.` : 'No registration fee charged.',
      crown: true,
      onClick: () => openEditor('regFee', settings.regFee),
    },
    {
      key: 'lockerFee',
      icon: '🔒',
      bg: '#8E24AA',
      title: 'Library locker fee',
      sub: settings.lockerFee > 0 ? `Library charge ₹${Number(settings.lockerFee).toFixed(2)} for locker.` : 'No locker fee charged.',
      crown: true,
      onClick: () => openEditor('lockerFee', settings.lockerFee),
    },
    {
      key: 'lateFeePerDay',
      icon: '₹',
      bg: '#E53935',
      title: 'Late fee penalty per day',
      sub: settings.lateFeePerDay > 0 ? `Library charge ₹${Number(settings.lateFeePerDay).toFixed(2)} per day late.` : 'Library do not charge late fee penalty.',
      crown: true,
      onClick: () => openEditor('lateFeePerDay', settings.lateFeePerDay),
    },
    {
      key: 'msgTemplates',
      icon: '💬',
      bg: '#00C853',
      title: 'Msg Templates',
      sub: 'Manage msg & reminder templates',
      crown: true,
      onClick: () => openEditor('msgTemplates', ''),
    },
    {
      key: 'defaultPage',
      icon: '⊞',
      bg: '#0288D1',
      title: 'Default Start Page',
      sub: `${settings.defaultPage} — click to change`,
      crown: false,
      onClick: () => openEditor('defaultPage', settings.defaultPage),
    },
    {
      key: 'trialDays',
      icon: '⏱',
      bg: '#FF6D00',
      title: 'Your library offers a trial?',
      sub: settings.trialDays > 0 ? `Library offers ${settings.trialDays} day trial.` : 'No trial offered.',
      crown: false,
      onClick: () => openEditor('trialDays', settings.trialDays),
    },
    {
      key: 'waPref',
      icon: '🟢',
      bg: '#25D366',
      title: 'WhatsApp app preference',
      sub:
        settings.waPref === 'whatsapp'
          ? 'Always open standard WhatsApp.'
          : settings.waPref === 'business'
          ? 'Always open WhatsApp Business.'
          : 'You will be asked each time you share.',
      crown: false,
      onClick: () => openEditor('waPref', settings.waPref),
    },
    {
      key: 'clearCache',
      icon: '≡',
      bg: '#F42A2A',
      title: 'Clear cache & data',
      sub: 'Clear cache and storage data.',
      crown: false,
      onClick: handleClearCache,
    },
  ];

  function resolveLibraryId() {
    const direct =
      lib?.lib_id ||
      lib?.libId ||
      lib?.id ||
      lib?.library_id ||
      lib?.code ||
      cfg?.lib_id ||
      cfg?.libId ||
      cfg?.id ||
      cfg?.settings?.lib_id ||
      '';
    if (String(direct).trim()) return String(direct).trim();

    const storages = [localStorage, sessionStorage];
    for (const store of storages) {
      try {
        for (const k of Object.keys(store)) {
          const raw = store.getItem(k) || '';
          const trimmed = raw.trim();
          if (!trimmed) continue;
          if (/^(Lmxo|lib_)[A-Za-z0-9_-]+$/i.test(trimmed)) return trimmed;
          try {
            const parsed = JSON.parse(trimmed);
            const candidate =
              parsed?.lib_id ||
              parsed?.libId ||
              parsed?.library_id ||
              parsed?.id ||
              parsed?.lib?.lib_id ||
              parsed?.lib?.libId ||
              parsed?.lib?.id ||
              parsed?.library?.lib_id ||
              parsed?.library?.id;
            if (candidate) return String(candidate).trim();
          } catch {
            // ignore non-JSON
          }
        }
      } catch {
        // ignore storage access issues
      }
    }
    return '';
  }

  useEffect(() => {
    const targetLibId = resolveLibraryId();
    if (!targetLibId || !key) return;

    let cancelled = false;
    (async () => {
      try {
        const res = await fetch(
          `${url}/rest/v1/library_automation_settings?lib_id=eq.${encodeURIComponent(targetLibId)}&select=*`,
          {
            headers: {
              apikey: key,
              Authorization: `Bearer ${key}`,
            },
          }
        );
        if (!res.ok) return;
        const rows = await res.json();
        const row = Array.isArray(rows) ? rows[0] : null;
        if (row && !cancelled) {
          setAutoCfg({
            auto_email_enabled: row.auto_email_enabled ?? true,
            email_days_before: row.email_days_before ?? 2,
            email_days_after: row.email_days_after ?? 2,
            auto_admission_email: row.auto_admission_email ?? true,
            auto_wa_enabled: row.auto_wa_enabled ?? false,
            wa_days_before: row.wa_days_before ?? 2,
            wa_days_after: row.wa_days_after ?? 2,
            auto_admission_wa_receipt: row.auto_admission_wa_receipt ?? false,
            wa_phone_number_id: row.wa_phone_number_id || '',
            wa_access_token: row.wa_access_token || '',
          });
        }
      } catch {
        // ignore load error
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [url, key, lib, cfg]);

  async function handleSaveAutomation(e) {
    e.preventDefault();
    setAutoMsg('');

    const targetLibId = resolveLibraryId();
    if (!targetLibId) {
      setAutoMsg('Library ID नहीं मिली। पेज रीलोड करके दोबारा कोशिश करें।');
      return;
    }
    if (!key) {
      setAutoMsg('Supabase API key missing.');
      return;
    }

    const phoneId = String(autoCfg.wa_phone_number_id || '').trim();
    const token = String(autoCfg.wa_access_token || '').trim();
    const hasWaKey = Boolean(phoneId && token);

    const payload = {
      lib_id: targetLibId,
      auto_email_enabled: Boolean(autoCfg.auto_email_enabled),
      email_days_before: Math.max(0, Number(autoCfg.email_days_before ?? 2) || 0),
      email_days_after: Math.max(0, Number(autoCfg.email_days_after ?? 2) || 0),
      auto_admission_email: Boolean(autoCfg.auto_admission_email),
      auto_wa_enabled: Boolean(autoCfg.auto_wa_enabled && hasWaKey),
      wa_days_before: Math.max(0, Number(autoCfg.wa_days_before ?? 2) || 0),
      wa_days_after: Math.max(0, Number(autoCfg.wa_days_after ?? 2) || 0),
      auto_admission_wa_receipt: Boolean(autoCfg.auto_admission_wa_receipt && hasWaKey),
      wa_phone_number_id: phoneId || null,
      wa_access_token: token || null,
      updated_at: new Date().toISOString(),
    };

    setAutoBusy(true);
    try {
      const res = await fetch(`${url}/rest/v1/library_automation_settings?on_conflict=lib_id`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: key,
          Authorization: `Bearer ${key}`,
          Prefer: 'resolution=merge-duplicates,return=representation',
        },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errText = await res.text();
        setAutoMsg(errText || `HTTP ${res.status}`);
        return;
      }

      setAutoCfg((prev) => ({
        ...prev,
        auto_wa_enabled: payload.auto_wa_enabled,
        auto_admission_wa_receipt: payload.auto_admission_wa_receipt,
      }));
      setAutoMsg(
        hasWaKey
          ? 'Automation settings saved (API Auto enabled where checked).'
          : 'Automation settings saved (WhatsApp Manual mode active; add API keys to enable Auto WA).'
      );
    } catch (err) {
      setAutoMsg(err?.message || 'Unexpected error');
    } finally {
      setAutoBusy(false);
    }
  }

  async function handleChangePassword(e) {
    e.preventDefault();
    setPassMsg('');

    if (!canChangePassword) {
      setPassMsg('पासवर्ड बदलने का अधिकार सिर्फ़ Admin / Owner के पास है।');
      return;
    }
    if (newPass.length < 6) {
      setPassMsg('नया पासवर्ड कम से कम 6 अक्षरों का होना चाहिए।');
      return;
    }
    if (newPass !== confirmPass) {
      setPassMsg('नया पासवर्ड और कन्फ़र्म पासवर्ड मेल नहीं खा रहे हैं।');
      return;
    }

    const targetLibId = resolveLibraryId();
    if (!targetLibId) {
      setPassMsg('Library ID नहीं मिली। पेज रीलोड करके दोबारा कोशिश करें।');
      return;
    }

    if (!key) {
      setPassMsg('Supabase API key missing.');
      return;
    }

    setPassBusy(true);
    try {
      const res = await fetch(`${url}/rest/v1/rpc/change_library_password`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: key,
          Authorization: `Bearer ${key}`,
        },
        body: JSON.stringify({
          p_lib_id: targetLibId,
          p_role: activeRole,
          p_current_password: curPass,
          p_new_password: newPass,
        }),
      });

      const rawText = await res.text();
      let data = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = { error: rawText };
      }

      if (!res.ok) {
        setPassMsg(data?.message || data?.error || `HTTP ${res.status}`);
        return;
      }
      if (data && data.ok === false) {
        setPassMsg(data?.error || 'पासवर्ड अपडेट नहीं हो सका।');
        return;
      }

      setCurPass('');
      setNewPass('');
      setConfirmPass('');
      setPassMsg('पासवर्ड सफलतापूर्वक बदल गया।');
    } catch (err) {
      setPassMsg(err?.message || 'Unexpected error');
    } finally {
      setPassBusy(false);
    }
  }

  return (
    <div style={{ background: '#F0F6FA', minHeight: '100vh', padding: '16px 14px 90px', fontFamily: 'system-ui, -apple-system, sans-serif' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', position: 'relative', marginBottom: 16 }}>
        {onBack && (
          <button
            onClick={onBack}
            style={{ position: 'absolute', left: 0, background: 'none', border: 'none', fontSize: 22, cursor: 'pointer', color: '#1e293b' }}
          >
            ←
          </button>
        )}
        <h2 style={{ margin: 0, fontSize: 24, fontWeight: 700, color: '#111827' }}>Settings</h2>
      </div>

      <div style={{ background: '#FFFFFF', borderRadius: 24, padding: '18px 16px', boxShadow: '0 4px 20px rgba(15, 23, 42, 0.05)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, paddingBottom: 18, borderBottom: '1px solid #f1f5f9', marginBottom: 8 }}>
          <div style={{ width: 46, height: 46, borderRadius: '50%', background: '#0f172a', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#fff', fontWeight: 700, fontSize: 18, flexShrink: 0 }}>
            {(lib?.name || 'L').charAt(0).toUpperCase()}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
              <span style={{ fontSize: 16, fontWeight: 700, color: '#111827', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                {lib?.name || 'S R library self study centre'}
              </span>
              <span style={{ fontSize: 11, background: '#FEF3C7', borderRadius: '50%', padding: '2px 5px' }}>👑</span>
            </div>
            <div style={{ fontSize: 12, color: '#64748b', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', marginTop: 2 }}>
              {lib?.address || 'Library address not set'}
            </div>
          </div>
          <span style={{ color: '#0288D1', fontSize: 18, fontWeight: 700 }}>⌄</span>
        </div>

        {items.map((it) => (
          <div
            key={it.key}
            onClick={it.onClick}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 14,
              padding: '13px 4px',
              cursor: 'pointer',
              borderRadius: 12,
              transition: 'background 0.15s',
            }}
          >
            <div
              style={{
                width: 44,
                height: 44,
                borderRadius: '50%',
                background: it.bg,
                color: '#FFFFFF',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: 20,
                fontWeight: 700,
                flexShrink: 0,
              }}
            >
              {it.icon}
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <span style={{ fontSize: 15.5, fontWeight: 600, color: '#111827' }}>{it.title}</span>
                {it.crown && (
                  <span style={{ fontSize: 10, background: '#FEF3C7', borderRadius: '50%', padding: '2px 5px' }}>👑</span>
                )}
              </div>
              <div style={{ fontSize: 13, color: '#64748b', marginTop: 2 }}>{it.sub}</div>
            </div>
          </div>
        ))}
      </div>

      {/* Email & WhatsApp Automation (Auto vs Manual) */}
      <form
        onSubmit={handleSaveAutomation}
        style={{
          marginTop: 20,
          padding: 16,
          borderRadius: 14,
          border: '1px solid #e2e8f0',
          background: '#FFFFFF',
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 16, color: '#111827' }}>
          Email & WhatsApp Automation (Auto vs Manual)
        </div>
        <div style={{ fontSize: 12, color: '#64748b' }}>
          Default Manual buttons keep working. Add Meta WhatsApp Cloud API keys only for libraries that want Auto WA.
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={autoCfg.auto_email_enabled}
            onChange={(e) => setAutoCfg({ ...autoCfg, auto_email_enabled: e.target.checked })}
          />
          Auto Email Renewal Reminder (unchecked = Manual)
        </label>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="number"
            min={0}
            value={autoCfg.email_days_before}
            onChange={(e) => setAutoCfg({ ...autoCfg, email_days_before: e.target.value })}
            placeholder="Email days before"
            style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <input
            type="number"
            min={0}
            value={autoCfg.email_days_after}
            onChange={(e) => setAutoCfg({ ...autoCfg, email_days_after: e.target.value })}
            placeholder="Email days after"
            style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={autoCfg.auto_admission_email}
            onChange={(e) => setAutoCfg({ ...autoCfg, auto_admission_email: e.target.checked })}
          />
          Auto Admission Confirmation Email
        </label>

        <hr style={{ width: '100%', border: 'none', borderTop: '1px solid #e2e8f0', margin: '4px 0' }} />

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={autoCfg.auto_wa_enabled}
            onChange={(e) => setAutoCfg({ ...autoCfg, auto_wa_enabled: e.target.checked })}
          />
          Auto WhatsApp Renewal Reminder (requires API key)
        </label>

        <div style={{ display: 'flex', gap: 8 }}>
          <input
            type="number"
            min={0}
            value={autoCfg.wa_days_before}
            onChange={(e) => setAutoCfg({ ...autoCfg, wa_days_before: e.target.value })}
            placeholder="WA days before"
            style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
          <input
            type="number"
            min={0}
            value={autoCfg.wa_days_after}
            onChange={(e) => setAutoCfg({ ...autoCfg, wa_days_after: e.target.value })}
            placeholder="WA days after"
            style={{ flex: 1, padding: 8, borderRadius: 8, border: '1px solid #cbd5e1' }}
          />
        </div>

        <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 14 }}>
          <input
            type="checkbox"
            checked={autoCfg.auto_admission_wa_receipt}
            onChange={(e) => setAutoCfg({ ...autoCfg, auto_admission_wa_receipt: e.target.checked })}
          />
          Auto Send Fee Receipt on WhatsApp after Admission Confirm
        </label>

        <input
          type="text"
          value={autoCfg.wa_phone_number_id}
          onChange={(e) => setAutoCfg({ ...autoCfg, wa_phone_number_id: e.target.value })}
          placeholder="Meta WhatsApp Phone Number ID (optional)"
          style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
        />
        <input
          type="password"
          value={autoCfg.wa_access_token}
          onChange={(e) => setAutoCfg({ ...autoCfg, wa_access_token: e.target.value })}
          placeholder="Meta WhatsApp Access Token (optional)"
          style={{ padding: 9, borderRadius: 8, border: '1px solid #cbd5e1' }}
        />

        <button
          type="submit"
          disabled={autoBusy}
          style={{ padding: '10px 14px', borderRadius: 8, border: 'none', background: '#0f172a', color: '#fff', fontWeight: 600, cursor: 'pointer' }}
        >
          {autoBusy ? 'Saving...' : 'Save Automation Settings'}
        </button>
        {autoMsg && <div style={{ fontSize: 13, color: '#334155' }}>{autoMsg}</div>}
      </form>

      <div
        style={{
          marginTop: 20,
          padding: 16,
          borderRadius: 14,
          border: '1px solid #e2e8f0',
          background: '#f8fafc',
        }}
      >
        <div style={{ fontWeight: 700, fontSize: 15, marginBottom: 8 }}>
          Change Password
        </div>

        {canChangePassword ? (
          <form
            onSubmit={handleChangePassword}
            style={{ display: 'flex', flexDirection: 'column', gap: 10 }}
          >
            <input
              type="password"
              placeholder="Current Password"
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="New Password"
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              required
            />
            <input
              type="password"
              placeholder="Confirm New Password"
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              required
            />
            <button type="submit" disabled={passBusy}>
              {passBusy ? 'Updating...' : 'Update Password'}
            </button>
            {passMsg && <div style={{ fontSize: 13 }}>{passMsg}</div>}
          </form>
        ) : (
          <div style={{ fontSize: 13, color: '#475569' }}>
            पासवर्ड बदलने का अधिकार सिर्फ़ Admin / Owner के पास है।
          </div>
        )}
      </div>

      {editing && (
        <div
          onClick={() => setEditing(null)}
          style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.45)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 999, padding: 16 }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{ background: '#fff', borderRadius: 18, padding: 20, width: '100%', maxWidth: 360, boxShadow: '0 10px 30px rgba(0,0,0,0.2)' }}
          >
            {editing === 'regFee' || editing === 'lockerFee' || editing === 'lateFeePerDay' || editing === 'trialDays' ? (
              <>
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>
                  {editing === 'regFee' && 'Registration Fee (₹)'}
                  {editing === 'lockerFee' && 'Locker Fee (₹)'}
                  {editing === 'lateFeePerDay' && 'Late Fee Penalty / Day (₹)'}
                  {editing === 'trialDays' && 'Trial Days'}
                </h3>
                <input
                  type="number"
                  value={tempVal}
                  onChange={(e) => setTempVal(e.target.value)}
                  style={{ width: '100%', padding: 10, borderRadius: 10, border: '1px solid #cbd5e1', fontSize: 15, boxSizing: 'border-box', marginBottom: 14 }}
                />
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button onClick={() => setEditing(null)} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff' }}>Cancel</button>
                  <button onClick={() => saveSetting({ [editing]: Number(tempVal) || 0 })} style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#1E3A8A', color: '#fff', fontWeight: 600 }}>Save</button>
                </div>
              </>
            ) : null}

            {editing === 'defaultPage' && (
              <>
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>Default Start Page</h3>
                {['Dashboard', 'Students', 'Seat Map', 'Account'].map((pg) => (
                  <div
                    key={pg}
                    onClick={() => saveSetting({ defaultPage: pg })}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      marginBottom: 6,
                      cursor: 'pointer',
                      background: settings.defaultPage === pg ? '#EFF6FF' : '#f8fafc',
                      color: settings.defaultPage === pg ? '#1E3A8A' : '#1e293b',
                      fontWeight: settings.defaultPage === pg ? 700 : 500,
                    }}
                  >
                    {pg}
                  </div>
                ))}
              </>
            )}

            {editing === 'waPref' && (
              <>
                <h3 style={{ margin: '0 0 12px', fontSize: 17 }}>WhatsApp App Preference</h3>
                {[
                  { id: 'ask', label: 'Ask each time I share' },
                  { id: 'whatsapp', label: 'Always use WhatsApp' },
                  { id: 'business', label: 'Always use WhatsApp Business' },
                ].map((opt) => (
                  <div
                    key={opt.id}
                    onClick={() => saveSetting({ waPref: opt.id })}
                    style={{
                      padding: '10px 12px',
                      borderRadius: 10,
                      marginBottom: 6,
                      cursor: 'pointer',
                      background: settings.waPref === opt.id ? '#ECFDF5' : '#f8fafc',
                      color: settings.waPref === opt.id ? '#059669' : '#1e293b',
                      fontWeight: settings.waPref === opt.id ? 700 : 500,
                    }}
                  >
                    {opt.label}
                  </div>
                ))}
              </>
            )}

            {editing === 'msgTemplates' && (
              <>
                <h3 style={{ margin: '0 0 10px', fontSize: 17 }}>Message Templates</h3>
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Fee Reminder Template</label>
                <textarea
                  rows={3}
                  value={tplRem}
                  onChange={(e) => setTplRem(e.target.value)}
                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, boxSizing: 'border-box', margin: '4px 0 10px' }}
                />
                <label style={{ fontSize: 12, fontWeight: 600, color: '#475569' }}>Receipt Template</label>
                <textarea
                  rows={3}
                  value={tplRec}
                  onChange={(e) => setTplRec(e.target.value)}
                  style={{ width: '100%', padding: 8, borderRadius: 8, border: '1px solid #cbd5e1', fontSize: 13, boxSizing: 'border-box', margin: '4px 0 14px' }}
                />
                <div style={{ display: 'flex', gap: 10, justifyContent: 'flex-end' }}>
                  <button onClick={() => setEditing(null)} style={{ padding: '8px 14px', borderRadius: 8, border: '1px solid #cbd5e1', background: '#fff' }}>Cancel</button>
                  <button onClick={() => saveSetting({ msgTemplates: { reminder: tplRem, receipt: tplRec } })} style={{ padding: '8px 16px', borderRadius: 8, border: 'none', background: '#059669', color: '#fff', fontWeight: 600 }}>Save Templates</button>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default SettingsSection;
