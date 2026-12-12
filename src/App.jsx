import React, { useEffect, useMemo, useState } from 'react';
import { supabase, isSupabaseConfigured } from './supabaseClient';
import AutoWhatsAppPanel from './components/AutoWhatsAppPanel.jsx';
import EbooksAttendancePanel from './components/EbooksAttendancePanel.jsx';
import {
  DAY_MS,
  toWa91,
  extract10Digit,
  daysRemaining,
  formatINR,
  isInAutoReminderWindow,
  computeRenewalSchedule,
  buildReceiptPayload
} from './securityUtils';

const VENDOR_UPI = import.meta.env.VITE_VENDOR_UPI || 'srlibrary@ybl';
const VENDOR_WHATSAPP = import.meta.env.VITE_VENDOR_WHATSAPP || '919244140220';
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'gyaan151@gmail.com';
const SUPPORT_MOBILE = import.meta.env.VITE_SUPPORT_MOBILE || '9244140220';

const DEFAULT_SHIFTS = [
  { n: 'Full-day 12 hours', f: 1200 },
  { n: 'Morning 6 hours', f: 700 },
  { n: 'Afternoon 6 hours', f: 700 },
  { n: 'Evening 6 hours', f: 500 }
];

const SAAS_PLANS = [
  { id: 'm199', name: 'Monthly Plan', seats: 'Up to 50 seats', days: 30, price: 199, badge: 'Starter' },
  { id: 'y2900', name: '1 Year Plan (Up to 50 Seats)', seats: 'Max 50 seats', days: 365, price: 2900, badge: 'Popular' },
  { id: 'y5900', name: '1 Year Unlimited Plan (100+ Seats)', seats: 'More than 100 seats', days: 365, price: 5900, badge: 'Best Value' }
];

export default function App() {
  const [session, setSession] = useState(null);
  const [authMode, setAuthMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [libNameInp, setLibNameInp] = useState('');
  const [ownerNameInp, setOwnerNameInp] = useState('');
  const [mobileInp, setMobileInp] = useState('');
  const [addrInp, setAddrInp] = useState('');
  const [authMsg, setAuthMsg] = useState('');

  const [tab, setTab] = useState('dash'); // 'dash' | 'students' | 'add' | 'account' | 'receipt' | 'super'
  const [library, setLibrary] = useState(null);
  const [students, setStudents] = useState([]);
  const [isSuperAdmin, setIsSuperAdmin] = useState(false);
  const [allLibraries, setAllLibraries] = useState([]);
  const [statusBanner, setStatusBanner] = useState('');

  // New Student Form state
  const [sName, setSName] = useState('');
  const [sPhone, setSPhone] = useState('');
  const [sEmail, setSEmail] = useState('');
  const [sAddr, setSAddr] = useState('');
  const [sShift, setSShift] = useState(DEFAULT_SHIFTS[0].n);
  const [sSeat, setSSeat] = useState('1');
  const [sFee, setSFee] = useState(1200);
  const [sJoinDate, setSJoinDate] = useState(() => new Date().toISOString().slice(0, 10));

  // Student Profile & Renewal state
  const [selectedStudentId, setSelectedStudentId] = useState(null);
  const [renDate, setRenDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [renMonths, setRenMonths] = useState(1);
  const [renFee, setRenFee] = useState(1200);
  const [renMode, setRenMode] = useState('Cash');
  const [receiptStudent, setReceiptStudent] = useState(null);

  // Password reset & Library Notification state
  const [resetEmailInp, setResetEmailInp] = useState('');
  const [noticeTitle, setNoticeTitle] = useState('');
  const [noticeBody, setNoticeBody] = useState('');

  // Direct WhatsApp & Auto Email config state
  const [waDirectEnabled, setWaDirectEnabled] = useState(false);
  const [waApiUrl, setWaApiUrl] = useState('');
  const [waApiToken, setWaApiToken] = useState('');
  const [resendApiKey, setResendApiKey] = useState('');
  const [resendFromEmail, setResendFromEmail] = useState('Library Manager <onboarding@resend.dev>');
  const [resendReplyTo, setResendReplyTo] = useState(SUPPORT_EMAIL);
  const [autoEmailEnabled, setAutoEmailEnabled] = useState(true);
  const [testMailTo, setTestMailTo] = useState('');

  const localStorageKey = useMemo(() => {
    const uid = session?.user?.id || 'guest';
    return `lm_secure_cache_${uid}`;
  }, [session]);

  function persistLocalCache(nextLib, nextStudents) {
    try {
      localStorage.setItem(localStorageKey, JSON.stringify({ library: nextLib, students: nextStudents }));
    } catch (_) {}
  }

  async function syncToSupabase(nextLib, nextStudents) {
    persistLocalCache(nextLib, nextStudents);
    if (!supabase || !session?.user?.id || !nextLib) return;
    const uid = session.user.id;
    try {
      await supabase.from('libraries').upsert({
        id: nextLib.id,
        owner_uid: uid,
        name: nextLib.name,
        owner_name: nextLib.owner_name || '',
        mobile: nextLib.mobile,
        address: nextLib.address,
        upi: nextLib.upi || '',
        policy: nextLib.policy || 'NO REFUND: Fees once paid are non-refundable.',
        prefix: nextLib.prefix || 'LIB',
        seq: nextLib.seq || 0,
        wa_config: nextLib.wa_config || {},
        email_config: nextLib.email_config || {},
        subscription: nextLib.subscription || {},
        updated_at: Date.now()
      });
      if (Array.isArray(nextStudents) && nextStudents.length) {
        const rows = nextStudents.map((st) => ({
          id: st.id,
          library_id: nextLib.id,
          owner_uid: uid,
          sid: st.sid || '',
          name: st.name,
          phone_91: toWa91(st.phone_91),
          email: st.email || '',
          address: st.address || '',
          shift: st.shift,
          seat: st.seat || '',
          fee: Number(st.fee || 0),
          join_ts: Number(st.join_ts || Date.now()),
          exp_ts: Number(st.exp_ts || Date.now() + 30 * DAY_MS),
          status: st.status || 'ok',
          paid: st.paid || [],
          pens: st.pens || [],
          meta: st.meta || {},
          updated_at: Date.now()
        }));
        await supabase.from('students').upsert(rows);
      }
    } catch (err) {
      setStatusBanner(`Cloud sync notice: ${err.message}`);
    }
  }

  async function loadUserWorkspace(activeSession) {
    const uid = activeSession.user.id;
    let cached = null;
    try {
      cached = JSON.parse(localStorage.getItem(`lm_secure_cache_${uid}`) || 'null');
    } catch (_) {}

    if (!supabase || !isSupabaseConfigured) {
      const fallbackLib = cached?.library || {
        id: `LIB_${uid.slice(0, 8)}`,
        owner_uid: uid,
        name: 'My Library',
        owner_name: 'Owner',
        mobile: '9244140220',
        address: 'Indore, MP',
        prefix: 'LIB',
        seq: 0,
        subscription: { plan: 'Free Trial (30 Days)', exp: Date.now() + 30 * DAY_MS, seatsLimit: 50, trialUsed: true, manualLock: false }
      };
      setLibrary(fallbackLib);
      setStudents(cached?.students || []);
      return;
    }

    const { data: adminRow } = await supabase.from('super_admins').select('user_uid').eq('user_uid', uid).maybeSingle();
    const superFlag = Boolean(adminRow);
    setIsSuperAdmin(superFlag);
    if (superFlag) {
      const { data: libsData } = await supabase.from('libraries').select('*').order('updated_at', { ascending: false });
      setAllLibraries(libsData || []);
    }

    const { data: libRow } = await supabase.from('libraries').select('*').eq('owner_uid', uid).maybeSingle();
    if (libRow) {
      setLibrary(libRow);
      setWaDirectEnabled(Boolean(libRow.wa_config?.directEnabled));
      setWaApiUrl(libRow.wa_config?.apiUrl || '');
      setWaApiToken(libRow.wa_config?.apiToken || '');
      setResendApiKey(libRow.email_config?.resendApiKey || '');
      setResendFromEmail(libRow.email_config?.resendFromEmail || 'Library Manager <onboarding@resend.dev>');
      setResendReplyTo(libRow.email_config?.resendReplyTo || SUPPORT_EMAIL);
      setAutoEmailEnabled(libRow.email_config?.autoEmailEnabled !== false);

      const { data: stRows } = await supabase.from('students').select('*').eq('library_id', libRow.id).order('id', { ascending: false });
      const loadedStudents = stRows && stRows.length ? stRows : (cached?.students || []);
      setStudents(loadedStudents);
      persistLocalCache(libRow, loadedStudents);
    } else if (cached?.library) {
      setLibrary(cached.library);
      setStudents(cached.students || []);
    }
  }

  useEffect(() => {
    if (!supabase || !isSupabaseConfigured) return;
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session || null);
      if (data.session) loadUserWorkspace(data.session);
    });
    const { data: sub } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession || null);
      if (nextSession) loadUserWorkspace(nextSession);
      else {
        setLibrary(null);
        setStudents([]);
        setIsSuperAdmin(false);
      }
    });
    return () => sub?.subscription?.unsubscribe?.();
  }, []);

  async function handleAuthSubmit(e) {
    e.preventDefault();
    setAuthMsg('');
    if (!supabase || !isSupabaseConfigured) {
      setAuthMsg('Configure VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env first.');
      return;
    }
    if (authMode === 'login') {
      const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
      if (error) setAuthMsg(error.message);
    } else {
      if (!libNameInp.trim() || !addrInp.trim() || extract10Digit(mobileInp).length !== 10 || password.length < 6) {
        setAuthMsg('Please enter Library Name, Address, 10-digit Mobile, and Password (min 6 chars).');
        return;
      }
      const { data, error } = await supabase.auth.signUp({ email: email.trim(), password });
      if (error) {
        setAuthMsg(error.message);
        return;
      }
      const newUid = data?.user?.id;
      if (newUid) {
        const pre = libNameInp.trim().replace(/[^A-Za-z0-9]/g, '').slice(0, 3).toUpperCase() || 'LIB';
        const newLib = {
          id: `LIB_${Date.now().toString(36)}`,
          owner_uid: newUid,
          name: libNameInp.trim(),
          owner_name: ownerNameInp.trim() || 'Owner',
          mobile: toWa91(mobileInp),
          address: addrInp.trim(),
          prefix: pre,
          seq: 0,
          subscription: {
            plan: 'Free Trial (30 Days)',
            exp: Date.now() + 30 * DAY_MS,
            seatsLimit: 50,
            trialUsed: true,
            manualLock: false
          }
        };
        await supabase.from('libraries').insert(newLib);
      }
      setAuthMsg('Account created! Check email if confirmation is enabled, then sign in.');
    }
  }

  async function handleSignOut() {
    if (supabase) await supabase.auth.signOut();
    setSession(null);
    setTab('dash');
  }

  async function handlePasswordReset(targetEmailParam) {
    const targetMail = String(targetEmailParam || resetEmailInp || email || '').trim();
    if (!targetMail) {
      setAuthMsg('कृपया Password Reset लिंक के लिए अपना Email ID दर्ज करें।');
      setStatusBanner('कृपया Password Reset लिंक के लिए Email ID दर्ज करें।');
      return;
    }
    if (supabase && isSupabaseConfigured) {
      const { error } = await supabase.auth.resetPasswordForEmail(targetMail, {
        redirectTo: window.location.origin
      });
      if (error) {
        setAuthMsg(error.message);
        setStatusBanner(error.message);
        return;
      }
      // Also notify via Edge Function / Resend if deployed
      try {
        await supabase.functions.invoke('send-library-email', {
          body: {
            eventType: 'password_reset',
            to: targetMail,
            student_name: library?.owner_name || 'Library Owner',
            library_name: library?.name || 'Library Manager',
            from_email: SUPPORT_EMAIL,
            reply_to: SUPPORT_EMAIL
          }
        });
      } catch (_) {}
      setAuthMsg(`Password reset link ${targetMail} पर भेज दिया गया है ✓`);
      setStatusBanner(`Password reset link ${targetMail} पर भेज दिया गया है ✓`);
    } else {
      setAuthMsg('Supabase .env कॉन्फ़िगर करने के बाद Password Reset लिंक ईमेल पर भेजा जा सकेगा।');
    }
  }

  async function handleSendExpiryAlerts() {
    const expiringList = students.filter((st) => st.email && daysRemaining(st.exp_ts) <= 2);
    if (!expiringList.length) {
      setStatusBanner('अभी 2 दिन के भीतर समाप्त होने वाले या एक्सपायर्ड ईमेल वाले कोई छात्र नहीं हैं।');
      return;
    }
    for (const st of expiringList) {
      await sendLibraryEventEmail(st, library, 'membership_expiry');
    }
    setStatusBanner(`${expiringList.length} छात्र(ों) को Membership Expiry ईमेल भेज दिया गया है ✓`);
  }

  async function handleBroadcastNotice(e) {
    e.preventDefault();
    if (!noticeTitle.trim() || !noticeBody.trim()) return;
    const withEmail = students.filter((st) => st.email);
    if (!withEmail.length) {
      setStatusBanner('किसी भी छात्र की प्रोफ़ाइल में Email ID दर्ज नहीं है।');
      return;
    }
    for (const st of withEmail) {
      await sendLibraryEventEmail(
        st,
        library,
        'library_notification',
        `${noticeTitle.trim()} — ${library?.name || 'Library'}`,
        `नमस्ते ${st.name},

${noticeBody.trim()}

धन्यवाद,
${library?.name || 'Library'}`
      );
    }
    setNoticeTitle('');
    setNoticeBody('');
    setStatusBanner(`${withEmail.length} छात्र(ों) को सूचना ईमेल भेज दी गई है ✓`);
  }

  async function sendLibraryEventEmail(st, libObj, eventType = 'fee_payment', customSubject = '', customMessage = '') {
    if (!st?.email) return;
    const ec = libObj?.email_config || {};
    if (ec.autoEmailEnabled === false && eventType !== 'test_email') return;

    const senderFrom = ec.resendFromEmail || resendFromEmail || 'Library Manager <onboarding@resend.dev>';
    const replyToMail = ec.resendReplyTo || resendReplyTo || SUPPORT_EMAIL;
    const apiKeyVal = (ec.resendApiKey || resendApiKey || '').trim();

    const basePayload = buildReceiptPayload(st, libObj, replyToMail);
    const payload = {
      ...basePayload,
      eventType,
      from_email: senderFrom,
      reply_to: replyToMail,
      resend_api_key: apiKeyVal,
      subject: customSubject || basePayload.subject,
      message: customMessage || basePayload.message
    };

    if (supabase && isSupabaseConfigured) {
      try {
        const { data, error } = await supabase.functions.invoke('send-library-email', {
          body: payload
        });
        if (!error && data?.ok) {
          setStatusBanner(`Resend auto-email (${eventType}) sent to ${st.email} ✓`);
          return;
        }
        if (error || data?.error) {
          setStatusBanner(`Resend mail notice: ${data?.error || error?.message || 'Check Edge Function / API Key'}`);
          return;
        }
      } catch (err) {
        setStatusBanner(`Resend Edge Function error: ${err?.message || 'Network error'}`);
        return;
      }
    } else {
      setStatusBanner('Supabase .env not connected — configure VITE_SUPABASE_URL & deploy send-library-email Edge Function.');
    }
  }

  async function handleSendTestResendEmail() {
    const target = (testMailTo || session?.user?.email || SUPPORT_EMAIL).trim();
    if (!target) return;
    setStatusBanner(`Sending test Resend email to ${target}...`);
    await sendLibraryEventEmail(
      {
        id: Date.now(),
        sid: 'TEST-001',
        name: library?.owner_name || 'Library Admin',
        phone_91: toWa91(library?.mobile || SUPPORT_MOBILE),
        email: target,
        shift: 'Full-day 12 hours',
        seat: '1',
        fee: 1200,
        exp_ts: Date.now() + 30 * DAY_MS,
        paid: [{ d: Date.now(), amt: 1200, mode: 'UPI' }]
      },
      library,
      'test_email',
      `Test Email — ${library?.name || 'Library Manager'} (Resend Connected)`,
      `Hello! Your Resend email system is connected and working properly.
Reply-To: ${resendReplyTo || SUPPORT_EMAIL}
Library: ${library?.name || 'Library Manager'}`
    );
  }

  function sendReceiptEmailBackground(st, libObj) {
    return sendLibraryEventEmail(st, libObj, 'fee_payment');
  }

  function dispatchWhatsApp(st, messageText) {
    const waTarget = toWa91(st.phone_91);
    const waCfg = library?.wa_config || {};
    if (waCfg.directEnabled && waCfg.apiUrl && waCfg.apiToken) {
      setStatusBanner(`Sending direct WhatsApp message to ${st.name} (${waTarget})...`);
      fetch(waCfg.apiUrl.trim(), {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${waCfg.apiToken.trim()}`
        },
        body: JSON.stringify({
          to: waTarget,
          message: messageText,
          from: toWa91(library?.mobile || SUPPORT_MOBILE),
          libraryName: library?.name || 'Library'
        })
      }).then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        setStatusBanner(`Direct WhatsApp message sent to ${st.name} ✓`);
      }).catch(() => {
        window.open(`https://wa.me/${waTarget}?text=${encodeURIComponent(messageText)}`, '_blank', 'noopener');
      });
      return;
    }
    window.open(`https://wa.me/${waTarget}?text=${encodeURIComponent(messageText)}`, '_blank', 'noopener');
  }

  async function handleSaveAdmission(e) {
    e.preventDefault();
    const tenDigit = extract10Digit(sPhone);
    if (!sName.trim() || tenDigit.length !== 10 || !library) {
      setStatusBanner('Please enter valid Student Name and 10-digit WhatsApp number.');
      return;
    }
    const nextSeq = (library.seq || 0) + 1;
    const sid = `${library.prefix || 'LIB'}-${String(nextSeq).padStart(4, '0')}`;
    const joinTs = sJoinDate ? new Date(`${sJoinDate}T00:00:00`).getTime() : Date.now();
    const expDate = new Date(joinTs);
    expDate.setMonth(expDate.getMonth() + 1);

    const newStudent = {
      id: Date.now(),
      library_id: library.id,
      owner_uid: session?.user?.id || library.owner_uid,
      sid,
      name: sName.trim(),
      phone_91: `91${tenDigit}`, // Stored directly with 91 prefix; no phone contact save needed
      email: sEmail.trim(),
      address: sAddr.trim(),
      shift: sShift,
      seat: sSeat.trim(),
      fee: Number(sFee) || 1200,
      join_ts: joinTs,
      exp_ts: expDate.getTime(),
      status: 'ok',
      paid: [{ d: Date.now(), amt: Number(sFee) || 1200, mode: 'Cash' }],
      pens: [],
      meta: {}
    };

    const updatedLib = { ...library, seq: nextSeq };
    const updatedStudents = [newStudent, ...students];
    setLibrary(updatedLib);
    setStudents(updatedStudents);
    setSelectedStudentId(newStudent.id);
    setRenFee(newStudent.fee);
    setRenDate(new Date().toISOString().slice(0, 10));
    setReceiptStudent(newStudent);
    setTab('receipt');
    sendLibraryEventEmail(newStudent, updatedLib, 'student_registration');
    await syncToSupabase(updatedLib, updatedStudents);
    setSName('');
    setSPhone('');
    setSEmail('');
    setSAddr('');
  }

  async function handleConfirmExpiryReleaseSeat(studentId) {
    const target = students.find((x) => x.id === studentId);
    if (!target || !library) return;
    const releasedStudent = {
      ...target,
      seat: '',
      status: 'deactive'
    };
    const nextStudents = students.map((x) => (x.id === target.id ? releasedStudent : x));
    setStudents(nextStudents);
    await syncToSupabase(library, nextStudents);
    setStatusBanner(`Seat released & expiry confirmed for ${target.name} ✓`);
  }

  async function handleToggleStudentActive(studentId) {
    const target = students.find((x) => x.id === studentId);
    if (!target || !library) return;
    const isCurrentlyDeactivated = target.status === 'deactive';
    const nextStatus = isCurrentlyDeactivated ? 'ok' : 'deactive';
    const updatedStudent = {
      ...target,
      status: nextStatus
    };
    const nextStudents = students.map((x) => (x.id === target.id ? updatedStudent : x));
    setStudents(nextStudents);
    await syncToSupabase(library, nextStudents);
    setStatusBanner(
      nextStatus === 'deactive'
        ? `${target.name} ko Deactive kar diya gaya hai (Auto WA / Reminders paused) ✓`
        : `${target.name} ko dubara Active kar diya gaya hai ✓`
    );
  }

  async function handleStudentRenewal(e) {
    e.preventDefault();
    const target = students.find((x) => x.id === selectedStudentId);
    if (!target || !library) return;

    const schedule = computeRenewalSchedule(target.exp_ts, renDate, renMonths, Date.now());
    const finalFee = Number(renFee) > 0 ? Number(renFee) : Number(target.fee);

    const renewedStudent = {
      ...target,
      fee: finalFee,
      join_ts: schedule.joinTs,
      exp_ts: schedule.expTs,
      status: 'ok',
      pens: [],
      paid: [
        ...(Array.isArray(target.paid) ? target.paid : []),
        { d: Date.now(), amt: finalFee, mode: renMode, months: schedule.months }
      ]
    };

    const nextStudents = students.map((x) => (x.id === target.id ? renewedStudent : x));
    setStudents(nextStudents);
    setReceiptStudent(renewedStudent);
    setTab('receipt');
    sendLibraryEventEmail(renewedStudent, library, 'fee_payment');
    await syncToSupabase(library, nextStudents);
    setStatusBanner(`Renewal updated for ${renewedStudent.name} & receipt generated ✓`);
  }

  async function handleSaveGatewaySettings(e) {
    e.preventDefault();
    if (!library) return;
    const updatedLib = {
      ...library,
      wa_config: {
        directEnabled: waDirectEnabled,
        apiUrl: waApiUrl.trim(),
        apiToken: waApiToken.trim()
      },
      email_config: {
        autoEmailEnabled,
        resendApiKey: resendApiKey.trim(),
        resendFromEmail: resendFromEmail.trim() || 'Library Manager <onboarding@resend.dev>',
        resendReplyTo: resendReplyTo.trim() || SUPPORT_EMAIL
      }
    };
    setLibrary(updatedLib);
    await syncToSupabase(updatedLib, students);
    setStatusBanner('WhatsApp & Auto-Email settings saved securely ✓');
  }

  const metrics = useMemo(() => {
    const now = Date.now();
    let active = 0;
    let expired = 0;
    let dueAmount = 0;
    let collected = 0;
    const curMonth = new Date(now).getMonth();
    const curYear = new Date(now).getFullYear();

    students.forEach((st) => {
      if (st.status === 'deactive') {
        (st.paid || []).forEach((p) => {
          const pd = new Date(p.d);
          if (pd.getMonth() === curMonth && pd.getFullYear() === curYear) {
            collected += Number(p.amt || 0);
          }
        });
        return;
      }
      const rem = daysRemaining(st.exp_ts, now);
      if (rem < 0) {
        expired += 1;
        dueAmount += Number(st.fee || 0);
      } else {
        active += 1;
      }
      (st.paid || []).forEach((p) => {
        const pd = new Date(p.d);
        if (pd.getMonth() === curMonth && pd.getFullYear() === curYear) {
          collected += Number(p.amt || 0);
        }
      });
    });

    const autoWindowStudents = students.filter((st) => st.status !== 'deactive' && isInAutoReminderWindow(st.exp_ts, now));
    return { active, expired, dueAmount, collected, autoWindowStudents };
  }, [students]);

  const selectedStudent = useMemo(
    () => students.find((x) => x.id === selectedStudentId) || null,
    [students, selectedStudentId]
  );

  if (!session && isSupabaseConfigured) {
    return (
      <div style={{ maxWidth: 440, margin: '40px auto', padding: 16, fontFamily: 'system-ui, sans-serif' }}>
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 16, padding: 20 }}>
          <h2 style={{ marginTop: 0 }}>Library Manager SaaS (React + Supabase)</h2>
          <p style={{ color: '#475569', fontSize: 14 }}>
            {authMode === 'login' ? 'Sign in with your Supabase account to access your secured library.' : 'Create your new Library Owner account.'}
          </p>
          <form onSubmit={handleAuthSubmit}>
            {authMode === 'signup' && (
              <>
                <label>Library Name *</label>
                <input value={libNameInp} onChange={(e) => setLibNameInp(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
                <label>Owner Name</label>
                <input value={ownerNameInp} onChange={(e) => setOwnerNameInp(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 10 }} />
                <label>Mobile Number (10 digits) *</label>
                <input value={mobileInp} onChange={(e) => setMobileInp(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
                <label>Library Address *</label>
                <input value={addrInp} onChange={(e) => setAddrInp(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
              </>
            )}
            <label>Email *</label>
            <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
            <label>Password *</label>
            <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 12 }} />
            <button type="submit" style={{ width: '100%', padding: 12, background: '#2563eb', color: '#fff', border: 0, borderRadius: 10, fontWeight: 600 }}>
              {authMode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
          {authMsg && <p style={{ color: '#dc2626', fontSize: 13 }}>{authMsg}</p>}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: 12, flexWrap: 'wrap', gap: 8 }}>
            <button
              type="button"
              onClick={() => setAuthMode(authMode === 'login' ? 'signup' : 'login')}
              style={{ background: 'none', border: 0, color: '#2563eb', cursor: 'pointer', padding: 0 }}
            >
              {authMode === 'login' ? 'Create a new library account' : 'Already have an account? Sign in'}
            </button>
            {authMode === 'login' && (
              <button
                type="button"
                onClick={() => handlePasswordReset(email)}
                style={{ background: 'none', border: 0, color: '#dc2626', cursor: 'pointer', padding: 0, fontSize: 13 }}
              >
                Forgot Password? (Reset Link)
              </button>
            )}
          </div>
        </div>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 680, margin: '0 auto', padding: '16px 14px 88px', fontFamily: 'system-ui, sans-serif' }}>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
        <div>
          <h2 style={{ margin: 0 }}>{library?.name || 'Library Manager'}</h2>
          <small style={{ color: '#64748b' }}>Secured React + Supabase RLS · {library?.address || ''}</small>
        </div>
        <div style={{ display: 'flex', gap: 8 }}>
          {isSuperAdmin && (
            <button onClick={() => setTab('super')} style={{ padding: '8px 12px', background: '#111827', color: '#fff', border: 0, borderRadius: 8 }}>
              Super Admin
            </button>
          )}
          <button onClick={handleSignOut} style={{ padding: '8px 12px', background: '#dc2626', color: '#fff', border: 0, borderRadius: 8 }}>
            Sign Out
          </button>
        </div>
      </header>

      {statusBanner && (
        <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', color: '#1e3a8a', padding: 10, borderRadius: 10, marginBottom: 12, fontSize: 13 }}>
          {statusBanner}
        </div>
      )}

      {tab === 'dash' && (
        <div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginBottom: 12 }}>
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14 }}>
              <span>Total Students</span>
              <b style={{ display: 'block', fontSize: 22 }}>{students.length}</b>
            </div>
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14 }}>
              <span>Active</span>
              <b style={{ display: 'block', fontSize: 22, color: '#16a34a' }}>{metrics.active}</b>
            </div>
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14 }}>
              <span>Expired</span>
              <b style={{ display: 'block', fontSize: 22, color: '#dc2626' }}>{metrics.expired}</b>
            </div>
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14 }}>
              <span>Collected This Month</span>
              <b style={{ display: 'block', fontSize: 22, color: '#16a34a' }}>{formatINR(metrics.collected)}</b>
            </div>
          </div>

          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, marginBottom: 12 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 8, flexWrap: 'wrap' }}>
              <b>⚡ 2-Day Pre &amp; 2-Day Post-Expiry Auto WA ({metrics.autoWindowStudents.length})</b>
              <button
                type="button"
                onClick={handleSendExpiryAlerts}
                style={{ padding: '6px 10px', fontSize: 12, background: '#7c3aed', color: '#fff', border: 0, borderRadius: 8 }}
              >
                ✉️ Send Expiry Emails
              </button>
            </div>
            <AutoWhatsAppPanel students={students} library={library} onReleaseSeat={handleConfirmExpiryReleaseSeat} onSendWhatsApp={(st, msg) => {
              dispatchWhatsApp(st, msg);
              const rem = Math.ceil((Number(st.exp_ts || 0) - Date.now()) / DAY_MS);
              const evType = rem < 0 ? 'membership_expiry' : 'fee_reminder';
              sendLibraryEventEmail(st, library, evType, '', msg);
            }} />
          <EbooksAttendancePanel students={students} library={library} onSendWhatsApp={dispatchWhatsApp} />
          {false && metrics.autoWindowStudents.length === 0 ? (
              <p style={{ color: '#64748b', fontSize: 13, marginBottom: 0 }}>No students in the -2 to +2 day renewal window today.</p>
            ) : (
              metrics.autoWindowStudents.map((st) => {
                const msg = `Hello ${st.name}, your membership at ${library?.name || 'Library'} (Seat ${st.seat || '-'}) expires on ${new Date(st.exp_ts).toLocaleDateString('en-IN')}. Fee: ${formatINR(st.fee)}.`;
                return (
                  <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed #e2e8f0', paddingTop: 8, marginTop: 8 }}>
                    <div>
                      <strong>{st.name}</strong> ({toWa91(st.phone_91)})<br />
                      <small style={{ color: '#64748b' }}>Fee: {formatINR(st.fee)}</small>
                    </div>
                    <button onClick={() => dispatchWhatsApp(st, msg)} style={{ padding: '6px 12px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 8 }}>
                      Send WA
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {tab === 'students' && (
        <div>
          {students.length === 0 ? (
            <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
              No students added yet. Tap <b>Add</b> to create an admission.
            </div>
          ) : (
            students.map((st) => (
              <div key={st.id} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, marginBottom: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                  <div>
                    <b style={{ fontSize: 16 }}>{st.name}</b> <small>({st.sid || '-'})</small>{' '}
                    <span
                      style={{
                        fontSize: 11,
                        padding: '2px 8px',
                        borderRadius: 99,
                        fontWeight: 700,
                        background: st.status === 'deactive' ? '#fee2e2' : '#dcfce7',
                        color: st.status === 'deactive' ? '#991b1b' : '#166534'
                      }}
                    >
                      {st.status === 'deactive' ? 'Deactive' : 'Active'}
                    </span>
                    <br />
                    <small style={{ color: '#64748b' }}>WhatsApp: {toWa91(st.phone_91)} · Seat {st.seat || '-'} · {st.shift}</small><br />
                    <small style={{ color: '#64748b' }}>Valid till: {new Date(st.exp_ts).toLocaleDateString('en-IN')}</small>
                  </div>
                  <b>{formatINR(st.fee)}</b>
                </div>
                <div style={{ marginTop: 10, display: 'flex', gap: 8 }}>
                  <button
                    onClick={() => {
                      setSelectedStudentId(st.id);
                      setRenFee(st.fee);
                      setRenMonths(1);
                      setRenDate(new Date().toISOString().slice(0, 10));
                      setTab('profile');
                    }}
                    style={{ padding: '7px 12px', background: '#2563eb', color: '#fff', border: 0, borderRadius: 8 }}
                  >
                    Open Profile &amp; Renewal
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {tab === 'add' && (
        <form onSubmit={handleSaveAdmission} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
          <h3 style={{ marginTop: 0 }}>New Student Admission</h3>
          <label>Student Name *</label>
          <input value={sName} onChange={(e) => setSName(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>WhatsApp No (10 digits; automatically saved with 91) *</label>
          <input value={sPhone} onChange={(e) => setSPhone(e.target.value)} placeholder="9876543210" required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>Email ID (for automatic receipt from {SUPPORT_EMAIL})</label>
          <input type="email" value={sEmail} onChange={(e) => setSEmail(e.target.value)} placeholder="student@example.com" style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>Address</label>
          <input value={sAddr} onChange={(e) => setSAddr(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>Shift</label>
          <select value={sShift} onChange={(e) => setSShift(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 10 }}>
            {DEFAULT_SHIFTS.map((sh) => <option key={sh.n} value={sh.n}>{sh.n} (₹{sh.f})</option>)}
          </select>
          <label>Seat No</label>
          <input value={sSeat} onChange={(e) => setSSeat(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>Monthly Fee (₹) *</label>
          <input type="number" value={sFee} onChange={(e) => setSFee(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>Admission Date</label>
          <input type="date" value={sJoinDate} onChange={(e) => setSJoinDate(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 12 }} />
          <button type="submit" style={{ width: '100%', padding: 12, background: '#16a34a', color: '#fff', border: 0, borderRadius: 10, fontWeight: 600 }}>
            Save Admission &amp; Generate Receipt
          </button>
        </form>
      )}

      {tab === 'profile' && selectedStudent && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
          <button onClick={() => setTab('students')} style={{ marginBottom: 10, padding: '6px 10px', background: '#64748b', color: '#fff', border: 0, borderRadius: 8 }}>
            ‹ Back to Students
          </button>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 10, flexWrap: 'wrap', marginTop: 4 }}>
            <h3 style={{ margin: 0 }}>{selectedStudent.name} ({selectedStudent.sid || '-'})</h3>
            <button
              type="button"
              onClick={() => handleToggleStudentActive(selectedStudent.id)}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 8,
                padding: '7px 14px',
                borderRadius: 99,
                border: 0,
                fontWeight: 700,
                fontSize: 13,
                cursor: 'pointer',
                background: selectedStudent.status === 'deactive' ? '#fee2e2' : '#dcfce7',
                color: selectedStudent.status === 'deactive' ? '#991b1b' : '#166534'
              }}
            >
              <span
                style={{
                  width: 10,
                  height: 10,
                  borderRadius: '50%',
                  background: selectedStudent.status === 'deactive' ? '#dc2626' : '#16a34a',
                  display: 'inline-block'
                }}
              />
              {selectedStudent.status === 'deactive' ? 'Deactive (Tap to Activate)' : 'Active (Tap to Deactivate)'}
            </button>
          </div>
          <p style={{ color: '#475569', fontSize: 14 }}>
            Saved WhatsApp DB No: <b>{toWa91(selectedStudent.phone_91)}</b><br />
            Shift: <b>{selectedStudent.shift}</b> · Seat: <b>{selectedStudent.seat || '-'}</b><br />
            Current Admission Date: <b>{new Date(selectedStudent.join_ts).toLocaleDateString('en-IN')}</b><br />
            Current Valid Till: <b>{new Date(selectedStudent.exp_ts).toLocaleDateString('en-IN')}</b>
          </p>

          <form onSubmit={handleStudentRenewal} style={{ borderTop: '1px dashed #cbd5e1', paddingTop: 12, marginTop: 12 }}>
            <h4>🔁 Student Renewal (Next Month Fee &amp; Date Update)</h4>
            <label>New Admission / Renewal Date</label>
            <input type="date" value={renDate} onChange={(e) => setRenDate(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
            <label>Renewal Duration</label>
            <select value={renMonths} onChange={(e) => setRenMonths(Number(e.target.value))} style={{ width: '100%', padding: 10, marginBottom: 10 }}>
              <option value={1}>1 Month (Next Month)</option>
              <option value={2}>2 Months</option>
              <option value={3}>3 Months</option>
              <option value={6}>6 Months</option>
            </select>
            <label>Renewal Fee (₹)</label>
            <input type="number" value={renFee} onChange={(e) => setRenFee(e.target.value)} required style={{ width: '100%', padding: 10, marginBottom: 10 }} />
            <label>Payment Mode</label>
            <select value={renMode} onChange={(e) => setRenMode(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 12 }}>
              <option value="Cash">Cash</option>
              <option value="UPI">UPI</option>
            </select>
            <button type="submit" style={{ width: '100%', padding: 12, background: '#16a34a', color: '#fff', border: 0, borderRadius: 10, fontWeight: 600 }}>
              Update Student &amp; Generate Fee Receipt
            </button>
          </form>
        </div>
      )}

      {tab === 'receipt' && receiptStudent && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
          <h3 style={{ marginTop: 0 }}>✅ Fee Receipt Generated</h3>
          <pre style={{ background: '#f8fafc', padding: 12, borderRadius: 10, whiteSpace: 'pre-wrap', fontSize: 13 }}>
            {buildReceiptPayload(receiptStudent, library, SUPPORT_EMAIL).message}
          </pre>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button
              onClick={() => dispatchWhatsApp(receiptStudent, buildReceiptPayload(receiptStudent, library, SUPPORT_EMAIL).message)}
              style={{ padding: '10px 14px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 8 }}
            >
              Send Receipt on WhatsApp
            </button>
            <button
              onClick={() => sendReceiptEmailBackground(receiptStudent, library)}
              style={{ padding: '10px 14px', background: '#7c3aed', color: '#fff', border: 0, borderRadius: 8 }}
            >
              Send Email ({SUPPORT_EMAIL})
            </button>
          </div>
        </div>
      )}

      {tab === 'account' && (
        <form onSubmit={handleSaveGatewaySettings} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
          <h3 style={{ marginTop: 0 }}>Account · Direct WhatsApp &amp; Auto Email</h3>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <input type="checkbox" checked={waDirectEnabled} onChange={(e) => setWaDirectEnabled(e.target.checked)} />
            Send WhatsApp directly via Gateway API (no manual app switch)
          </label>
          <label>WhatsApp Gateway URL (HTTPS POST)</label>
          <input value={waApiUrl} onChange={(e) => setWaApiUrl(e.target.value)} placeholder="https://gateway.example.com/send" style={{ width: '100%', padding: 10, marginBottom: 10 }} />
          <label>WhatsApp API Token</label>
          <input type="password" value={waApiToken} onChange={(e) => setWaApiToken(e.target.value)} style={{ width: '100%', padding: 10, marginBottom: 14 }} />

          <h4>✉️ Resend Auto-Email System (Supabase Edge + Resend)</h4>
          <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
            <input type="checkbox" checked={autoEmailEnabled} onChange={(e) => setAutoEmailEnabled(e.target.checked)} />
            Enable Automatic Resend Emails (Admission, Renewal Receipt, Reminders, Expiry)
          </label>
          <label>Resend API Key (`re_...` — or set via `supabase secrets set RESEND_API_KEY`)</label>
          <input
            type="password"
            value={resendApiKey}
            onChange={(e) => setResendApiKey(e.target.value)}
            placeholder="re_xxxxxxxxxxxxxxxxxxxxxxxxx"
            style={{ width: '100%', padding: 10, marginBottom: 10 }}
          />
          <label>Resend Verified Sender (`From` Address)</label>
          <input
            value={resendFromEmail}
            onChange={(e) => setResendFromEmail(e.target.value)}
            placeholder="Library Manager <onboarding@resend.dev>"
            style={{ width: '100%', padding: 10, marginBottom: 10 }}
          />
          <label>Reply-To Gmail ID</label>
          <input
            type="email"
            value={resendReplyTo}
            onChange={(e) => setResendReplyTo(e.target.value)}
            placeholder="gyaan151@gmail.com"
            style={{ width: '100%', padding: 10, marginBottom: 12 }}
          />

          <button type="submit" style={{ width: '100%', padding: 12, background: '#2563eb', color: '#fff', border: 0, borderRadius: 10, fontWeight: 600 }}>
            Save Resend &amp; Gateway Settings
          </button>

          <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
            <input
              type="email"
              value={testMailTo}
              onChange={(e) => setTestMailTo(e.target.value)}
              placeholder={session?.user?.email || SUPPORT_EMAIL}
              style={{ flex: 1, padding: 10 }}
            />
            <button
              type="button"
              onClick={handleSendTestResendEmail}
              style={{ padding: '10px 14px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 10, fontWeight: 600 }}
            >
              Send Test Mail
            </button>
          </div>
          <p style={{ fontSize: 12, color: '#64748b', marginTop: 10 }}>
            Vendor UPI: {VENDOR_UPI} · WhatsApp: +{VENDOR_WHATSAPP} · Support: {SUPPORT_EMAIL} / +91 {SUPPORT_MOBILE}
          </p>
        </form>
      )}

      {tab === 'account' && (
        <>
          <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16, marginTop: 12 }}>
            <h4 style={{ marginTop: 0 }}>🔐 Password Reset Link (Supabase Auth + Resend)</h4>
            <label>Account Email ID</label>
            <input
              type="email"
              value={resetEmailInp || session?.user?.email || ''}
              onChange={(e) => setResetEmailInp(e.target.value)}
              placeholder="owner@example.com"
              style={{ width: '100%', padding: 10, marginBottom: 10 }}
            />
            <button
              type="button"
              onClick={() => handlePasswordReset(resetEmailInp || session?.user?.email)}
              style={{ width: '100%', padding: 10, background: '#dc2626', color: '#fff', border: 0, borderRadius: 8, fontWeight: 600 }}
            >
              Send Secure Password Reset Email
            </button>
          </div>

          <form onSubmit={handleBroadcastNotice} style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16, marginTop: 12 }}>
            <h4 style={{ marginTop: 0 }}>📢 Library Notification Email (All Students)</h4>
            <label>Notice Subject *</label>
            <input
              value={noticeTitle}
              onChange={(e) => setNoticeTitle(e.target.value)}
              placeholder="e.g. Holiday Notice / Timing Update"
              required
              style={{ width: '100%', padding: 10, marginBottom: 10 }}
            />
            <label>Notice Message *</label>
            <textarea
              value={noticeBody}
              onChange={(e) => setNoticeBody(e.target.value)}
              placeholder="सभी छात्रों के लिए महत्वपूर्ण सूचना..."
              required
              style={{ width: '100%', minHeight: 90, padding: 10, marginBottom: 10 }}
            />
            <button type="submit" style={{ width: '100%', padding: 10, background: '#7c3aed', color: '#fff', border: 0, borderRadius: 8, fontWeight: 600 }}>
              Send Notification Email to All Students
            </button>
          </form>
        </>
      )}

      {tab === 'super' && isSuperAdmin && (
        <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 16 }}>
          <h3 style={{ marginTop: 0 }}>Super Admin Panel ({allLibraries.length} Libraries)</h3>
          {allLibraries.map((lib) => (
            <div key={lib.id} style={{ borderTop: '1px dashed #e2e8f0', paddingTop: 10, marginTop: 10 }}>
              <b>{lib.name}</b> · {lib.mobile} · Plan: {lib.subscription?.plan || 'N/A'}
            </div>
          ))}
        </div>
      )}

      <nav style={{ position: 'fixed', left: 0, right: 0, bottom: 0, background: '#fff', borderTop: '1px solid #cbd5e1', display: 'flex' }}>
        {[
          ['dash', '📊 Dashboard'],
          ['students', '👥 Students'],
          ['add', '➕ Add'],
          ['account', '⚙️ Account']
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setTab(key)}
            style={{
              flex: 1,
              padding: 14,
              background: 'none',
              border: 0,
              fontWeight: tab === key ? 700 : 400,
              color: tab === key ? '#2563eb' : '#475569'
            }}
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}
