import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';

const D = 86400000;
const SB_URL = (import.meta.env.VITE_SUPABASE_URL || 'https://bcdagnpebhgjnzvullly.supabase.co').replace(/\/$/, '');
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_gUzlbbQzDQyc1xEU3uZ7Ag_CyiFg0YS';
const VENDOR_UPI = import.meta.env.VITE_VENDOR_UPI || 'srlibrary@ybl';
const VENDOR_WHATSAPP = import.meta.env.VITE_VENDOR_WHATSAPP || '919244140220';
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'gyaan151@gmail.com';
const SUPPORT_MOB = import.meta.env.VITE_SUPPORT_MOBILE || '9244140220';
const SUPER_ADMIN_MOB = import.meta.env.VITE_SUPER_ADMIN_MOBILE || '9244140220';

const SAAS_PLANS = [
  { id: 'm199', name: 'Monthly Plan', seats: 'Up to 50 seats', days: 30, price: 199, badge: 'Starter' },
  { id: 'y2900', name: '1 Year Plan (Up to 50 Seats)', seats: 'Max 50 seats', days: 365, price: 2900, badge: 'Popular' },
  { id: 'y5900', name: '1 Year Unlimited Plan (100+ Seats)', seats: 'More than 100 seats', days: 365, price: 5900, badge: 'Best Value' },
];

const DEFAULT_SHIFTS = [
  { n: 'Full-day 12 hours', f: 1200 },
  { n: 'Morning 6 hours', f: 700 },
  { n: 'Afternoon 6 hours', f: 700 },
  { n: 'Evening 6 hours', f: 500 },
];

const blankCfg = () => ({
  sh: [...DEFAULT_SHIFTS],
  lk: [],
  ex: [],
  seats: 30,
  tr: [],
  en: [],
  mg: [],
  pk: [],
  att: {},
  eb: [],
  devs: [],
  autoRem: { enabled: true, includeQr: true, lang: 'hinglish', note: '' },
  emailAuto: { senderEmail: SUPPORT_EMAIL, autoOnConfirm: true, autoRenewalRem: true },
  sub: { plan: 'Not Started', exp: 0, seatsLimit: 50, trialUsed: false, manualLock: false },
});

const daysLeft = (exp) => Math.ceil((exp - Date.now()) / D);
const inr = (n) => '₹' + Number(n || 0).toLocaleString('en-IN');
const rup = (n) => '₹' + Number(n || 0).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fd = (t) => new Date(t).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const ordn = (n) => {
  const r = n % 100;
  return n + (r > 10 && r < 14 ? 'th' : { 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th');
};
const dmy = (t) => {
  const d = new Date(t);
  return ordn(d.getDate()) + ' ' + d.toLocaleDateString('en-IN', { month: 'short' });
};

function toWa91(raw) {
  const d = String(raw || '').replace(/\D/g, '');
  if (d.length === 12 && d.startsWith('91')) return d;
  if (d.length === 11 && d.startsWith('0')) return '91' + d.slice(1);
  if (d.length >= 10) return '91' + d.slice(-10);
  return d;
}

function clean10(raw) {
  let d = String(raw || '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.startsWith('91') && d.length === 12) d = d.slice(2);
  return d;
}

function mkPre(n) {
  const w = String(n || '').replace(/[^A-Za-z0-9 ]/g, '').split(/\s+/).filter(Boolean);
  const p = w.length > 1 ? w.map((x) => x[0]).join('') : w[0] || 'LIB';
  return p.slice(0, 3).toUpperCase();
}

function makeActCode(mob, days) {
  const raw = String(mob).slice(-10) + '-' + String(days) + '-SRLIB2026';
  let h = 0;
  for (let i = 0; i < raw.length; i++) {
    h = (h << 5) - h + raw.charCodeAt(i);
    h |= 0;
  }
  return 'SR-' + days + '-' + Math.abs(h).toString(36).toUpperCase().slice(0, 6);
}

function sbHeaders() {
  return {
    apikey: SB_KEY,
    Authorization: 'Bearer ' + SB_KEY,
    'Content-Type': 'application/json',
    Prefer: 'return=representation,resolution=merge-duplicates',
  };
}

function imgFit(file, max) {
  return new Promise((res) => {
    const r = new FileReader();
    r.onload = () => {
      const im = new Image();
      im.onload = () => {
        const sc = Math.min(1, max / Math.max(im.width, im.height));
        const c = document.createElement('canvas');
        c.width = im.width * sc;
        c.height = im.height * sc;
        c.getContext('2d').drawImage(im, 0, 0, c.width, c.height);
        res(c.toDataURL('image/jpeg', 0.65));
      };
      im.src = r.result;
    };
    r.readAsDataURL(file);
  });
}

function getDevUid() {
  let id = localStorage.getItem('lm_device_uid') || '';
  if (!id) {
    id = 'D' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
    localStorage.setItem('lm_device_uid', id);
  }
  return id;
}

function getDevLabel() {
  const ua = navigator.userAgent || '';
  const os = /Android/i.test(ua) ? 'Android' : /iPhone|iPad|iPod/i.test(ua) ? 'iOS' : /Windows/i.test(ua) ? 'Windows PC' : /Mac/i.test(ua) ? 'Mac' : 'Device';
  const br = /Edg/i.test(ua) ? 'Edge' : /Chrome/i.test(ua) ? 'Chrome' : /Firefox/i.test(ua) ? 'Firefox' : /Safari/i.test(ua) ? 'Safari' : 'Browser';
  return os + ' · ' + br;
}

export default function App() {
  const [acc, setAcc] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lm_accounts') || '{"libs":[],"users":[]}');
    } catch {
      return { libs: [], users: [] };
    }
  });
  const [me, setMe] = useState(null);
  const [lib, setLib] = useState(null);
  const [students, setStudents] = useState([]);
  const [cfg, setCfg] = useState(blankCfg());

  const [view, setView] = useState('auth');
  const [subTab, setSubTab] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [mailStatus, setMailStatus] = useState('');

  // Auth & Forgot Password states
  const [isSignup, setIsSignup] = useState(false);
  const [isForgot, setIsForgot] = useState(false);
  const [fgForm, setFgForm] = useState({ mob: '', libName: '', newPw: '' });
  const [authForm, setAuthForm] = useState({ lmb: '', lpw: '', sn: '', so: '', sm: '', sa: '', sp: '' });
  const [authErr, setAuthErr] = useState('');

  // List & Profile states
  const [searchQ, setSearchQ] = useState('');
  const [filterF, setFilterF] = useState('all');
  const [openDetails, setOpenDetails] = useState({});
  const [pendDel, setPendDel] = useState(null);
  const [spId, setSpId] = useState(null);
  const [spEditMode, setSpEditMode] = useState(false);
  const [spEditForm, setSpEditForm] = useState({});
  const [spMissingOpen, setSpMissingOpen] = useState(false);
  const [payId, setPayId] = useState(null);
  const [rcPreviewUrl, setRcPreviewUrl] = useState('');
  const [icPreviewUrl, setIcPreviewUrl] = useState('');
  const [icMode, setIcMode] = useState(false);

  // Public Student Self-Fill Form states (?sform=...)
  const sformParam = typeof window !== 'undefined' ? new URLSearchParams(window.location.search).get('sform') : null;
  const [sformData, setSformData] = useState(() => {
    if (!sformParam) return null;
    try {
      const jsonStr = decodeURIComponent(escape(atob(sformParam)));
      return JSON.parse(jsonStr);
    } catch {
      return null;
    }
  });
  const [sformBusy, setSformBusy] = useState(false);
  const [sformDone, setSformDone] = useState(false);
  const [sformErr, setSformErr] = useState('');

  // Add student form
  const [addForm, setAddForm] = useState({
    n: '', p: '', em: '', a: '', s: 'Full-day 12 hours', seat: '', fee: 1200,
    jd: new Date().toISOString().slice(0, 10), par: '', parp: '', dob: '', idt: 'Aadhaar',
    ph: '', idf: '', idb: '',
  });
  const [addErr, setAddErr] = useState('');

  // Subscription, Super Admin & Google Backup Failover states
  const [selPlan, setSelPlan] = useState('y2900');
  const [utrInp, setUtrInp] = useState('');
  const [actCodeInp, setActCodeInp] = useState('');
  const [saPin, setSaPin] = useState(() => localStorage.getItem('lm_sa_pin') || '924414');
  const [saList, setSaList] = useState([]);
  const [saFilter, setSaFilter] = useState('all');
  const [saQ, setSaQ] = useState('');
  const [saBackupEmail, setSaBackupEmail] = useState(() => localStorage.getItem('lm_sa_backup_email') || '');
  const [saBackupEmailInp, setSaBackupEmailInp] = useState(() => localStorage.getItem('lm_sa_backup_email') || '');
  const [saBackupStatus, setSaBackupStatus] = useState('');
  const [saOfflineMode, setSaOfflineMode] = useState(false);
  const [saAllStudentsMap, setSaAllStudentsMap] = useState({});
  const [saSelectedLibStudents, setSaSelectedLibStudents] = useState(null);
  const [dashBackupOpen, setDashBackupOpen] = useState(false);

  // Sub-page forms & Auto-Reminder Trackers
  const [seatShiftIdx, setSeatShiftIdx] = useState(0);
  const [selSeatNum, setSelSeatNum] = useState(null);
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [autoRemSent, setAutoRemSent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lm_auto_rem_sent_v1') || '{}');
    } catch {
      return {};
    }
  });
  const [autoEmailSent, setAutoEmailSent] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('lm_auto_email_rem_v1') || '{}');
    } catch {
      return {};
    }
  });

  const role = me?.role === 'owner' ? 'admin' : 'mgr';
  const isTrialEligible = me && cfg?.sub && !cfg.sub.trialUsed && (!cfg.sub.exp || cfg.sub.plan === 'Not Started');

  const saveAcc = (next) => {
    setAcc(next);
    localStorage.setItem('lm_accounts', JSON.stringify(next));
  };

  const syncToCloud = (u, nextStudents, nextLib, nextCfg) => {
    if (!u || !SB_URL || !SB_KEY) return;
    if (nextLib && nextCfg) {
      const rec = {
        lib_id: u.libId,
        lib_name: nextLib.name || 'Unnamed Library',
        owner_name: nextLib.owner || u.name || 'Owner',
        owner_mobile: nextLib.mob || u.mobile || '',
        city_addr: nextLib.addr || '',
        plan: nextCfg.sub?.plan || 'Not Started',
        exp: nextCfg.sub?.exp || 0,
        seats_limit: nextCfg.sub?.seatsLimit || 50,
        students_count: (nextStudents || []).filter((x) => x.st !== 'inactive').length,
        trial_used: !!nextCfg.sub?.trialUsed,
        is_locked: !!nextCfg.sub?.manualLock,
        updated_at: Date.now(),
      };
      fetch(`${SB_URL}/rest/v1/saas_libraries`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify(rec),
      }).catch(() => {});
    }
    if (nextStudents && nextLib) {
      fetch(`${SB_URL}/rest/v1/saas_students`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify({
          lib_id: u.libId,
          lib_name: nextLib.name || 'Unnamed Library',
          students_json: JSON.stringify(nextStudents),
          students_count: nextStudents.length,
          updated_at: Date.now(),
        }),
      }).catch(() => {});
    }
  };

  const putStudents = (next) => {
    setStudents(next);
    if (me) {
      localStorage.setItem(`lm_${me.libId}_students`, JSON.stringify(next));
      syncToCloud(me, next, lib, cfg);
    }
  };

  const putLib = (next) => {
    setLib(next);
    if (me) {
      localStorage.setItem(`lm_${me.libId}_library`, JSON.stringify(next));
      syncToCloud(me, students, next, cfg);
    }
  };

  const putCfg = (next) => {
    setCfg(next);
    if (me) {
      localStorage.setItem(`lm_${me.libId}_config`, JSON.stringify(next));
      syncToCloud(me, students, lib, next);
    }
  };

  // Auto-sync latest student form submissions from Supabase in background (with Offline Failover detection)
  useEffect(() => {
    if (!me || !['list', 'sp', 'dash', 'sub'].includes(view)) return;
    fetch(`${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(me.libId)}&select=students_json`, {
      headers: sbHeaders(),
    })
      .then((r) => {
        if (!r.ok) throw new Error('Offline');
        return r.json();
      })
      .then((rows) => {
        setSaOfflineMode(false);
        if (rows?.[0]?.students_json) {
          const cloudS = JSON.parse(rows[0].students_json);
          if (Array.isArray(cloudS) && cloudS.length && JSON.stringify(cloudS) !== JSON.stringify(students)) {
            setStudents(cloudS);
            localStorage.setItem(`lm_${me.libId}_students`, JSON.stringify(cloudS));
          }
        }
      })
      .catch(() => {
        setSaOfflineMode(true);
      });
  }, [me, view]);

  // Send Backup JSON to Connected Google / Gmail Account (Works from Dashboard & Super Admin)
  const sendGoogleBackupEmail = async (targetEmail, isMaster = false) => {
    const email = (targetEmail || saBackupEmail || '').trim();
    if (!email || !email.includes('@')) {
      setSaBackupStatus('Please enter a valid Gmail ID first.');
      return;
    }
    setSaBackupStatus(`Sending backup file to ${email}...`);
    try {
      const backupPayload = isMaster
        ? {
            app: 'library-manager-saas-master',
            backupEmail: email,
            createdAt: Date.now(),
            libraries: saList,
            studentsMap: saAllStudentsMap,
          }
        : {
            v: 1,
            app: 'library-manager',
            backupEmail: email,
            at: Date.now(),
            students,
            lib,
            cfg,
          };
      const jsonStr = JSON.stringify(backupPayload, null, 2);
      const b64 = btoa(unescape(encodeURIComponent(jsonStr)));
      const fileName = isMaster
        ? `LibrarySaaS-MasterBackup-${new Date().toISOString().slice(0, 10)}.json`
        : `${(lib?.name || 'Library').replace(/\s+/g, '-')}-Backup-${new Date().toISOString().slice(0, 10)}.json`;

      const res = await fetch(`${SB_URL}/functions/v1/send-library-email`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SB_KEY}` },
        body: JSON.stringify({
          to: email,
          studentName: lib?.owner || 'Admin',
          studentId: isMaster ? 'MASTER-BACKUP' : 'LIB-BACKUP',
          receiptNo: 'BACKUP-' + new Date().toISOString().slice(0, 10),
          date: new Date().toLocaleDateString('en-IN'),
          shift: isMaster ? `Total Libraries: ${saList.length}` : `Total Students: ${students.length}`,
          seat: 'Google Cloud Failover',
          feePaid: 'Complete Database Backup',
          validTill: 'Safe Copy Attached',
          libraryName: isMaster ? 'Library Manager SaaS Master Backup' : `${lib?.name || 'Library'} — Backup`,
          libraryAddress: lib?.addr || 'Automated Google Backup',
          libraryMobile: lib?.mob || SUPER_ADMIN_MOB,
          policy: 'Keep this JSON file safe in your Gmail / Google Drive. You can load it into Dashboard anytime even if servers are down.',
          pdfBase64: b64,
          pdfFilename: fileName,
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setSaBackupStatus(`Backup file sent to ${email} ✓`);
    } catch (err) {
      setSaBackupStatus(`Email failed (${err.message}). Use Download Backup JSON below.`);
    }
  };

  // Super Admin Loader with Offline Google Backup Failover
  const loadSuperAdminList = async () => {
    try {
      const [libRes, stuRes] = await Promise.all([
        fetch(`${SB_URL}/rest/v1/saas_libraries?select=*&order=updated_at.desc`, { headers: sbHeaders() }),
        fetch(`${SB_URL}/rest/v1/saas_students?select=lib_id,students_json`, { headers: sbHeaders() }),
      ]);
      if (!libRes.ok) throw new Error('Server unreachable');
      const rows = await libRes.json();
      const stuRows = stuRes.ok ? await stuRes.json() : [];
      const stuMap = {};
      (stuRows || []).forEach((r) => {
        try {
          stuMap[r.lib_id] = JSON.parse(r.students_json || '[]');
        } catch {
          stuMap[r.lib_id] = [];
        }
      });
      setSaList(rows || []);
      setSaAllStudentsMap(stuMap);
      setSaOfflineMode(false);
      localStorage.setItem(
        'lm_sa_google_failover_cache',
        JSON.stringify({ savedAt: Date.now(), libraries: rows || [], studentsMap: stuMap })
      );
    } catch {
      try {
        const cached = JSON.parse(localStorage.getItem('lm_sa_google_failover_cache') || 'null');
        if (cached?.libraries) {
          setSaList(cached.libraries);
          setSaAllStudentsMap(cached.studentsMap || {});
          setSaOfflineMode(true);
          setSaBackupStatus(`Server offline — Loaded Google Backup cache (${new Date(cached.savedAt).toLocaleString('en-IN')})`);
        }
      } catch {}
    }
  };

  const updateSuperLib = async (libId, patch) => {
    const updated = saList.map((item) => (item.lib_id === libId ? { ...item, ...patch, updated_at: Date.now() } : item));
    setSaList(updated);
    await fetch(`${SB_URL}/rest/v1/saas_libraries?lib_id=eq.${encodeURIComponent(libId)}`, {
      method: 'PATCH',
      headers: sbHeaders(),
      body: JSON.stringify({ ...patch, updated_at: Date.now() }),
    }).catch(() => {});
  };

  const markAdmissionPayment = (stu, mode) => {
    if (!stu) return;
    const collector = role === 'mgr' ? (me?.name || 'Manager') : 'Owner';
    const next = students.map((x) =>
      x.id === stu.id
        ? {
            ...x,
            st: 'temp',
            payMode: mode,
            payCollectedBy: collector,
            payCollectedAt: Date.now(),
            rcv: { mode, by: collector, at: Date.now() },
          }
        : x
    );
    putStudents(next);
    setStatusMsg(`${mode} payment received ✓ — Main Admin verification ke liye save ho gaya hai.`);
  };

  const toggleStudentActive = (stu) => {
    if (!stu) return;
    const isCurrentlyInactive = stu.st === 'inactive';
    if (!isCurrentlyInactive) {
      if (!window.confirm(`Kya aap ${stu.n} ko Deactive (Inactive) karna chahte hain? Inki seat khali ho jayegi aur reminders band ho jayenge.`)) {
        return;
      }
      const next = students.map((x) =>
        x.id === stu.id
          ? { ...x, st: 'inactive', prevSeat: x.seat || x.prevSeat || '', seat: '', deactivatedAt: Date.now() }
          : x
      );
      putStudents(next);
      setStatusMsg(`${stu.n} ko Deactive kar diya gaya hai ✓`);
    } else {
      let restoreSeat = stu.prevSeat || '';
      if (restoreSeat && busy(stu.s, restoreSeat, stu.id)) {
        restoreSeat = '';
      }
      const next = students.map((x) =>
        x.id === stu.id
          ? { ...x, st: 'ok', seat: restoreSeat, activatedAt: Date.now() }
          : x
      );
      putStudents(next);
      setStatusMsg(
        restoreSeat
          ? `${stu.n} wapas Active ho gaye hain (Seat ${restoreSeat}) ✓`
          : `${stu.n} wapas Active ho gaye hain (Profile se seat assign karein) ✓`
      );
    }
  };

  const startSession = (u) => {
    setMe(u);
    localStorage.setItem('lm_session', u.id);
    let loadedS = [];
    let loadedL = null;
    let loadedC = blankCfg();
    try {
      const rs = localStorage.getItem(`lm_${u.libId}_students`);
      if (rs) loadedS = JSON.parse(rs);
      const rl = localStorage.getItem(`lm_${u.libId}_library`);
      if (rl) loadedL = JSON.parse(rl);
      const rc = localStorage.getItem(`lm_${u.libId}_config`);
      if (rc) loadedC = Object.assign(blankCfg(), JSON.parse(rc));
    } catch {}

    const uid = getDevUid();
    const label = getDevLabel();
    const now = Date.now();
    const devs = [...(loadedC.devs || [])];
    const existing = devs.find((d) => d.uid === uid && d.userId === u.id);
    if (existing) {
      existing.lastAt = now;
      existing.label = label;
    } else {
      devs.push({
        sid: 'S' + now + Math.random().toString(36).slice(2, 5),
        uid,
        userId: u.id,
        name: u.name || (u.role === 'owner' ? 'Owner' : 'Manager'),
        mobile: u.mobile || '',
        role: u.role || 'owner',
        label,
        loginAt: now,
        lastAt: now,
      });
    }
    loadedC.devs = devs;

    setStudents(loadedS);
    setLib(loadedL);
    setCfg(loadedC);
    localStorage.setItem(`lm_${u.libId}_config`, JSON.stringify(loadedC));
    syncToCloud(u, loadedS, loadedL, loadedC);

    const expired = loadedC.sub && (loadedC.sub.manualLock || now > loadedC.sub.exp);
    if (expired) setView('lock');
    else setView(u.role === 'owner' ? 'dash' : 'list');
  };

  useEffect(() => {
    if (sformParam) return;
    const sid = localStorage.getItem('lm_session');
    if (sid) {
      const u = acc.users.find((x) => x.id === sid);
      if (u) startSession(u);
    }
  }, []);

  const logout = () => {
    localStorage.removeItem('lm_session');
    setMe(null);
    setLib(null);
    setStudents([]);
    setCfg(blankCfg());
    setView('auth');
  };

  const occ = (sh, seatNum) => {
    const match = (x) => String(x.seat) === String(seatNum) && (x.s === sh || /^Full/.test(x.s) || /^Full/.test(sh));
    return (
      students.find((x) => x.st !== 'inactive' && match(x)) ||
      (cfg.tr || []).filter((t) => t.end >= Date.now() && match(t)).map((t) => ({ ...t, k: 'tr' }))[0] ||
      (cfg.en || []).filter(match).map((t) => ({ ...t, k: 'en' }))[0] ||
      null
    );
  };
  const busy = (sh, seatNum, skipId = 0) => {
    const o = occ(sh, seatNum);
    return !!o && o.id !== skipId;
  };

  useEffect(() => {
    if (view === 'add') {
      let first = '';
      for (let i = 1; i <= (cfg.seats || 30); i++) {
        if (!busy(addForm.s, i, 0)) {
          first = String(i);
          break;
        }
      }
      setAddForm((prev) => ({ ...prev, seat: first }));
    }
  }, [view, addForm.s, cfg.seats, students]);

  const handleLogin = () => {
    const m = clean10(authForm.lmb);
    const u = acc.users.find((x) => x.mobile === m && x.pw === authForm.lpw);
    if (!u) {
      setAuthErr('Wrong mobile number or password.');
      return;
    }
    setAuthErr('');
    startSession(u);
  };

  const handleSignup = () => {
    const m = clean10(authForm.sm);
    if (!authForm.sn.trim() || !authForm.sa.trim() || m.length !== 10 || authForm.sp.length < 6) {
      setAuthErr('Enter library name, address, a 10 digit mobile number and a password of at least 6 characters.');
      return;
    }
    if (acc.users.some((u) => u.mobile === m)) {
      setAuthErr('This mobile number is already registered. Sign in instead.');
      return;
    }
    const lid = 'L' + Date.now().toString(36);
    const u = {
      id: 'U' + Date.now(),
      libId: lid,
      role: 'owner',
      name: authForm.so.trim() || 'Owner',
      mobile: m,
      pw: authForm.sp,
    };
    const nextAcc = {
      libs: [...acc.libs, { id: lid, name: authForm.sn.trim() }],
      users: [...acc.users, u],
    };
    saveAcc(nextAcc);
    const newLib = {
      name: authForm.sn.trim(),
      owner: authForm.so.trim(),
      upi: '',
      mob: m,
      addr: authForm.sa.trim(),
      pol: 'NO REFUND: Fees once paid are non-refundable.',
      pre: mkPre(authForm.sn.trim()),
      seq: 0,
      logo: '',
      qr: '',
    };
    localStorage.setItem(`lm_${lid}_library`, JSON.stringify(newLib));
    setAuthErr('');
    startSession(u);
  };

  const sendConfirmReceiptEmail = async (s, autoMode = false) => {
    if (!s || !s.em) return;
    if (autoMode && cfg.emailAuto?.autoOnConfirm === false) return;

    const lp = s.paid?.length ? s.paid[s.paid.length - 1] : { d: Date.now(), amt: s.fee, mode: 'Cash' };
    const rc = '#R' + String(lp.d).slice(-6);
    const dt = new Date(lp.d).toLocaleDateString('en-IN');
    const vt = new Date(s.exp).toLocaleDateString('en-IN');
    const L = lib || { name: 'Library', addr: '', mob: '', pol: 'NO REFUND: Fees once paid are non-refundable.' };

    setMailStatus(`Generating receipt PDF & sending email to ${s.em}...`);
    try {
      const c = await buildReceiptCanvas(s);
      const pdf = new jsPDF({ unit: 'mm', format: 'a5' });
      pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 148, 210);
      const dataUri = pdf.output('datauristring');
      const pdfBase64 = dataUri.split(',')[1] || '';
      const pdfFilename = `Receipt-${s.sid || 'student'}.pdf`;

      const res = await fetch(`${SB_URL}/functions/v1/send-library-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SB_KEY}`,
        },
        body: JSON.stringify({
          to: s.em,
          studentName: s.n,
          studentId: s.sid || '-',
          receiptNo: rc,
          date: dt,
          shift: s.s,
          seat: s.seat || '-',
          feePaid: `${inr(lp.amt)} (${lp.mode || 'Cash'})`,
          validTill: vt,
          libraryName: L.name,
          libraryAddress: L.addr || '',
          libraryMobile: L.mob || '',
          policy: L.pol || 'NO REFUND: Fees once paid are non-refundable.',
          libraryLogo: L.logo || '',
          pdfBase64,
          pdfFilename,
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      setMailStatus(`Receipt PDF + Email sent automatically to ${s.em} ✓`);
    } catch (err) {
      setMailStatus(`Auto email failed (${err.message}). Check Supabase Edge Function & RESEND_API_KEY.`);
    }
  };

  const sendRenewalReminderEmail = async (s, isAuto = false) => {
    if (!s || !s.em) return;
    const d = daysLeft(s.exp);
    const vt = new Date(s.exp).toLocaleDateString('en-IN');
    const L = lib || { name: 'Library', addr: '', mob: '', upi: '', pol: '' };
    const statusLabel =
      d < 0
        ? `FEE OVERDUE (${-d} day(s) late — Expired on ${vt})`
        : d === 0
        ? `RENEWAL DUE TODAY (${vt})`
        : `RENEWAL DUE IN ${d} DAY(S) (${vt})`;

    if (!isAuto) setMailStatus(`Sending renewal reminder email to ${s.em}...`);
    try {
      const res = await fetch(`${SB_URL}/functions/v1/send-library-email`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${SB_KEY}`,
        },
        body: JSON.stringify({
          to: s.em,
          studentName: s.n,
          studentId: s.sid || '-',
          receiptNo: 'RENEWAL-REMINDER',
          date: new Date().toLocaleDateString('en-IN'),
          shift: s.s,
          seat: s.seat || '-',
          feePaid: `Due Amount: ${inr(s.fee)}${L.upi ? ` | UPI: ${L.upi}` : ''}`,
          validTill: statusLabel,
          libraryName: L.name,
          libraryAddress: L.addr || '',
          libraryMobile: L.mob || '',
          policy: 'Kripya samay par apni library fee jama karke seat renewal kara lein.',
        }),
      });
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const todayKey = `${s.id}_${new Date().toISOString().slice(0, 10)}`;
      const nextMap = { ...autoEmailSent, [todayKey]: Date.now() };
      setAutoEmailSent(nextMap);
      localStorage.setItem('lm_auto_email_rem_v1', JSON.stringify(nextMap));
      if (!isAuto) setMailStatus(`Renewal reminder email sent to ${s.em} ✓`);
    } catch (err) {
      if (!isAuto) setMailStatus(`Email failed (${err.message}).`);
    }
  };

  useEffect(() => {
    if (!me || role !== 'admin' || cfg.emailAuto?.autoRenewalRem === false) return;
    const todayStr = new Date().toISOString().slice(0, 10);
    const eligible = students.filter((s) => {
      if (!s || s.st === 'temp' || s.st === 'inactive' || !s.em) return false;
      const d = daysLeft(s.exp);
      return d >= -2 && d <= 2;
    });
    eligible.forEach((s) => {
      const key = `${s.id}_${todayStr}`;
      if (!autoEmailSent[key]) {
        sendRenewalReminderEmail(s, true);
      }
    });
  }, [me, role, students, cfg.emailAuto?.autoRenewalRem]);

  const nextStudentId = (curLib) => {
    const target = curLib || lib;
    if (!target) return '';
    const nextSeq = (target.seq || 0) + 1;
    const updated = { ...target, seq: nextSeq };
    putLib(updated);
    return (updated.pre || 'LIB') + '-' + String(nextSeq).padStart(4, '0');
  };

  const handleSaveStudent = () => {
    const n = String(addForm.n || '').trim();
    const rawDigits = String(addForm.p || '').replace(/\D/g, '');
    const p10 = rawDigits.length >= 10 ? rawDigits.slice(-10) : rawDigits;
    const fee = Number(String(addForm.fee || '').replace(/[^\d.]/g, ''));

    if (!n) {
      setAddErr('Please enter Student Name.');
      return;
    }
    if (p10.length !== 10) {
      setAddErr(`Please enter a valid 10-digit WhatsApp number (currently ${p10.length} digits).`);
      return;
    }
    if (!fee || fee <= 0) {
      setAddErr('Please enter a valid Monthly Fee.');
      return;
    }
    const lim = cfg.sub?.seatsLimit || 50;
    const activeStudentsCount = students.filter((x) => x.st !== 'inactive').length;
    if (activeStudentsCount >= lim) {
      alert(`Your current plan allows up to ${lim} active students/seats. Please upgrade in Account > Subscription.`);
      return;
    }
    if (addForm.seat && busy(addForm.s, addForm.seat, 0)) {
      setAddErr('Selected seat is already occupied in this shift.');
      return;
    }
    setAddErr('');
    const nid = Date.now();
    const stTs = addForm.jd ? new Date(addForm.jd).getTime() : nid;
    const sid = nextStudentId();
    const newStu = {
      join: stTs,
      id: nid,
      sid,
      st: 'temp',
      by: role === 'mgr' ? me.name : 'Owner',
      at: nid,
      n,
      p: '91' + p10,
      em: addForm.em.trim(),
      a: addForm.a.trim(),
      s: addForm.s,
      seat: addForm.seat,
      fee,
      exp: stTs + 30 * D,
      paid: [],
      par: addForm.par.trim(),
      parp: addForm.parp ? toWa91(addForm.parp) : '',
      dob: addForm.dob,
      idt: addForm.idt,
      ph: addForm.ph,
      idf: addForm.idf,
      idb: addForm.idb,
    };
    putStudents([...students, newStu]);
    setAddForm({
      n: '', p: '', em: '', a: '', s: cfg.sh[0]?.n || 'Full-day 12 hours', seat: '',
      fee: cfg.sh[0]?.f || 1200, jd: new Date().toISOString().slice(0, 10),
      par: '', parp: '', dob: '', idt: 'Aadhaar', ph: '', idf: '', idb: '',
    });
    setStatusMsg('');
    setPayId(nid);
    setIcMode(false);
    setView('pay');
  };

  const buildReceiptCanvas = (s) => {
    return new Promise((resolve) => {
      const L = lib || { name: 'Library', addr: '', mob: '', pol: '' };
      const lp = s.paid?.length ? s.paid[s.paid.length - 1] : { d: Date.now(), amt: s.fee, mode: 'Cash' };
      const W = 900, H = 1277, P = 56, R = W - P;
      const F = 'Roboto,"Segoe UI",Arial,sans-serif';
      const c = document.createElement('canvas');
      c.width = W;
      c.height = H;
      const x = c.getContext('2d');
      x.fillStyle = '#fff';
      x.fillRect(0, 0, W, H);

      const mw = (tx, sz, b) => {
        x.font = (b ? '700 ' : '400 ') + sz + 'px ' + F;
        return x.measureText(tx).width;
      };
      const t = (tx, px, py, sz, b, al, col) => {
        x.font = (b ? '700 ' : '400 ') + sz + 'px ' + F;
        x.fillStyle = col || '#111';
        x.textAlign = al || 'left';
        x.textBaseline = 'alphabetic';
        x.fillText(tx, px, py);
        return x.measureText(tx).width;
      };
      const u = (tx, px, py, sz, b, al, col) => {
        const w = t(tx, px, py, sz, b, al, col);
        const sx = al === 'right' ? px - w : al === 'center' ? px - w / 2 : px;
        x.fillRect(sx, py + 7, w, 2);
      };
      const wr = (tx, m, sz, b) => {
        x.font = (b ? '700 ' : '400 ') + sz + 'px ' + F;
        const ws = String(tx || '').split(' ');
        const ls = [];
        let cur = '';
        ws.forEach((w) => {
          const n = cur ? cur + ' ' + w : w;
          if (x.measureText(n).width > m && cur) {
            ls.push(cur);
            cur = w;
          } else cur = n;
        });
        if (cur) ls.push(cur);
        return ls;
      };

      const finishDraw = (lg) => {
        x.save();
        x.globalAlpha = 0.12;
        x.translate(W / 2, 640);
        x.rotate(-0.35);
        x.strokeStyle = '#dc3c3c';
        x.lineWidth = 10;
        x.beginPath();
        x.arc(0, 0, 300, 0, 7);
        x.stroke();
        x.lineWidth = 4;
        x.beginPath();
        x.arc(0, 0, 268, 0, 7);
        x.stroke();
        t('PAID', 0, 85, 230, 1, 'center', '#dc3c3c');
        t('THANK YOU', 0, -150, 40, 1, 'center', '#dc3c3c');
        t('THANK YOU', 0, 205, 40, 1, 'center', '#dc3c3c');
        x.restore();

        let tx0 = P, y = P + 34;
        if (lg) {
          x.save();
          x.beginPath();
          x.arc(P + 60, P + 60, 60, 0, 7);
          x.clip();
          const sc = Math.max(120 / lg.width, 120 / lg.height);
          const w = lg.width * sc, h = lg.height * sc;
          x.drawImage(lg, P + 60 - w / 2, P + 60 - h / 2, w, h);
          x.restore();
          tx0 = P + 150;
        }
        wr(L.name, R - tx0, 44, 1).forEach((l, i) => {
          if (i) y += 54;
          t(l, tx0, y, 44, 1);
        });
        y -= 10;
        wr(L.addr, R - tx0, 27, 0).forEach((l) => {
          y += 38;
          t(l, tx0, y, 27, 0, 'left', '#222');
        });
        if (L.mob) {
          y += 38;
          t('Ph: ' + L.mob, tx0, y, 27, 0, 'left', '#222');
        }
        y = Math.max(y, P + 130) + 34;
        x.strokeStyle = '#bbb';
        x.lineWidth = 2;
        x.setLineDash([6, 6]);
        x.beginPath();
        x.moveTo(P, y);
        x.lineTo(R, y);
        x.stroke();
        x.setLineDash([]);

        const rc = '#R' + String(lp.d).slice(-6);
        const dt = new Date(lp.d).toLocaleDateString('en-IN');
        y += 64;
        t('S.N. : ', P, y, 28, 0);
        u(rc, P + mw('S.N. : ', 28), y, 28, 0);
        const dw = mw(dt, 28);
        t('Date : ', R - dw, y, 28, 0, 'right');
        u(dt, R, y, 28, 0, 'right');
        y += 72;
        t('Name: ', P, y, 30, 0);
        u(String(s.n), P + mw('Name: ', 30), y, 30, 0);
        y += 62;
        t('Payment method: ', P, y, 30, 0);
        u(String(lp.mode || 'Cash'), P + mw('Payment method: ', 30), y, 30, 0);

        const bt = y + 52, bh = 100, r = 22;
        x.strokeStyle = '#ccc';
        x.lineWidth = 2;
        x.beginPath();
        x.moveTo(P + r, bt);
        x.lineTo(R - r, bt);
        x.arcTo(R, bt, R, bt + r, r);
        x.lineTo(R, bt + bh - r);
        x.arcTo(R, bt + bh, R - r, bt + bh, r);
        x.lineTo(P + r, bt + bh);
        x.arcTo(P, bt + bh, P, bt + bh - r, r);
        x.lineTo(P, bt + r);
        x.arcTo(P, bt, P + r, bt, r);
        x.stroke();
        x.fillStyle = '#fff';
        x.fillRect(P + 34, bt - 16, mw('Shifts', 28) + 20, 32);
        t('Shifts', P + 44, bt + 10, 28, 0);
        const sh = String(s.s) + (s.seat ? ' (' + s.seat + ')' : '');
        u(sh.slice(0, 34), P + 22, bt + 70, 28, 0);
        u(rup(s.fee) + '/m', R - 22, bt + 70, 28, 0, 'right');

        y = bt + bh + 80;
        const ps = lp.d;
        const pe = new Date(lp.d).setMonth(new Date(lp.d).getMonth() + 1);
        const w1 = t('Fee for ', P, y, 30, 0);
        t(dmy(ps) + ' - ' + dmy(pe), P + w1, y, 30, 1);
        t(rup(lp.amt), R, y, 30, 0, 'right');
        y += 52;
        t('Previous due', P, y, 30, 0);
        t(rup(0), R, y, 30, 0, 'right');
        y += 16;
        x.fillStyle = '#bbb';
        x.fillRect(P, y, W - 2 * P, 2);
        y += 48;
        t('Total fee', P, y, 30, 0);
        t(rup(lp.amt), R, y, 30, 0, 'right');
        y += 52;
        t('Fee received', P, y, 30, 0);
        t(rup(lp.amt), R, y, 30, 0, 'right');
        y += 96;
        u('RECEIPT FOR PAYMENT', W / 2, y, 40, 0, 'center');
        y += 92;
        t('Full fee amount received!', P, y, 22, 0, 'left', '#444');
        t('Signature', R, y - 8, 28, 0, 'right');
        let yy = y - 8;
        wr(L.name, 380, 30, 1).forEach((l) => {
          yy += 44;
          t(l, R, yy, 30, 1, 'right');
        });
        const pl = wr(L.pol || '', W - 2 * P, 22, 1);
        const py = H - 40 - (pl.length - 1) * 30;
        pl.forEach((l, i) => t(l, W / 2, py + i * 30, 22, 1, 'center', '#a63d2f'));
        resolve(c);
      };

      if (L.logo) {
        const im = new Image();
        im.onload = () => finishDraw(im);
        im.onerror = () => finishDraw(null);
        im.src = L.logo;
      } else {
        finishDraw(null);
      }
    });
  };

  const buildIdCardUrl = (s) => {
    return new Promise((resolve) => {
      const L = lib || { name: 'Library', addr: '' };
      const c = document.createElement('canvas');
      c.width = 600;
      c.height = 380;
      const x = c.getContext('2d');

      const paint = (im, lgi) => {
        const bg = x.createLinearGradient(0, 0, 600, 380);
        bg.addColorStop(0, '#eef2ff');
        bg.addColorStop(1, '#fdf2f8');
        x.fillStyle = bg;
        x.fillRect(0, 0, 600, 380);
        const gr = x.createLinearGradient(0, 0, 600, 0);
        gr.addColorStop(0, '#7c3aed');
        gr.addColorStop(1, '#ec4899');
        x.fillStyle = gr;
        x.fillRect(0, 0, 600, 96);
        if (lgi) {
          x.fillStyle = '#fff';
          x.beginPath();
          x.arc(52, 48, 38, 0, 7);
          x.fill();
          const lr = Math.min(60 / lgi.width, 60 / lgi.height);
          x.drawImage(lgi, 52 - (lgi.width * lr) / 2, 48 - (lgi.height * lr) / 2, lgi.width * lr, lgi.height * lr);
        }
        x.fillStyle = '#fff';
        x.textAlign = 'center';
        x.font = 'bold 24px sans-serif';
        x.fillText(L.name.slice(0, 34), lgi ? 330 : 300, 44);
        x.font = '14px sans-serif';
        x.fillText((L.addr || '').slice(0, 70), lgi ? 330 : 300, 72);
        x.fillStyle = '#7c3aed';
        x.fillRect(26, 106, 158, 188);
        x.fillStyle = '#c7d2fe';
        x.fillRect(30, 110, 150, 180);
        if (im) {
          const r = Math.max(150 / im.width, 180 / im.height);
          const w = im.width * r, h = im.height * r;
          x.save();
          x.beginPath();
          x.rect(30, 110, 150, 180);
          x.clip();
          x.drawImage(im, 30 + (150 - w) / 2, 110 + (180 - h) / 2, w, h);
          x.restore();
        } else {
          x.fillStyle = '#6366f1';
          x.font = 'bold 70px sans-serif';
          x.fillText(s.n.charAt(0).toUpperCase(), 105, 225);
        }
        x.textAlign = 'left';
        [
          ['Name', s.n],
          ['Student ID', s.sid || '-'],
          ['Shift', s.s],
          ['Seat', s.seat || '-'],
          ['Mobile', s.p],
        ].forEach((r, i) => {
          x.fillStyle = '#7c3aed';
          x.font = '14px sans-serif';
          x.fillText(r[0], 205, 128 + i * 38);
          x.fillStyle = '#0f172a';
          x.font = 'bold 20px sans-serif';
          x.fillText(String(r[1]).slice(0, 26), 205, 150 + i * 38);
        });
        const fg = x.createLinearGradient(0, 0, 600, 0);
        if (s.st === 'temp' || s.st === 'inactive') {
          fg.addColorStop(0, '#f59e0b');
          fg.addColorStop(1, '#ea580c');
        } else {
          fg.addColorStop(0, '#06b6d4');
          fg.addColorStop(1, '#7c3aed');
        }
        x.fillStyle = fg;
        x.fillRect(0, 330, 600, 50);
        x.fillStyle = '#fff';
        x.textAlign = 'center';
        x.font = 'bold 18px sans-serif';
        x.fillText(
          s.st === 'inactive'
            ? 'INACTIVE / DEACTIVATED'
            : s.st === 'temp'
            ? 'PENDING OWNER VERIFICATION'
            : 'Valid till ' + new Date(s.exp).toLocaleDateString('en-IN'),
          300,
          362
        );
        resolve(c.toDataURL('image/png'));
      };

      const loadLogo = (im) => {
        if (L.logo) {
          const lgi = new Image();
          lgi.onload = () => paint(im, lgi);
          lgi.onerror = () => paint(im, null);
          lgi.src = L.logo;
        } else paint(im, null);
      };

      if (s.ph) {
        const im = new Image();
        im.onload = () => loadLogo(im);
        im.onerror = () => loadLogo(null);
        im.src = s.ph;
      } else loadLogo(null);
    });
  };

  useEffect(() => {
    if (view === 'pay' && payId) {
      const s = students.find((x) => x.id === payId);
      if (!s) return;
      if (icMode) {
        buildIdCardUrl(s).then(setIcPreviewUrl);
      } else if (s.st !== 'temp') {
        buildReceiptCanvas(s).then((c) => setRcPreviewUrl(c.toDataURL('image/jpeg', 0.92)));
      }
    }
  }, [view, payId, icMode, students, lib]);

  const downloadOrSharePdf = async (s, share = false) => {
    const c = await buildReceiptCanvas(s);
    const pdf = new jsPDF({ unit: 'mm', format: 'a5' });
    pdf.addImage(c.toDataURL('image/jpeg', 0.95), 'JPEG', 0, 0, 148, 210);
    const blob = pdf.output('blob');
    const name = `Receipt-${s.sid || 'student'}.pdf`;
    const file = new File([blob], name, { type: 'application/pdf' });
    if (share && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], text: `Receipt from ${lib?.name || 'the library'}` });
        return;
      } catch {}
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    a.click();
    if (share) {
      window.open(`https://wa.me/${toWa91(s.p)}?text=${encodeURIComponent(`Hello ${s.n}, here is your fee receipt from ${lib?.name || 'the library'}.`)}`, '_blank');
    }
  };

  const restoreStudentsFromCloud = async () => {
    if (!me) return;
    setStatusMsg('Fetching student database from cloud...');
    try {
      const res = await fetch(`${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(me.libId)}&select=*`, {
        headers: sbHeaders(),
      });
      const rows = await res.json();
      if (rows?.[0]?.students_json) {
        const cloudS = JSON.parse(rows[0].students_json);
        if (Array.isArray(cloudS) && cloudS.length) {
          putStudents(cloudS);
          setStatusMsg(`Restored ${cloudS.length} student(s) from Cloud Database ✓`);
          return;
        }
      }
      setStatusMsg('No student records found in Cloud Database yet.');
    } catch {
      setStatusMsg('Could not reach Cloud Database. Check internet.');
    }
  };

  // PUBLIC STUDENT SELF-FILL FORM SCREEN (?sform=...)
  if (sformParam && sformData) {
    const submitFormToCloud = async () => {
      if (!sformData.par?.trim() || !sformData.dob || !sformData.a?.trim()) {
        setSformErr('Kripya Parent Name, Date of Birth aur Address zaroor bharein.');
        return;
      }
      setSformErr('');
      setSformBusy(true);
      try {
        const res = await fetch(
          `${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(sformData.lid)}&select=*`,
          { headers: sbHeaders() }
        );
        const rows = await res.json();
        if (!rows?.[0]?.students_json) {
          throw new Error('Library record not found in database.');
        }
        const list = JSON.parse(rows[0].students_json);

        const nextList = list.map((x) =>
          String(x.id) === String(sformData.id) || (sformData.sid && x.sid === sformData.sid)
            ? {
                ...x,
                par: sformData.par.trim(),
                parp: sformData.parp ? toWa91(sformData.parp) : x.parp || '',
                dob: sformData.dob,
                a: sformData.a.trim(),
                idt: sformData.idt || x.idt || 'Aadhaar',
                idn: (sformData.idn || '').trim() || x.idn || '',
                ph: sformData.ph || x.ph || '',
                idf: sformData.idf || x.idf || '',
                idb: sformData.idb || x.idb || '',
                formSubmittedAt: Date.now(),
              }
            : x
        );

        const saveRes = await fetch(`${SB_URL}/rest/v1/saas_students`, {
          method: 'POST',
          headers: sbHeaders(),
          body: JSON.stringify({
            lib_id: sformData.lid,
            lib_name: rows[0].lib_name || sformData.lib || 'Library',
            students_json: JSON.stringify(nextList),
            students_count: nextList.length,
            updated_at: Date.now(),
          }),
        });
        if (!saveRes.ok) throw new Error('Failed to save to database.');

        setSformDone(true);
      } catch (err) {
        setSformErr('Submit failed: ' + err.message + '. Internet check karke dubara try karein.');
      } finally {
        setSformBusy(false);
      }
    };

    return (
      <main style={{ maxWidth: 520, margin: '0 auto', padding: 14 }}>
        <div className="card">
          <b style={{ fontSize: 20, color: '#0f172a' }}>📋 {sformData.lib || 'Library'} — Student Form</b>
          <span style={{ display: 'block', marginTop: 4 }}>
            Student: <b>{sformData.n}</b> (ID: {sformData.sid || '-'})
          </span>

          {sformDone ? (
            <div style={{ marginTop: 14, padding: 20, background: '#ecfdf5', border: '1.5px solid #10b981', color: '#065f46', borderRadius: 16, textAlign: 'center', lineHeight: 1.6 }}>
              <div style={{ fontSize: 40, marginBottom: 6 }}>🎉</div>
              <b style={{ fontSize: 21, color: '#064e3b', display: 'block', marginBottom: 4 }}>
                Thanks for Admission, {sformData.n}!
              </b>
              <div style={{ fontSize: 17, fontWeight: 700, color: '#047857', marginBottom: 10 }}>
                {sformData.lib || 'S R Library Self Study Centre'}
              </div>
              <span style={{ fontSize: 14, color: '#065f46', display: 'block' }}>
                Aapki saari details aur photos successfully submit hokar database mein save ho gayi hain. <b>{sformData.lib || 'Library'}</b> mein aapka swagat hai!
              </span>
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              {sformErr && (
                <div className="spb" style={{ background: '#fee2e2', color: '#991b1b', fontSize: 13 }}>
                  {sformErr}
                </div>
              )}
              <label>Parent / Guardian Name *</label>
              <input value={sformData.par || ''} onChange={(e) => setSformData({ ...sformData, par: e.target.value })} />
              <label>Parent Mobile (10 digits)</label>
              <input type="tel" maxLength={10} value={sformData.parp || ''} onChange={(e) => setSformData({ ...sformData, parp: e.target.value })} />
              <label>Date of Birth (DOB) *</label>
              <input type="date" value={sformData.dob || ''} onChange={(e) => setSformData({ ...sformData, dob: e.target.value })} />
              <label>Full Address *</label>
              <input value={sformData.a || ''} onChange={(e) => setSformData({ ...sformData, a: e.target.value })} />
              <label>ID Type</label>
              <select value={sformData.idt || 'Aadhaar'} onChange={(e) => setSformData({ ...sformData, idt: e.target.value })}>
                <option>Aadhaar</option>
                <option>Voter ID</option>
                <option>Driving Licence</option>
                <option>College / School ID</option>
              </select>
              <label>ID Number</label>
              <input value={sformData.idn || ''} onChange={(e) => setSformData({ ...sformData, idn: e.target.value })} />
              <label>Passport Size Photo</label>
              <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSformData({ ...sformData, ph: await imgFit(e.target.files[0], 240) })} />
              {sformData.ph && <img src={sformData.ph} className="pv" alt="" />}
              <label>ID Proof - Front Photo</label>
              <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSformData({ ...sformData, idf: await imgFit(e.target.files[0], 480) })} />
              {sformData.idf && <img src={sformData.idf} className="pv" alt="" />}
              <label>ID Proof - Back Photo</label>
              <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSformData({ ...sformData, idb: await imgFit(e.target.files[0], 480) })} />
              {sformData.idb && <img src={sformData.idb} className="pv" alt="" />}
              <button
                className="full g"
                disabled={sformBusy}
                style={{ marginTop: 14, fontSize: 16, padding: 14 }}
                onClick={submitFormToCloud}
              >
                {sformBusy ? 'Saving to Library Database...' : 'Submit Form ✓'}
              </button>
            </div>
          )}
        </div>
      </main>
    );
  }

  // Dashboard Metrics
  const now = new Date();
  let actCount = 0, expCount = 0, unpSum = 0, colSum = 0, totSum = 0, pendCount = 0, inactCount = 0;
  students.forEach((s) => {
    const d = daysLeft(s.exp);
    if (s.st === 'inactive') {
      inactCount++;
    } else if (s.st === 'temp') {
      unpSum += s.fee;
      pendCount++;
      totSum += s.fee;
    } else if (d < 0) {
      expCount++;
      unpSum += s.fee;
      totSum += s.fee;
    } else {
      actCount++;
      totSum += s.fee;
    }
    (s.paid || []).forEach((p) => {
      const pd = new Date(p.d);
      if (pd.getMonth() === now.getMonth() && pd.getFullYear() === now.getFullYear()) colSum += p.amt;
    });
  });

  const autoWaWindowList = students
    .filter((s) => s && s.st !== 'temp' && s.st !== 'inactive' && s.p && daysLeft(s.exp) >= -2 && daysLeft(s.exp) <= 2)
    .sort((a, b) => a.exp - b.exp);

  const autoEmailWindowList = students
    .filter((s) => s && s.st !== 'temp' && s.st !== 'inactive' && s.em && daysLeft(s.exp) >= -2 && daysLeft(s.exp) <= 2)
    .sort((a, b) => a.exp - b.exp);

  const sendAutoRemWa = (s) => {
    const d = daysLeft(s.exp);
    const expStr = new Date(s.exp).toLocaleDateString('en-IN');
    const msg =
      d < 0
        ? `Hello ${s.n}, aapki *${lib?.name || 'Library'}* (Seat ${s.seat || '-'}) ki membership *${-d} din pehle* (${expStr}) expire ho chuki hai. Kripya *${inr(s.fee)}* fee jama karke apna renewal kara lein.${lib?.upi ? `\nUPI ID: ${lib.upi}` : ''}`
        : `Hello ${s.n}, aapki *${lib?.name || 'Library'}* (Seat ${s.seat || '-'}) ki membership ${d === 0 ? '*aaj*' : d === 1 ? '*kal*' : '*2 din baad*'} (${expStr}) expire hone wali hai. Samay par seat banaye rakhne ke liye *${inr(s.fee)}* fee jama karke renewal kara lein.${lib?.upi ? `\nUPI ID: ${lib.upi}` : ''}`;
    const tag = `${s.id}_${new Date().toISOString().slice(0, 10)}`;
    const nextSent = { ...autoRemSent, [tag]: Date.now() };
    setAutoRemSent(nextSent);
    localStorage.setItem('lm_auto_rem_sent_v1', JSON.stringify(nextSent));
    window.open(`https://wa.me/${toWa91(s.p)}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const filteredStudents = students
    .slice()
    .sort((a, b) => a.exp - b.exp)
    .filter((s) => {
      const d = daysLeft(s.exp);
      const q = searchQ.toLowerCase();
      if (q && !(s.n + s.p + (s.a || '') + (s.sid || '')).toLowerCase().includes(q)) return false;
      if (filterF === 'inact') return s.st === 'inactive';
      if (s.st === 'inactive' && filterF !== 'all') return false;
      if (filterF === 'exp' && (d >= 0 || s.st === 'temp')) return false;
      if (filterF === 'act' && (d < 0 || s.st === 'temp')) return false;
      if (filterF === 'soon' && (d < 0 || d > 7 || s.st === 'temp')) return false;
      if (filterF === 'temp' && s.st !== 'temp') return false;
      if (filterF === 'unp' && !(s.st === 'temp' || d < 0)) return false;
      return true;
    });

  // Reusable Google Backup Account & Offline Failover Widget (Used in Dashboard & Super Admin)
  const renderGoogleBackupWidget = (isMaster = false) => (
    <div className="card" style={{ borderLeft: '5px solid #2563eb' }}>
      <div className="row" style={{ alignItems: 'center' }}>
        <div>
          <b style={{ fontSize: 16, margin: 0, color: '#1e3a8a' }}>
            ☁️ Google Backup Account {isMaster ? '(Master Failover)' : '(Server Failover)'}
          </b>
          <span style={{ display: 'block', marginTop: 2, fontSize: 13 }}>
            {saBackupEmail
              ? `Connected Gmail: ${saBackupEmail}`
              : 'Apni Backup Gmail ID connect karein taaki server band hone par bhi backup data dashboard mein show ho.'}
          </span>
        </div>
        <span className={`tag ${saBackupEmail ? 't-ok' : 't-warn'}`}>
          {saBackupEmail ? 'Connected ✓' : 'Not Connected'}
        </span>
      </div>

      <label style={{ marginTop: 10 }}>Backup Gmail ID *</label>
      <div style={{ display: 'flex', gap: 6 }}>
        <input
          type="email"
          placeholder="yourname@gmail.com"
          value={saBackupEmailInp}
          onChange={(e) => setSaBackupEmailInp(e.target.value)}
          style={{ margin: 0, flex: 1 }}
        />
        <button
          className="g"
          onClick={() => {
            const em = saBackupEmailInp.trim();
            if (!em || !em.includes('@')) {
              setSaBackupStatus('Please enter a valid Gmail address.');
              return;
            }
            setSaBackupEmail(em);
            localStorage.setItem('lm_sa_backup_email', em);
            setSaBackupStatus(`Google Backup Account connected: ${em} ✓`);
          }}
        >
          Connect
        </button>
      </div>

      <div className="acts" style={{ marginTop: 10 }}>
        <button
          style={{ background: '#2563eb' }}
          onClick={() => sendGoogleBackupEmail(saBackupEmailInp || saBackupEmail, isMaster)}
        >
          📧 Send Backup to Gmail Now
        </button>
        <button
          style={{ background: '#0f172a' }}
          onClick={() => {
            const backupObj = isMaster
              ? {
                  app: 'library-manager-saas-master',
                  backupEmail: saBackupEmail || saBackupEmailInp,
                  createdAt: Date.now(),
                  libraries: saList,
                  studentsMap: saAllStudentsMap,
                }
              : {
                  v: 1,
                  app: 'library-manager',
                  backupEmail: saBackupEmail || saBackupEmailInp,
                  at: Date.now(),
                  students,
                  lib,
                  cfg,
                };
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' }));
            a.download = isMaster
              ? `LibrarySaaS-GoogleBackup-${new Date().toISOString().slice(0, 10)}.json`
              : `library-google-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            setSaBackupStatus('Backup JSON downloaded ✓ (Safe to store in Google Drive)');
          }}
        >
          ⬇ Download Backup JSON
        </button>
      </div>

      <div style={{ borderTop: '1px dashed var(--bd)', marginTop: 12, paddingTop: 10 }}>
        <label style={{ margin: '0 0 6px', fontSize: 13 }}>
          📂 Server Down Failover — Load Backup JSON from Gmail / Google Drive into Dashboard:
        </label>
        <input
          type="file"
          accept=".json,application/json"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (!f) return;
            const r = new FileReader();
            r.onload = () => {
              try {
                const parsed = JSON.parse(r.result);
                if (isMaster) {
                  if (!Array.isArray(parsed.libraries)) throw new Error('Invalid master backup');
                  setSaList(parsed.libraries);
                  setSaAllStudentsMap(parsed.studentsMap || {});
                  setSaOfflineMode(true);
                  localStorage.setItem(
                    'lm_sa_google_failover_cache',
                    JSON.stringify({
                      savedAt: parsed.createdAt || Date.now(),
                      libraries: parsed.libraries,
                      studentsMap: parsed.studentsMap || {},
                    })
                  );
                  setSaBackupStatus(`✓ Master Backup loaded in dashboard (${parsed.libraries.length} libraries)!`);
                } else {
                  if (parsed.app !== 'library-manager' || !Array.isArray(parsed.students)) {
                    throw new Error('Invalid library backup');
                  }
                  setStudents(parsed.students);
                  if (parsed.lib) setLib(parsed.lib);
                  if (parsed.cfg) setCfg(parsed.cfg);
                  if (me) {
                    localStorage.setItem(`lm_${me.libId}_students`, JSON.stringify(parsed.students));
                    if (parsed.lib) localStorage.setItem(`lm_${me.libId}_library`, JSON.stringify(parsed.lib));
                    if (parsed.cfg) localStorage.setItem(`lm_${me.libId}_config`, JSON.stringify(parsed.cfg));
                  }
                  setSaOfflineMode(true);
                  setSaBackupStatus(`✓ Backup loaded in dashboard (${parsed.students.length} students)!`);
                }
              } catch {
                setSaBackupStatus('Invalid backup JSON file.');
              }
            };
            r.readAsText(f);
          }}
        />
        {saOfflineMode && (
          <button
            className="full g"
            style={{ marginTop: 6 }}
            onClick={async () => {
              setSaBackupStatus('Syncing backup data back to Cloud Server...');
              try {
                if (isMaster) {
                  for (const item of saList) {
                    await fetch(`${SB_URL}/rest/v1/saas_libraries`, {
                      method: 'POST',
                      headers: sbHeaders(),
                      body: JSON.stringify(item),
                    });
                    const stuArr = saAllStudentsMap[item.lib_id];
                    if (Array.isArray(stuArr)) {
                      await fetch(`${SB_URL}/rest/v1/saas_students`, {
                        method: 'POST',
                        headers: sbHeaders(),
                        body: JSON.stringify({
                          lib_id: item.lib_id,
                          lib_name: item.lib_name || 'Library',
                          students_json: JSON.stringify(stuArr),
                          students_count: stuArr.length,
                          updated_at: Date.now(),
                        }),
                      });
                    }
                  }
                } else if (me) {
                  syncToCloud(me, students, lib, cfg);
                }
                setSaOfflineMode(false);
                setSaBackupStatus('✓ Backup data synced back to Cloud Server!');
              } catch {
                setSaBackupStatus('Server still unreachable. Data remains safely visible offline.');
              }
            }}
          >
            ☁️ Sync Loaded Backup to Cloud Server
          </button>
        )}
      </div>

      {saBackupStatus && (
        <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600, margin: '8px 0 0' }}>
          {saBackupStatus}
        </p>
      )}
    </div>
  );

  const renderSubscriptionBox = (locked) => {
    const sb = cfg.sub || { plan: 'Not Started', exp: 0, seatsLimit: 50, trialUsed: false };
    const dl = daysLeft(sb.exp);
    const pl = SAAS_PLANS.find((x) => x.id === selPlan) || SAAS_PLANS[1];

    return (
      <>
        {isTrialEligible && (
          <div className="card" style={{ background: '#ecfdf5', border: '2px solid #10b981', color: '#065f46' }}>
            <span className="tag t-ok">New Account Offer · ₹0</span>
            <b style={{ fontSize: 20, marginTop: 8 }}>Start Your 30-Day Free Trial</b>
            <span style={{ color: '#047857', display: 'block', margin: '6px 0 12px' }}>
              Use all Library Manager features free for 30 days (up to 50 seats). No payment required right now!
            </span>
            <button
              className="full g"
              style={{ fontSize: 17, padding: 15 }}
              onClick={() => {
                const next = {
                  ...cfg,
                  sub: { plan: 'Free Trial (30 Days)', exp: Date.now() + 30 * D, seatsLimit: 50, trialUsed: true, manualLock: false },
                };
                putCfg(next);
                setView(role === 'admin' ? 'dash' : 'list');
              }}
            >
              🚀 Start 30-Day Free Trial Now
            </button>
          </div>
        )}

        {!isTrialEligible && locked && (
          <div className="card" style={{ background: '#fee2e2', borderColor: '#fca5a5', color: '#991b1b' }}>
            <span className="tag t-bad">Service Locked · Trial / Plan Expired</span>
            <b style={{ fontSize: 20, marginTop: 8 }}>Subscription Expired</b>
            <span style={{ color: '#7f1d1d' }}>
              Your 30-day free trial or plan has ended. Choose a plan below and pay via UPI to unlock your library dashboard.
            </span>
          </div>
        )}

        {!isTrialEligible && !locked && (
          <div className="card">
            <span className="tag t-ok">Active</span>
            <b style={{ fontSize: 20 }}>{sb.plan}</b>
            <span>
              Expiring in <b>{dl} day(s)</b> · Valid till {new Date(sb.exp).toLocaleDateString('en-IN')}
            </span>
          </div>
        )}

        <div className="card">
          <b style={{ fontSize: 17 }}>Choose a Subscription Plan</b>
          <span>Select your library seat capacity:</span>
          <div style={{ marginTop: 10 }}>
            {SAAS_PLANS.map((p) => {
              const on = p.id === selPlan;
              return (
                <div
                  key={p.id}
                  onClick={() => setSelPlan(p.id)}
                  style={{
                    border: `2px solid ${on ? 'var(--pr)' : 'var(--bd)'}`,
                    background: on ? 'rgba(37,99,235,.07)' : 'var(--card)',
                    borderRadius: 14,
                    padding: 12,
                    marginBottom: 8,
                    cursor: 'pointer',
                  }}
                >
                  <div className="row">
                    <div>
                      <b style={{ fontSize: 16, margin: 0 }}>{p.name}</b>
                      <span>
                        {p.seats} · {p.days} days
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className={`tag ${on ? 't-ok' : 't-warn'}`}>{p.badge}</span>
                      <b style={{ fontSize: 19, color: 'var(--pr)' }}>₹{p.price.toLocaleString('en-IN')}/-</b>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="card" style={{ textAlign: 'center' }}>
          <b style={{ fontSize: 17 }}>
            Pay ₹{pl.price.toLocaleString('en-IN')}/- to Activate ({pl.name})
          </b>
          <span style={{ display: 'block', marginBottom: 10 }}>Scan QR or pay to Software Vendor UPI ID</span>
          <img
            src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
              `upi://pay?pa=${VENDOR_UPI}&pn=SR%20Library%20Software&am=${pl.price}&cu=INR`
            )}`}
            alt="Vendor UPI QR"
            style={{ maxWidth: 220, width: '100%', borderRadius: 14, border: '1px solid var(--bd)', margin: '0 auto 10px', display: 'block' }}
          />
          <div style={{ background: 'var(--bg)', padding: 10, borderRadius: 12, marginBottom: 10 }}>
            <span style={{ fontSize: 12 }}>Software Vendor UPI ID</span>
            <b style={{ fontSize: 17, margin: '2px 0' }}>{VENDOR_UPI}</b>
            <button
              style={{ padding: '6px 12px', fontSize: 13, marginTop: 4 }}
              onClick={() => {
                navigator.clipboard?.writeText(VENDOR_UPI);
                setStatusMsg(`UPI ID copied: ${VENDOR_UPI} ✓`);
              }}
            >
              Copy UPI ID
            </button>
          </div>
          <a
            className="btn g full"
            style={{ marginBottom: 10 }}
            href={`upi://pay?pa=${VENDOR_UPI}&pn=SR%20Library%20Software&am=${pl.price}&cu=INR&tn=${encodeURIComponent(pl.name)}`}
          >
            Pay ₹{pl.price} via UPI App
          </a>
          <label style={{ textAlign: 'left', display: 'block' }}>Enter 12-digit UTR / Payment Reference No *</label>
          <input value={utrInp} onChange={(e) => setUtrInp(e.target.value)} placeholder="e.g. 434512987654" />
          <button
            className="full"
            onClick={() => {
              if (!utrInp.trim()) {
                setStatusMsg('Please enter Transaction ID / UTR after payment.');
                return;
              }
              const msg = `Hello, I have paid ₹${pl.price} for *Library Manager Software* (${pl.name}).\nLibrary: ${lib?.name || ''}\nOwner Mobile: ${lib?.mob || me?.mobile}\nUTR / Ref No: ${utrInp}\nPlease activate my subscription.`;
              window.open(`https://wa.me/${VENDOR_WHATSAPP}?text=${encodeURIComponent(msg)}`, '_blank');
              setStatusMsg('Activation request sent on WhatsApp ✓');
            }}
          >
            Submit Payment &amp; Send on WhatsApp
          </button>

          <div style={{ borderTop: '1px dashed var(--bd)', margin: '14px 0 10px', paddingTop: 12, textAlign: 'left' }}>
            <label>Already Paid? Enter Activation Key from Admin</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input
                value={actCodeInp}
                onChange={(e) => setActCodeInp(e.target.value.toUpperCase())}
                placeholder="e.g. SR-365-XXXXXX"
                style={{ margin: 0, flex: 1 }}
              />
              <button
                className="g"
                onClick={() => {
                  const mob = lib?.mob || me?.mobile || '';
                  let validDays = 0, planName = '', sLim = 50;
                  if (actCodeInp === makeActCode(mob, 30)) { validDays = 30; planName = 'Monthly Plan'; }
                  else if (actCodeInp === makeActCode(mob, 365)) { validDays = 365; planName = '1 Year Plan (Up to 50 Seats)'; }
                  else if (actCodeInp === makeActCode(mob, 366)) { validDays = 365; planName = '1 Year Unlimited Plan (100+ Seats)'; sLim = 999; }
                  if (!validDays) {
                    setStatusMsg('Invalid Activation Key.');
                    return;
                  }
                  const next = {
                    ...cfg,
                    sub: { plan: planName, exp: Math.max(cfg.sub?.exp || 0, Date.now()) + validDays * D, seatsLimit: sLim, trialUsed: true, manualLock: false },
                  };
                  putCfg(next);
                  setStatusMsg('Subscription Activated ✓');
                  setView(role === 'admin' ? 'dash' : 'list');
                }}
              >
                Activate
              </button>
            </div>
          </div>
          {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600 }}>{statusMsg}</p>}
        </div>
      </>
    );
  };

  const MenuItem = ({ title, desc, onClick, color = '#7c3aed', badge }) => (
    <div className="card" style={{ borderLeft: `5px solid ${color}`, cursor: 'pointer' }} onClick={onClick}>
      <b style={{ fontSize: 17, margin: 0 }}>
        {title} {badge}
      </b>
      <span>{desc}</span>
    </div>
  );

  const SectionHeading = ({ title, color }) => (
    <p style={{ fontWeight: 700, color, margin: '16px 4px 6px', letterSpacing: 1 }}>● {title}</p>
  );

  const activeSpStudent = students.find((x) => x.id === spId);

  return (
    <>
      <header style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {lib?.logo ? (
            <img src={lib.logo} alt="Logo" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--bd)' }} />
          ) : (
            <span style={{ fontSize: 24 }}>📚</span>
          )}
          <div>
            <span>{(lib ? lib.name : 'Library Manager') + (role === 'mgr' ? ' (Manager)' : '')}</span>
            <small>{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</small>
          </div>
        </div>
        {me && (
          <button onClick={logout} style={{ background: '#dc2626', padding: '8px 12px' }}>
            Sign out
          </button>
        )}
      </header>

      <main>
        {/* 1. AUTH SCREEN */}
        {(!me || view === 'auth') && (
          <div className="card">
            <b style={{ fontSize: 20 }}>
              {isForgot ? 'Reset Password / PIN' : isSignup ? 'Create library account' : 'Sign in'}
            </b>
            <span>
              {isForgot
                ? 'Verify your registered mobile number & library name to set a new password.'
                : 'Every library has its own account and its own separate data.'}
            </span>

            {isForgot ? (
              <div style={{ marginTop: 10 }}>
                <label>Registered Mobile number *</label>
                <input
                  type="tel"
                  maxLength={10}
                  value={fgForm.mob}
                  onChange={(e) => setFgForm({ ...fgForm, mob: e.target.value })}
                  placeholder="10-digit mobile number"
                />
                <label>Library Name * (for Owner verification)</label>
                <input
                  value={fgForm.libName}
                  onChange={(e) => setFgForm({ ...fgForm, libName: e.target.value })}
                  placeholder="e.g. S R Library"
                />
                <label>New Password * (at least 6 characters)</label>
                <input
                  type="password"
                  value={fgForm.newPw}
                  onChange={(e) => setFgForm({ ...fgForm, newPw: e.target.value })}
                  placeholder="Enter new password"
                />
                <button
                  className="full g"
                  onClick={() => {
                    const m = clean10(fgForm.mob);
                    if (m.length !== 10) {
                      setAuthErr('Please enter a valid 10-digit mobile number.');
                      return;
                    }
                    const u = acc.users.find((x) => x.mobile === m);
                    if (!u) {
                      setAuthErr('No account found with this mobile number on this device.');
                      return;
                    }
                    if (u.role === 'manager') {
                      setAuthErr('Manager PIN can only be viewed or changed by your Library Owner (Account → Managers).');
                      return;
                    }
                    const libObj = acc.libs.find((l) => l.id === u.libId);
                    if (!fgForm.libName.trim() || !libObj || libObj.name.trim().toLowerCase() !== fgForm.libName.trim().toLowerCase()) {
                      setAuthErr('Library Name does not match our records.');
                      return;
                    }
                    if (fgForm.newPw.length < 6) {
                      setAuthErr('New password must be at least 6 characters.');
                      return;
                    }
                    const nextUsers = acc.users.map((x) => (x.id === u.id ? { ...x, pw: fgForm.newPw } : x));
                    saveAcc({ ...acc, users: nextUsers });
                    setAuthErr('');
                    setFgForm({ mob: '', libName: '', newPw: '' });
                    setIsForgot(false);
                    alert('Password reset successful ✓ Ab naye password se Sign in karein.');
                  }}
                >
                  Update New Password ✓
                </button>
                <div style={{ marginTop: 10, textAlign: 'center' }}>
                  <a
                    style={{ fontSize: 13, color: '#16a34a', fontWeight: 600, textDecoration: 'none' }}
                    target="_blank"
                    rel="noopener"
                    href={`https://wa.me/91${SUPPORT_MOB}?text=${encodeURIComponent(`Hello, I forgot my Library Manager password for mobile ${fgForm.mob || ''}. Please help.`)}`}
                  >
                    💬 Need Help? Contact Support on WhatsApp
                  </a>
                </div>
              </div>
            ) : !isSignup ? (
              <div style={{ marginTop: 10 }}>
                <label>Mobile number</label>
                <input type="tel" maxLength={10} value={authForm.lmb} onChange={(e) => setAuthForm({ ...authForm, lmb: e.target.value })} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ margin: 0 }}>Password / PIN</label>
                  <button
                    type="button"
                    style={{ background: 'none', color: 'var(--pr)', fontSize: 13, fontWeight: 600, padding: '2px 0' }}
                    onClick={() => {
                      setIsForgot(true);
                      setAuthErr('');
                      setFgForm({ mob: authForm.lmb || '', libName: '', newPw: '' });
                    }}
                  >
                    Forgot Password / PIN?
                  </button>
                </div>
                <input type="password" value={authForm.lpw} onChange={(e) => setAuthForm({ ...authForm, lpw: e.target.value })} />
                <button className="full" onClick={handleLogin}>Sign in</button>
              </div>
            ) : (
              <div style={{ marginTop: 10 }}>
                <label>Library name *</label>
                <input value={authForm.sn} onChange={(e) => setAuthForm({ ...authForm, sn: e.target.value })} />
                <label>Your name (owner)</label>
                <input value={authForm.so} onChange={(e) => setAuthForm({ ...authForm, so: e.target.value })} />
                <label>Mobile number * (you sign in with this)</label>
                <input type="tel" maxLength={10} value={authForm.sm} onChange={(e) => setAuthForm({ ...authForm, sm: e.target.value })} />
                <label>Library address *</label>
                <input value={authForm.sa} onChange={(e) => setAuthForm({ ...authForm, sa: e.target.value })} />
                <label>Password * (at least 6 characters)</label>
                <input type="password" value={authForm.sp} onChange={(e) => setAuthForm({ ...authForm, sp: e.target.value })} />
                <button className="full" onClick={handleSignup}>Create library account</button>
              </div>
            )}

            {authErr && <p style={{ color: 'var(--bad)', fontWeight: 600 }}>{authErr}</p>}

            <button
              style={{ background: 'none', color: 'var(--pr)', padding: '8px 0' }}
              onClick={() => {
                if (isForgot) setIsForgot(false);
                else setIsSignup(!isSignup);
                setAuthErr('');
              }}
            >
              {isForgot ? '‹ Back to Sign in' : isSignup ? 'I already have an account' : 'Create a new library account'}
            </button>

            <div style={{ borderTop: '1px dashed var(--bd)', marginTop: 10, paddingTop: 8, textAlign: 'right' }}>
              <button
                style={{ background: 'none', color: 'var(--mu)', fontSize: 12, padding: '4px 0' }}
                onClick={() => {
                  const pin = prompt('Enter Super Admin Master PIN:');
                  if (pin === saPin) {
                    setView('super');
                    loadSuperAdminList();
                  } else if (pin !== null) {
                    alert('Wrong Master PIN!');
                  }
                }}
              >
                🔐 Software Owner / Super Admin
              </button>
            </div>
          </div>
        )}

        {/* 2. LOCK SCREEN */}
        {me && view === 'lock' && (
          <>
            {renderSubscriptionBox(true)}
            <div className="card" style={{ textAlign: 'center' }}>
              <b style={{ fontSize: 16 }}>Need Help or Activation Support?</b>
              <span>📞 +91 {SUPPORT_MOB} · ✉️ {SUPPORT_EMAIL}</span>
              <div className="acts" style={{ justifyContent: 'center', marginTop: 10 }}>
                <a className="btn g" target="_blank" rel="noopener" href={`https://wa.me/91${SUPPORT_MOB}?text=${encodeURIComponent('Hello, I need help with Library Manager subscription activation.')}`}>
                  WhatsApp Support
                </a>
                <a className="btn" href={`tel:+91${SUPPORT_MOB}`}>Call Now</a>
              </div>
            </div>
          </>
        )}

        {/* 3. DASHBOARD VIEW (MAIN ADMIN ONLY) */}
        {me && view === 'dash' && role === 'admin' && (
          <>
            {/* OFFLINE / SERVER DOWN BANNER ON DASHBOARD */}
            {saOfflineMode && (
              <div className="card" style={{ background: '#fff7ed', border: '2px solid #f97316', color: '#9a3412' }}>
                <span className="tag t-warn">⚠️ Server Unreachable · Google Backup Failover Mode</span>
                <b style={{ fontSize: 16, marginTop: 6, color: '#7c2d12' }}>
                  Showing Offline / Google Backup Data in Dashboard
                </b>
                <span style={{ fontSize: 13, color: '#9a3412', display: 'block', marginTop: 3 }}>
                  Main cloud server abhi respond nahi kar raha hai, isliye aapka saved backup data dashboard par dikh raha hai.
                </span>
              </div>
            )}

            {/* GOOGLE BACKUP & DATA BACKUP BAR IN DASHBOARD */}
            <div
              onClick={() => setDashBackupOpen(!dashBackupOpen)}
              style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10, padding: '14px 16px',
                borderRadius: 20, marginBottom: 10, cursor: 'pointer', fontSize: 15,
                background: saBackupEmail ? '#eff6ff' : '#fdeeee',
                border: `1.5px solid ${saBackupEmail ? '#93c5fd' : '#fca5a5'}`,
                color: saBackupEmail ? '#1e3a8a' : '#7a3b3b',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 22 }}>{saBackupEmail ? '☁️' : '⚠'}</span>
                <div>
                  <b style={{ fontSize: 15, margin: 0, display: 'block' }}>
                    {saBackupEmail ? `Google Backup Connected (${saBackupEmail})` : 'Connect Google Backup Account'}
                  </b>
                  <span style={{ fontSize: 12 }}>
                    {saBackupEmail ? 'Tap to send backup to Gmail or load backup file' : 'Add Backup Gmail ID for server failover protection'}
                  </span>
                </div>
              </div>
              <span style={{ fontWeight: 700, fontSize: 13 }}>{dashBackupOpen ? '▲' : '▼'}</span>
            </div>

            {dashBackupOpen && renderGoogleBackupWidget(false)}

            {/* SEPARATE SECTION 1: AUTO EMAIL RENEWAL REMINDER (-2 TO +2 DAYS VIA RESEND) */}
            <div className="card" style={{ borderLeft: '5px solid #7c3aed' }}>
              <div className="row" style={{ alignItems: 'center' }}>
                <div>
                  <b style={{ fontSize: 16, margin: 0, color: '#5b21b6' }}>📧 Auto Email Renewal Reminder (Resend)</b>
                  <span style={{ display: 'block', marginTop: 2 }}>
                    Window: <b>2 din pehle se 2 din baad tak (-2 to +2d)</b> · Email Due: <b>{autoEmailWindowList.length}</b>
                    <br /><small>2 din baad auto band hokar Student Profile mein Manual option mein chala jata hai.</small>
                  </span>
                </div>
                <label style={{ display: 'flex', alignItems: 'center', gap: 4, margin: 0, fontSize: 12, fontWeight: 700 }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto', margin: 0 }}
                    checked={cfg.emailAuto?.autoRenewalRem !== false}
                    onChange={(e) => putCfg({ ...cfg, emailAuto: { ...cfg.emailAuto, autoRenewalRem: e.target.checked } })}
                  />
                  Auto ON
                </label>
              </div>
              {mailStatus && <p style={{ fontSize: 12, color: 'var(--ok)', fontWeight: 600, margin: '6px 0 0' }}>{mailStatus}</p>}
              {autoEmailWindowList.length > 0 ? (
                <div style={{ marginTop: 8 }}>
                  {autoEmailWindowList.map((s) => {
                    const d = daysLeft(s.exp);
                    const todayKey = `${s.id}_${new Date().toISOString().slice(0, 10)}`;
                    const sentToday = !!autoEmailSent[todayKey];
                    return (
                      <div key={s.id} style={{ borderTop: '1px dashed var(--bd)', padding: '8px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ fontSize: 13 }}>
                          <b style={{ fontSize: 14, display: 'inline', margin: 0 }}>{s.n}</b> · ✉️ {s.em}
                          <br />
                          <span style={{ color: 'var(--mu)' }}>
                            Seat {s.seat || '-'} · Exp: {new Date(s.exp).toLocaleDateString('en-IN')} · {inr(s.fee)}
                          </span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span className={`tag ${d < 0 ? 't-bad' : 't-warn'}`}>
                            {d < 0 ? `${-d}d late` : d === 0 ? 'Exp Today' : `${d}d left`}
                          </span>
                          <br />
                          <button
                            style={{ marginTop: 4, padding: '5px 10px', fontSize: 12, background: sentToday ? '#16a34a' : '#7c3aed' }}
                            onClick={() => sendRenewalReminderEmail(s, false)}
                          >
                            {sentToday ? 'Auto Sent ✓' : 'Send Mail'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <span style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                  Abhi -2 se +2 din window mein koi email-registered student due nahi hai.
                </span>
              )}
            </div>

            {/* SEPARATE SECTION 2: AUTO WHATSAPP RENEWAL REMINDER (-2 TO +2 DAYS) */}
            <div className="card" style={{ borderLeft: '5px solid #25a244' }}>
              <div className="row">
                <div>
                  <b style={{ fontSize: 16, margin: 0, color: '#15803d' }}>💬 Auto WhatsApp Renewal Reminder (-2 to +2d)</b>
                  <span style={{ display: 'block', marginTop: 2 }}>
                    Window: <b>2 din pehle se expiry ke 2 din baad tak</b> · WA Due: <b>{autoWaWindowList.length}</b>
                  </span>
                </div>
              </div>
              {autoWaWindowList.length > 0 ? (
                <div style={{ marginTop: 8 }}>
                  {autoWaWindowList.map((s) => {
                    const d = daysLeft(s.exp);
                    return (
                      <div key={s.id} style={{ borderTop: '1px dashed var(--bd)', padding: '8px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <div style={{ fontSize: 13 }}>
                          <b style={{ fontSize: 14, display: 'inline', margin: 0 }}>{s.n}</b> · 📞 {s.p}
                          <br />
                          <span style={{ color: 'var(--mu)' }}>
                            Seat {s.seat || '-'} · Exp: {new Date(s.exp).toLocaleDateString('en-IN')} · {inr(s.fee)}
                          </span>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <span className={`tag ${d < 0 ? 't-bad' : 't-warn'}`}>
                            {d < 0 ? `${-d}d late` : d === 0 ? 'Exp Today' : `${d}d left`}
                          </span>
                          <br />
                          <button style={{ marginTop: 4, padding: '5px 10px', fontSize: 12, background: '#25a244' }} onClick={() => sendAutoRemWa(s)}>
                            Send WA
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <span style={{ display: 'block', marginTop: 6, fontSize: 12 }}>
                  Abhi -2 se +2 din window mein koi WhatsApp due student nahi hai.
                </span>
              )}
            </div>

            <div className="card" style={{ background: '#fef3c7', color: '#78350f' }}>
              <span style={{ color: '#92400e' }}>Expected earning this month</span>
              <b>{inr(totSum)}</b>
            </div>

            <div className="grid">
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setFilterF('all'); setView('list'); }}>
                <span>Total Students ›</span>
                <b>{students.length - pendCount - inactCount}</b>
              </div>
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setFilterF('act'); setView('list'); }}>
                <span>Active ›</span>
                <b style={{ color: 'var(--ok)' }}>{actCount}</b>
              </div>
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setFilterF('exp'); setView('list'); }}>
                <span>Expired ›</span>
                <b style={{ color: 'var(--bad)' }}>{expCount}</b>
              </div>
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setFilterF('inact'); setView('list'); }}>
                <span>Inactive ›</span>
                <b style={{ color: '#64748b' }}>{inactCount}</b>
              </div>
            </div>

            <div className="grid">
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setFilterF('unp'); setView('list'); }}>
                <span>Unpaid Fees ›</span>
                <b>{inr(unpSum)}</b>
              </div>
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setSubTab('trial'); setView('sub'); }}>
                <span>On Trial ›</span>
                <b style={{ color: '#2563eb' }}>{(cfg.tr || []).filter((t) => t.end >= Date.now()).length}</b>
              </div>
            </div>

            <div className="grid">
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setSubTab('enq'); setView('sub'); }}>
                <span>Enquiry ›</span>
                <b style={{ color: '#9333ea' }}>{(cfg.en || []).length}</b>
              </div>
              <div className="card" style={{ cursor: 'pointer' }} onClick={() => { setSubTab('req'); setView('sub'); }}>
                <span>Pending Verify ›</span>
                <b style={{ color: '#d97706' }}>{pendCount}</b>
              </div>
            </div>

            <div className="card">
              <span>Collected this month</span>
              <b style={{ color: 'var(--ok)' }}>{inr(colSum)}</b>
            </div>

            {/* DASHBOARD ANALYTICS CHARTS & AVAILABLE SEATS */}
            {(() => {
              const totalSeats = cfg.seats || 30;
              const shiftFreeList = (cfg.sh || []).map((shObj, idx) => {
                const freeNums = [];
                for (let n = 1; n <= totalSeats; n++) {
                  if (!busy(shObj.n, n, 0)) freeNums.push(n);
                }
                return { idx: idx + 1, name: shObj.n, freeNums };
              });

              const dateMap = {};
              students.forEach((st) => {
                (st.paid || []).forEach((p) => {
                  const key = new Date(p.d).toISOString().slice(0, 10);
                  dateMap[key] = (dateMap[key] || 0) + Number(p.amt || 0);
                });
              });
              const feeDates = Object.keys(dateMap).sort().slice(-6);
              const feeVals = feeDates.map((k) => dateMap[k]);
              const maxFee = Math.max(...feeVals, 100);
              const minFee = feeVals.length ? Math.min(...feeVals) : 0;

              const soonCount = students.filter((x) => x.st !== 'temp' && x.st !== 'inactive' && daysLeft(x.exp) >= 0 && daysLeft(x.exp) <= 7).length;
              const regularCount = Math.max(0, actCount - soonCount);
              const barItems = [
                { label: 'Regular', val: regularCount },
                { label: 'Expiring', val: soonCount },
                { label: 'Pending', val: pendCount },
                { label: 'Expired', val: expCount },
              ];
              const maxBar = Math.max(...barItems.map((b) => b.val), 5);

              const palette = ['#fb4f68', '#0ea5e9', '#c084fc', '#facc15', '#10b981', '#f97316', '#6366f1'];
              const shiftCounts = (cfg.sh || []).map((shObj, i) => ({
                name: shObj.n,
                count: students.filter((x) => x.st !== 'inactive' && x.s === shObj.n).length,
                color: palette[i % palette.length],
              }));
              const totalShiftStu = shiftCounts.reduce((a, b) => a + b.count, 0) || 1;
              let accPct = 0;
              const donutStops = shiftCounts.map((sc) => {
                const start = accPct;
                accPct += (sc.count / totalShiftStu) * 100;
                return `${sc.color} ${start.toFixed(1)}% ${accPct.toFixed(1)}%`;
              }).join(', ');

              const totFeePie = (colSum + unpSum) || 1;
              const paidPct = Math.min(100, Math.max(0, (colSum / totFeePie) * 100));

              return (
                <>
                  <div className="card">
                    <div style={{ fontSize: 13, fontWeight: 700, color: 'var(--mu)', letterSpacing: 0.6, marginBottom: 10 }}>
                      AVAILABLE SEAT &amp; SHIFT
                    </div>
                    {shiftFreeList.map((item) => (
                      <div
                        key={item.name}
                        onClick={() => { setSubTab('seat'); setView('sub'); }}
                        style={{
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          background: '#f8fafc',
                          border: '1px solid var(--bd)',
                          borderRadius: 16,
                          padding: '10px 12px',
                          marginBottom: 8,
                          cursor: 'pointer',
                        }}
                      >
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          <div style={{ position: 'relative', width: 40, height: 40, borderRadius: '50%', background: '#0284c7', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 18 }}>
                            💺
                            <span style={{ position: 'absolute', top: -3, left: -3, width: 18, height: 18, borderRadius: '50%', background: '#f97316', color: '#fff', fontSize: 11, fontWeight: 700, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                              {item.idx}
                            </span>
                          </div>
                          <div>
                            <div style={{ fontWeight: 700, fontSize: 14, color: '#0f172a' }}>{item.name}</div>
                            <div style={{ display: 'flex', gap: 4, flexWrap: 'wrap', marginTop: 4 }}>
                              {item.freeNums.slice(0, 5).map((num) => (
                                <span key={num} style={{ background: '#16a34a', color: '#fff', borderRadius: 99, padding: '2px 7px', fontSize: 11, fontWeight: 700 }}>
                                  {num}
                                </span>
                              ))}
                              {item.freeNums.length > 5 && (
                                <span style={{ background: '#15803d', color: '#fff', borderRadius: 99, padding: '2px 7px', fontSize: 11, fontWeight: 700 }}>
                                  +{item.freeNums.length - 5}
                                </span>
                              )}
                              {item.freeNums.length === 0 && (
                                <span style={{ fontSize: 12, color: '#dc2626', fontWeight: 600 }}>Full</span>
                              )}
                            </div>
                          </div>
                        </div>
                        <div style={{ background: '#dcfce7', color: '#166534', borderRadius: 99, padding: '4px 10px', fontSize: 13, fontWeight: 700 }}>
                          ✓ {item.freeNums.length}
                        </div>
                      </div>
                    ))}
                  </div>

                  <div className="card" style={{ textAlign: 'center' }}>
                    <b style={{ fontSize: 18, marginBottom: 8 }}>Fee collections</b>
                    {feeDates.length > 0 ? (
                      <svg viewBox="0 0 320 175" style={{ width: '100%', height: 'auto', overflow: 'visible' }}>
                        {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
                          const y = 20 + t * 120;
                          const val = Math.round(maxFee - t * (maxFee - minFee));
                          return (
                            <g key={i}>
                              <line x1="42" y1={y} x2="305" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                              <text x="36" y={y + 4} fontSize="10" fill="#64748b" textAnchor="end">₹{val}</text>
                            </g>
                          );
                        })}
                        {(() => {
                          const pts = feeDates.map((dt, idx) => {
                            const x = feeDates.length === 1 ? 170 : 55 + (idx / (feeDates.length - 1)) * 235;
                            const norm = maxFee === minFee ? 0.5 : (feeVals[idx] - minFee) / (maxFee - minFee);
                            const y = 140 - norm * 120;
                            return { x, y, dt, val: feeVals[idx] };
                          });
                          const dPath = pts.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ');
                          return (
                            <>
                              <path d={dPath} fill="none" stroke="#0ea5e9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                              {pts.map((p, i) => (
                                <g key={i}>
                                  <circle cx={p.x} cy={p.y} r="4.5" fill="#0284c7" />
                                  <text x={p.x} y="160" fontSize="9.5" fill="#475569" textAnchor="middle">{p.dt.slice(5)}</text>
                                </g>
                              ))}
                            </>
                          );
                        })()}
                      </svg>
                    ) : (
                      <span style={{ fontSize: 13 }}>No fee collection records yet.</span>
                    )}
                  </div>

                  <div className="card" style={{ textAlign: 'center' }}>
                    <b style={{ fontSize: 18, marginBottom: 8 }}>Student Status Overview</b>
                    <svg viewBox="0 0 320 175" style={{ width: '100%', height: 'auto' }}>
                      {[0, 0.5, 1].map((t, i) => {
                        const y = 20 + t * 115;
                        const val = Math.round(maxBar * (1 - t));
                        return (
                          <g key={i}>
                            <line x1="34" y1={y} x2="305" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                            <text x="28" y={y + 4} fontSize="10" fill="#64748b" textAnchor="end">{val}</text>
                          </g>
                        );
                      })}
                      {barItems.map((b, i) => {
                        const barW = 42;
                        const x = 48 + i * 65;
                        const h = (b.val / maxBar) * 115;
                        const y = 135 - h;
                        return (
                          <g key={b.label}>
                            <rect x={x} y={y} width={barW} height={Math.max(2, h)} rx="4" fill="#93a5cf" stroke="#4f6bed" strokeWidth="1.5" />
                            <text x={x + barW / 2} y={y - 4} fontSize="10.5" fontWeight="700" fill="#1e293b" textAnchor="middle">{b.val}</text>
                            <text x={x + barW / 2} y="154" fontSize="10" fill="#475569" textAnchor="middle">{b.label}</text>
                          </g>
                        );
                      })}
                    </svg>
                  </div>

                  <div className="card" style={{ textAlign: 'center' }}>
                    <b style={{ fontSize: 18, marginBottom: 10 }}>Shift-wise student</b>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, textAlign: 'left', fontSize: 12, marginBottom: 14 }}>
                      {shiftCounts.map((sc) => (
                        <div key={sc.name} style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                          <span style={{ width: 18, height: 10, borderRadius: 3, background: sc.color, display: 'inline-block', flexShrink: 0 }} />
                          <span style={{ color: '#334155', fontWeight: 600 }}>{sc.name} ({sc.count})</span>
                        </div>
                      ))}
                    </div>
                    <div
                      style={{
                        width: 156,
                        height: 156,
                        borderRadius: '50%',
                        margin: '0 auto',
                        background: students.filter((x) => x.st !== 'inactive').length ? `conic-gradient(${donutStops})` : '#e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      }}
                    >
                      <div style={{ width: 78, height: 78, borderRadius: '50%', background: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 800, fontSize: 16 }}>
                        {students.filter((x) => x.st !== 'inactive').length}
                      </div>
                    </div>
                  </div>

                  <div className="card" style={{ textAlign: 'center' }}>
                    <b style={{ fontSize: 18, marginBottom: 10 }}>Paid vs Unpaid Fees</b>
                    <div style={{ display: 'flex', justifyContent: 'center', gap: 18, fontSize: 13, fontWeight: 600, marginBottom: 14 }}>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#334155' }}>
                        <span style={{ width: 20, height: 10, borderRadius: 3, background: '#c056f5', display: 'inline-block' }} />
                        Paid ({inr(colSum)})
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: '#334155' }}>
                        <span style={{ width: 20, height: 10, borderRadius: 3, background: '#facc15', display: 'inline-block' }} />
                        Unpaid ({inr(unpSum)})
                      </span>
                    </div>
                    <div
                      style={{
                        width: 164,
                        height: 164,
                        borderRadius: '50%',
                        margin: '0 auto',
                        background: `conic-gradient(#c056f5 0% ${paidPct.toFixed(1)}%, #facc15 ${paidPct.toFixed(1)}% 100%)`,
                        border: '2px solid #fff',
                        boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
                      }}
                    />
                  </div>
                </>
              );
            })()}

            <b style={{ fontSize: 17 }}>Recent admissions</b>
            <div style={{ marginTop: 8 }}>
              {students.slice().sort((a, b) => b.id - a.id).slice(0, 8).map((s) => {
                const d = daysLeft(s.exp);
                return (
                  <div
                    key={s.id}
                    className="card"
                    style={{ cursor: 'pointer', opacity: s.st === 'inactive' ? 0.72 : 1 }}
                    onClick={() => {
                      if (s.st === 'temp') {
                        setSubTab('req');
                        setView('sub');
                      } else {
                        setPayId(s.id);
                        setIcMode(false);
                        setView('pay');
                      }
                    }}
                  >
                    <div className="row">
                      <div>
                        <b style={{ fontSize: 16, margin: 0 }}>{s.n}</b>
                        <span>
                          {s.sid || '-'} · {s.s} · Seat {s.seat || '-'}
                          {s.st === 'temp' && s.payMode ? ` · Paid (${s.payMode})` : ''}
                        </span>
                      </div>
                      {s.st === 'inactive' ? (
                        <span className="tag" style={{ background: '#e2e8f0', color: '#475569' }}>Inactive</span>
                      ) : s.st === 'temp' ? (
                        <span className="tag t-warn">Pending verification</span>
                      ) : d < 0 ? (
                        <span className="tag t-bad">Expired</span>
                      ) : (
                        <span className="tag t-ok">Active</span>
                      )}
                    </div>
                  </div>
                );
              })}
              {students.length === 0 && (
                <div className="card">
                  <span>No admissions yet.</span>
                </div>
              )}
            </div>

            <button className="full" onClick={() => setView('add')}>+ New Student</button>
            <button className="full" style={{ background: '#a65a66', marginTop: 8 }} onClick={() => setView('setup')}>
              ⚙ Library Details
            </button>
          </>
        )}

        {/* 4. STUDENTS LIST VIEW */}
        {me && view === 'list' && (
          <>
            <input placeholder="Search name or phone.." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
            <select value={filterF} onChange={(e) => setFilterF(e.target.value)}>
              <option value="all">All students</option>
              <option value="act">Active</option>
              <option value="inact">Inactive / Deactivated</option>
              <option value="exp">Expired</option>
              <option value="soon">Expiring soon (7 days)</option>
              <option value="temp">Pending verification</option>
              <option value="unp">Unpaid (expired + temporary)</option>
            </select>

            {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600, margin: '0 0 6px' }}>{statusMsg}</p>}

            <button style={{ background: '#0284c7', marginBottom: 10, fontSize: 13, padding: '8px 12px' }} onClick={restoreStudentsFromCloud}>
              ☁ Sync / Restore Students from Cloud DB
            </button>

            {filteredStudents.map((s) => {
              const d = daysLeft(s.exp);
              const isInactive = s.st === 'inactive';
              const waMsg = encodeURIComponent(
                `Hello ${s.n}, your library fee of ${inr(s.fee)} ${d < 0 ? 'is overdue' : 'is due on ' + new Date(s.exp).toLocaleDateString('en-IN')}. Please pay your fee. Thank you.`
              );
              return (
                <div key={s.id} className="card" style={{ opacity: isInactive ? 0.78 : 1, borderLeft: isInactive ? '4px solid #94a3b8' : undefined }}>
                  <div className="row" style={{ cursor: 'pointer' }} onClick={() => { setSpId(s.id); setView('sp'); }}>
                    <div>
                      {s.ph && <img className="av" src={s.ph} alt="" />}
                      <b style={{ fontSize: 17 }}>{s.n}</b>
                      <span>
                        ID {s.sid || '-'} · Seat {s.seat || '-'} · {s.s}
                        <br />📞 {s.p}
                        {s.st === 'temp' && s.payMode ? ` · 💳 ${s.payMode} received` : ''}
                      </span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      {isInactive ? (
                        <span className="tag" style={{ background: '#e2e8f0', color: '#475569' }}>Inactive</span>
                      ) : s.st === 'temp' ? (
                        <span className="tag t-warn">Pending verification</span>
                      ) : d < 0 ? (
                        <span className="tag t-bad">Expired {-d} days late</span>
                      ) : d <= 7 ? (
                        <span className="tag t-warn">{d} days left</span>
                      ) : (
                        <span className="tag t-ok">Active · {d} days left</span>
                      )}
                      <br />
                      <b style={{ fontSize: 16 }}>{inr(s.fee)}</b>
                    </div>
                  </div>

                  <div className="acts">
                    <button onClick={() => { setSpId(s.id); setView('sp'); }}>Profile</button>
                    <button
                      style={{ background: isInactive ? '#16a34a' : '#64748b' }}
                      onClick={() => toggleStudentActive(s)}
                    >
                      {isInactive ? 'Activate ✓' : 'Deactive'}
                    </button>
                    {s.st === 'temp' ? (
                      <>
                        <button onClick={() => { setStatusMsg(''); setPayId(s.id); setIcMode(false); setView('pay'); }}>
                          {s.payMode ? `QR / Payment (${s.payMode})` : 'Collect Payment'}
                        </button>
                        {role === 'admin' && (
                          <button className="g" onClick={() => { setSubTab('req'); setView('sub'); }}>
                            Verify in Requests
                          </button>
                        )}
                      </>
                    ) : !isInactive ? (
                      <>
                        <button
                          className="g"
                          onClick={() => {
                            const next = students.map((x) =>
                              x.id === s.id
                                ? { ...x, exp: Math.max(x.exp, Date.now()) + 30 * D, paid: [...(x.paid || []), { d: Date.now(), amt: x.fee, mode: 'Cash' }] }
                                : x
                            );
                            putStudents(next);
                          }}
                        >
                          Mark Paid ✓
                        </button>
                        <button onClick={() => { setPayId(s.id); setIcMode(false); setView('pay'); }}>Receipt</button>
                      </>
                    ) : null}
                    <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/${toWa91(s.p)}?text=${waMsg}`}>
                      WhatsApp
                    </a>
                    <button
                      className="o"
                      onClick={() => {
                        if (pendDel === s.id) {
                          putStudents(students.filter((x) => x.id !== s.id));
                          setPendDel(null);
                        } else {
                          setPendDel(s.id);
                          setTimeout(() => setPendDel(null), 3000);
                        }
                      }}
                    >
                      {pendDel === s.id ? 'Sure? Tap again' : 'Delete'}
                    </button>
                    <button onClick={() => setOpenDetails({ ...openDetails, [s.id]: !openDetails[s.id] })}>Details</button>
                    <button onClick={() => { setPayId(s.id); setIcMode(true); setView('pay'); }}>ID Card</button>
                  </div>

                  {openDetails[s.id] && (
                    <div style={{ marginTop: 10, fontSize: 13, color: 'var(--mu)' }}>
                      Status: {isInactive ? 'Inactive / Deactivated' : s.st === 'temp' ? 'Pending Verification' : 'Active'}
                      <br />Address: {s.a || '-'}
                      <br />Parent: {s.par || '-'} {s.parp || ''}
                      <br />DOB: {s.dob || '-'}
                      <br />ID: {s.idt || '-'}
                      <br />Payments: {s.paid?.length ? s.paid.map((p) => `${inr(p.amt)} ${p.mode || ''} ${new Date(p.d).toLocaleDateString('en-IN')}`).join(', ') : s.payMode ? `${s.payMode} received (Pending Admin Verify)` : 'none yet'}
                      <br />Locker: {s.lk || '-'}
                      <br />Valid till: {new Date(s.exp).toLocaleDateString('en-IN')}
                    </div>
                  )}
                </div>
              );
            })}
            {filteredStudents.length === 0 && (
              <div className="card">
                <span>No students found.</span>
              </div>
            )}
          </>
        )}

        {/* 5. ADD NEW STUDENT VIEW */}
        {me && view === 'add' && (
          <div className="card">
            <h2 style={{ fontSize: 22, fontWeight: 800, margin: '0 0 12px', color: 'var(--tx)', borderBottom: '2px solid var(--bd)', paddingBottom: 8 }}>
              Student Admission Details
            </h2>
            {addErr && (
              <div className="spb" style={{ background: '#fee2e2', color: '#991b1b', fontSize: 14 }}>
                {addErr}
              </div>
            )}
            <label>Name *</label>
            <input value={addForm.n} onChange={(e) => setAddForm({ ...addForm, n: e.target.value })} />
            <label>WhatsApp No (10 digits; automatically saved with 91) *</label>
            <input type="tel" inputMode="numeric" placeholder="9876543210" maxLength={12} value={addForm.p} onChange={(e) => setAddForm({ ...addForm, p: e.target.value })} />
            <label>Email ID (for automatic receipt from {SUPPORT_EMAIL})</label>
            <input type="email" placeholder="student@example.com" value={addForm.em} onChange={(e) => setAddForm({ ...addForm, em: e.target.value })} />
            <label>Address</label>
            <input value={addForm.a} onChange={(e) => setAddForm({ ...addForm, a: e.target.value })} />
            <label>Shift</label>
            <select
              value={addForm.s}
              onChange={(e) => {
                const shObj = cfg.sh.find((x) => x.n === e.target.value);
                setAddForm({ ...addForm, s: e.target.value, fee: shObj ? shObj.f : addForm.fee });
              }}
            >
              {cfg.sh.map((x) => (
                <option key={x.n} value={x.n}>
                  {x.n} (₹{x.f})
                </option>
              ))}
            </select>
            <label>Seat (only free seats for this shift)</label>
            <select value={addForm.seat} onChange={(e) => setAddForm({ ...addForm, seat: e.target.value })}>
              {Array.from({ length: cfg.seats || 30 }, (_, i) => i + 1)
                .filter((i) => !busy(addForm.s, i, 0))
                .map((i) => (
                  <option key={i} value={String(i)}>
                    Seat {i}
                  </option>
                ))}
              <option value="">No seat for now</option>
            </select>
            <label>Monthly Fee (₹) *</label>
            <input type="number" value={addForm.fee} onChange={(e) => setAddForm({ ...addForm, fee: e.target.value })} />
            <label>Joining Date</label>
            <input type="date" value={addForm.jd} onChange={(e) => setAddForm({ ...addForm, jd: e.target.value })} />
            <label>Student Photo (camera or gallery)</label>
            <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setAddForm({ ...addForm, ph: await imgFit(e.target.files[0], 240) })} />
            {addForm.ph && <img src={addForm.ph} className="pv" alt="" />}
            <label>Parent/Guardian Name</label>
            <input value={addForm.par} onChange={(e) => setAddForm({ ...addForm, par: e.target.value })} />
            <label>Parent Mobile</label>
            <input type="tel" maxLength={10} value={addForm.parp} onChange={(e) => setAddForm({ ...addForm, parp: e.target.value })} />
            <label>Date of Birth</label>
            <input type="date" value={addForm.dob} onChange={(e) => setAddForm({ ...addForm, dob: e.target.value })} />
            <label>ID Type</label>
            <select value={addForm.idt} onChange={(e) => setAddForm({ ...addForm, idt: e.target.value })}>
              <option>Aadhaar</option>
              <option>Voter ID</option>
              <option>Driving Licence</option>
              <option>College / School ID</option>
            </select>
            <label>ID Photo - Front</label>
            <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setAddForm({ ...addForm, idf: await imgFit(e.target.files[0], 480) })} />
            {addForm.idf && <img src={addForm.idf} className="pv" alt="" />}
            <label>ID Photo - Back</label>
            <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setAddForm({ ...addForm, idb: await imgFit(e.target.files[0], 480) })} />
            {addForm.idb && <img src={addForm.idb} className="pv" alt="" />}
            <button className="full" onClick={handleSaveStudent}>Save Admission</button>
          </div>
        )}

        {/* 6. ACCOUNT & MORE HUB */}
        {me && view === 'acc' && (
          <>
            {lib && (
              <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                {lib.logo ? (
                  <img src={lib.logo} alt="" style={{ width: 48, height: 48, borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--bd)' }} />
                ) : (
                  <div style={{ width: 48, height: 48, borderRadius: '50%', background: 'var(--pr)', color: '#fff', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 22 }}>
                    📚
                  </div>
                )}
                <div>
                  <b style={{ fontSize: 18, margin: 0 }}>{lib.name}</b>
                  <span>{lib.addr || ''}</span>
                </div>
              </div>
            )}

            {role === 'mgr' ? (
              <div className="card" style={{ background: '#fef3c7' }}>
                <b style={{ fontSize: 16, color: '#78350f' }}>Signed in as manager: {me.name}</b>
                <span style={{ color: '#92400e', display: 'block', marginBottom: 8 }}>
                  Dashboard, Subscription, and Admission Verification are only available to the Main Admin.
                </span>
                <button onClick={logout} style={{ background: '#dc2626' }}>Sign out</button>
              </div>
            ) : (
              <>
                <SectionHeading title="ACCOUNT" color="#5b21b6" />
                <MenuItem title="Profile" desc="Library Name, Mobile No, UPI, Payment QR, Logo" color="#7c3aed" onClick={() => setView('setup')} />
                <MenuItem
                  title="WhatsApp"
                  desc={lib?.wa?.num ? `Connected · +91 ${lib.wa.num}` : 'Connect your library WhatsApp number'}
                  color="#25a244"
                  onClick={() => setView('wa')}
                />
                <MenuItem
                  title="Google Backup & Restore"
                  desc={saBackupEmail ? `Connected: ${saBackupEmail}` : 'Connect Gmail backup & download/restore JSON'}
                  color="#2563eb"
                  onClick={() => setView('bk')}
                />
                <MenuItem
                  title="Subscription"
                  badge={
                    <span className={`tag ${daysLeft(cfg.sub?.exp || 0) >= 0 ? 't-ok' : 't-bad'}`}>
                      {daysLeft(cfg.sub?.exp || 0) >= 0 ? 'Active' : 'Expired'}
                    </span>
                  }
                  desc={daysLeft(cfg.sub?.exp || 0) >= 0 ? `Expiring in ${daysLeft(cfg.sub.exp)} days` : 'Renew now'}
                  color="#f59e0b"
                  onClick={() => { setSubTab('subs'); setView('sub'); }}
                />
              </>
            )}

            <SectionHeading title="LIBRARY SETUP" color="#ea580c" />
            <MenuItem title="Shifts" desc="Manage time slots for students" color="#3b82f6" onClick={() => { setSubTab('shift'); setView('sub'); }} />
            <MenuItem title="Lockers" desc="Manage lockers for students" color="#a65a66" onClick={() => { setSubTab('lock'); setView('sub'); }} />
            <MenuItem title="Packages" desc="Manage packages for students" color="#f97316" onClick={() => { setSubTab('pk'); setView('sub'); }} />
            {role === 'admin' && (
              <MenuItem title="Managers" desc="Manage receptionists or managers" color="#9333ea" onClick={() => { setSubTab('mgr'); setView('sub'); }} />
            )}
            <MenuItem title="Library Expenses" desc="Electricity, rent, cleaning and other expenses" color="#ef4444" onClick={() => { setSubTab('exp'); setView('sub'); }} />
            <MenuItem title="LoggedIn Devices" desc="View active sessions & sign out devices" color="#a65a66" onClick={() => { setSubTab('dev'); setView('sub'); }} />

            <SectionHeading title="STUDENT MANAGEMENT" color="#15803d" />
            {role === 'admin' && (
              <MenuItem
                title="Admission Requests (Verification)"
                desc={`${students.filter((s) => s.st === 'temp').length} waiting for Main Admin verification`}
                color="#dc2626"
                onClick={() => { setSubTab('req'); setView('sub'); }}
              />
            )}
            <MenuItem title="Trial Students" desc="Register 1 to 15 day trials" color="#f59e0b" onClick={() => { setSubTab('trial'); setView('sub'); }} />
            <MenuItem title="Enquiry Students" desc={`${(cfg.en || []).length} enquiries · enquiry form`} color="#9333ea" onClick={() => { setSubTab('enq'); setView('sub'); }} />
            <MenuItem title="Seat Map" desc="Tap a seat to manage the student" color="#16a34a" onClick={() => { setSubTab('seat'); setView('sub'); }} />
            <MenuItem title="Students ID Card" desc="ID Card button for every student in the list" color="#2563eb" onClick={() => setView('list')} />
            <MenuItem title="Daily Attendance" desc="Mark student IN/OUT time & daily register" color="#16a34a" onClick={() => { setSubTab('att'); setView('sub'); }} />
            <MenuItem title="Admission & Booking QR" desc="QR poster & self-admission link for new students" color="#0d9488" onClick={() => { setSubTab('qr'); setView('sub'); }} />
            <MenuItem title="E-Books & Newspapers" desc="Upload & share daily newspapers or e-books with students" color="#7c3aed" onClick={() => { setSubTab('eb'); setView('sub'); }} />

            <SectionHeading title="HELP & SUPPORT" color="#0284c7" />
            <MenuItem title="Contact Us / Support" desc={`WhatsApp, Call & Email support (${SUPPORT_EMAIL})`} color="#0284c7" onClick={() => { setSubTab('sup'); setView('sub'); }} />
            <MenuItem title="Auto Email Receipt" desc={`Automatic mail from ${SUPPORT_EMAIL} on admission confirm`} color="#7c3aed" onClick={() => { setSubTab('emailcfg'); setView('sub'); }} />
            {me.mobile === SUPER_ADMIN_MOB && (
              <MenuItem
                title="Super Admin Master Panel"
                desc="Manage all client libraries, trials & Google Backup"
                color="#111827"
                onClick={() => { setView('super'); loadSuperAdminList(); }}
              />
            )}
          </>
        )}

        {/* 7. ALL SUB-VIEWS */}
        {me && view === 'sub' && (
          <>
            <button style={{ background: '#a65a66', marginBottom: 10 }} onClick={() => setView('acc')}>
              ‹ Account
            </button>

            {subTab === 'subs' && role === 'admin' && renderSubscriptionBox(false)}

            {subTab === 'shift' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Shifts (fees are editable)</b>
                  {cfg.sh.map((x, i) => (
                    <div key={x.n} className="row" style={{ alignItems: 'center', borderBottom: '1px dashed var(--bd)', padding: '8px 0' }}>
                      <span style={{ color: 'var(--tx)' }}>
                        {x.n}
                        <br /><small>{students.filter((s) => s.s === x.n && s.st !== 'inactive').length} students</small>
                      </span>
                      <span style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <input
                          style={{ width: 90, margin: 0 }}
                          type="number"
                          value={x.f}
                          onChange={(e) => {
                            const nextSh = [...cfg.sh];
                            nextSh[i].f = +e.target.value || 0;
                            putCfg({ ...cfg, sh: nextSh });
                          }}
                        />
                        {cfg.sh.length > 1 && (
                          <button
                            className="o"
                            onClick={() => {
                              const nextSh = cfg.sh.filter((_, idx) => idx !== i);
                              putCfg({ ...cfg, sh: nextSh });
                            }}
                          >
                            Delete
                          </button>
                        )}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="card">
                  <b style={{ fontSize: 17 }}>New Shift</b>
                  <label>Name (e.g. Night 6 hours)</label>
                  <input id="new_sh_n" />
                  <label>Fee ₹</label>
                  <input id="new_sh_f" type="number" />
                  <button
                    className="full"
                    onClick={() => {
                      const n = document.getElementById('new_sh_n').value.trim();
                      const f = +document.getElementById('new_sh_f').value;
                      if (!n || !f) return;
                      putCfg({ ...cfg, sh: [...cfg.sh, { n, f }] });
                      document.getElementById('new_sh_n').value = '';
                      document.getElementById('new_sh_f').value = '';
                    }}
                  >
                    Add Shift
                  </button>
                </div>
              </>
            )}

            {subTab === 'lock' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Locker Generate</b>
                  <label>Locker number range</label>
                  <div style={{ display: 'flex', gap: 8 }}>
                    <input id="lkf" type="number" placeholder="From (1)" />
                    <input id="lkt" type="number" placeholder="To (20)" />
                  </div>
                  <button
                    className="full"
                    onClick={() => {
                      const a = +document.getElementById('lkf').value;
                      const z = +document.getElementById('lkt').value;
                      if (!a || !z || z < a) return;
                      const nextLk = [...(cfg.lk || [])];
                      for (let n = a; n <= z; n++) {
                        if (!nextLk.some((l) => l.no === String(n))) nextLk.push({ no: String(n), sid: 0 });
                      }
                      nextLk.sort((x, y) => Number(x.no) - Number(y.no));
                      putCfg({ ...cfg, lk: nextLk });
                    }}
                  >
                    Generate Lockers
                  </button>
                </div>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Locker Assign</b>
                  <label>Free locker</label>
                  <select id="lka">
                    {(cfg.lk || []).filter((l) => !l.sid).map((l) => (
                      <option key={l.no}>{l.no}</option>
                    ))}
                  </select>
                  <label>Student</label>
                  <select id="lks">
                    {students.filter((s) => !s.lk && s.st !== 'inactive').map((s) => (
                      <option key={s.id} value={s.id}>{s.n} ({s.sid || '-'})</option>
                    ))}
                  </select>
                  <button
                    className="full"
                    onClick={() => {
                      const no = document.getElementById('lka').value;
                      const id = +document.getElementById('lks').value;
                      if (!no || !id) return;
                      putCfg({ ...cfg, lk: cfg.lk.map((l) => (l.no === no ? { ...l, sid: id } : l)) });
                      putStudents(students.map((s) => (s.id === id ? { ...s, lk: no } : s)));
                    }}
                  >
                    Assign
                  </button>
                </div>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Lockers: {(cfg.lk || []).length}</b>
                  {(cfg.lk || []).map((l) => {
                    const st = l.sid ? students.find((x) => x.id === l.sid) : null;
                    return (
                      <div key={l.no} className="row" style={{ alignItems: 'center', borderBottom: '1px dashed var(--bd)', padding: '6px 0' }}>
                        <b style={{ fontSize: 16, margin: 0 }}>#{l.no}</b>
                        <span style={{ color: 'var(--tx)' }}>{st ? `${st.n} (${st.sid || '-'})` : 'Free'}</span>
                        {st ? (
                          <button
                            className="o"
                            onClick={() => {
                              putCfg({ ...cfg, lk: cfg.lk.map((x) => (x.no === l.no ? { ...x, sid: 0 } : x)) });
                              putStudents(students.map((s) => (s.lk === l.no ? { ...s, lk: '' } : s)));
                            }}
                          >
                            Free
                          </button>
                        ) : (
                          <button className="o" onClick={() => putCfg({ ...cfg, lk: cfg.lk.filter((x) => x.no !== l.no) })}>
                            Remove
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              </>
            )}

            {subTab === 'pk' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Packages: {(cfg.pk || []).length}</b>
                  {(cfg.pk || []).map((p, i) => (
                    <div key={i} className="row" style={{ alignItems: 'center', borderBottom: '1px dashed var(--bd)', padding: '8px 0' }}>
                      <span style={{ color: 'var(--tx)' }}>{p.n}<br /><small>{p.m} month(s)</small></span>
                      <span>
                        {inr(p.f)}{' '}
                        <button className="o" onClick={() => putCfg({ ...cfg, pk: cfg.pk.filter((_, idx) => idx !== i) })}>X</button>
                      </span>
                    </div>
                  ))}
                  {!(cfg.pk || []).length && <span>No packages yet</span>}
                </div>
                <div className="card">
                  <b style={{ fontSize: 17 }}>New Package</b>
                  <label>Name (e.g. 3 Month Offer)</label>
                  <input id="pkn" />
                  <label>Number of months</label>
                  <input id="pkm" type="number" />
                  <label>Total fee ₹</label>
                  <input id="pkf" type="number" />
                  <button
                    className="full"
                    onClick={() => {
                      const n = document.getElementById('pkn').value.trim();
                      const m = +document.getElementById('pkm').value;
                      const f = +document.getElementById('pkf').value;
                      if (!n || !m || !f) return;
                      putCfg({ ...cfg, pk: [...(cfg.pk || []), { n, m, f }] });
                    }}
                  >
                    Add Package
                  </button>
                </div>
              </>
            )}

            {subTab === 'mgr' && role === 'admin' && (
              <>
                <div className="card" style={{ background: '#e0f2fe' }}>
                  <b style={{ fontSize: 16, color: '#0c4a6e' }}>Manager/Staff Access</b>
                  <span style={{ color: '#075985' }}>
                    • Cannot access Dashboard, Subscription, or Admission Verification
                    <br />• Up to 3 managers
                    <br />• Managers can take student admission &amp; mark Cash/UPI payment received; Main Admin verifies in Admission Requests
                  </span>
                </div>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Managers: {(cfg.mg || []).length}/3</b>
                  {(cfg.mg || []).map((m, i) => (
                    <div key={i} className="row" style={{ alignItems: 'center', borderBottom: '1px dashed var(--bd)', padding: '8px 0' }}>
                      <span style={{ color: 'var(--tx)' }}>{m.n}<br /><small>{m.p} · PIN {m.pin}</small></span>
                      <button
                        className="o"
                        onClick={() => {
                          saveAcc({ ...acc, users: acc.users.filter((u) => !(u.libId === me.libId && u.mobile === m.p)) });
                          putCfg({ ...cfg, mg: cfg.mg.filter((_, idx) => idx !== i) });
                        }}
                      >
                        X
                      </button>
                    </div>
                  ))}
                </div>
                {(cfg.mg || []).length < 3 && (
                  <div className="card">
                    <b style={{ fontSize: 17 }}>Add Manager</b>
                    <label>Name</label>
                    <input id="mn" />
                    <label>Mobile</label>
                    <input id="mp" type="tel" maxLength={10} />
                    <label>4 digit PIN</label>
                    <input id="mk" type="tel" maxLength={4} />
                    <button
                      className="full"
                      onClick={() => {
                        const n = document.getElementById('mn').value.trim();
                        const p = clean10(document.getElementById('mp').value);
                        const k = document.getElementById('mk').value.trim();
                        if (!n || p.length !== 10 || k.length !== 4) return;
                        saveAcc({ ...acc, users: [...acc.users, { id: 'U' + Date.now(), libId: me.libId, role: 'manager', name: n, mobile: p, pw: k }] });
                        putCfg({ ...cfg, mg: [...(cfg.mg || []), { n, p, pin: k }] });
                      }}
                    >
                      Add Manager
                    </button>
                  </div>
                )}
              </>
            )}

            {subTab === 'exp' && (() => {
              const tt = (cfg.ex || []).reduce((sum, e) => {
                const d = new Date(e.d);
                return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear() ? sum + e.a : sum;
              }, 0);
              return (
                <>
                  <div className="grid">
                    <div className="card">
                      <span>This month's expenses</span>
                      <b style={{ color: 'var(--bad)' }}>{inr(tt)}</b>
                    </div>
                    <div className="card">
                      <span>Net (collection - expenses)</span>
                      <b style={{ color: colSum - tt < 0 ? 'var(--bad)' : 'var(--ok)' }}>{inr(colSum - tt)}</b>
                    </div>
                  </div>
                  <div className="card">
                    <label>Expense title (Electricity, Rent, Cleaning..)</label>
                    <input id="et" />
                    <label>Amount ₹</label>
                    <input id="ea" type="number" />
                    <label>Date</label>
                    <input id="ed" type="date" defaultValue={now.toISOString().slice(0, 10)} />
                    <button
                      className="full"
                      onClick={() => {
                        const t = document.getElementById('et').value.trim();
                        const a = +document.getElementById('ea').value;
                        const d = document.getElementById('ed').value;
                        if (!t || !a) return;
                        putCfg({ ...cfg, ex: [...(cfg.ex || []), { id: Date.now(), t, a, d: d ? new Date(d).getTime() : Date.now() }] });
                      }}
                    >
                      Add Expense
                    </button>
                  </div>
                  {(cfg.ex || []).slice().sort((a, b) => b.d - a.d).map((e) => (
                    <div key={e.id} className="card row" style={{ alignItems: 'center' }}>
                      <span style={{ color: 'var(--tx)' }}>{e.t}<br /><small>{new Date(e.d).toLocaleDateString('en-IN')}</small></span>
                      <span>
                        {inr(e.a)}{' '}
                        <button className="o" onClick={() => putCfg({ ...cfg, ex: cfg.ex.filter((x) => x.id !== e.id) })}>X</button>
                      </span>
                    </div>
                  ))}
                </>
              );
            })()}

            {subTab === 'dev' && (
              <>
                <div className="card" style={{ background: '#f8fafc' }}>
                  <b style={{ fontSize: 18 }}>📱 LoggedIn Devices ({(cfg.devs || []).length})</b>
                  <span>Monitor all Owner and Manager sessions signed into this library account.</span>
                </div>
                {(cfg.devs || []).map((d) => (
                  <div key={d.sid} className="card">
                    <div className="row">
                      <div>
                        <b style={{ fontSize: 16, margin: 0 }}>{d.label}</b>
                        <span>
                          User: <b>{d.name}</b> ({d.mobile})
                          <br />Last active: {new Date(d.lastAt).toLocaleString('en-IN')}
                        </span>
                      </div>
                      <span className={`tag ${d.role === 'owner' ? 't-ok' : 't-warn'}`}>{d.role}</span>
                    </div>
                    <div className="acts">
                      <button
                        className="o"
                        onClick={() => {
                          if (d.uid === getDevUid() && d.userId === me.id) logout();
                          else putCfg({ ...cfg, devs: cfg.devs.filter((x) => x.sid !== d.sid) });
                        }}
                      >
                        Sign Out Device
                      </button>
                    </div>
                  </div>
                ))}
              </>
            )}

            {subTab === 'req' && role === 'admin' && (() => {
              const rq = students.filter((s) => s.st === 'temp');
              return (
                <>
                  <div className="card" style={{ background: '#fef3c7', border: '1.5px solid #fde68a' }}>
                    <b style={{ fontSize: 17, color: '#78350f' }}>Admission Requests (Verification): {rq.length}</b>
                    <span style={{ color: '#92400e' }}>
                      Check complete admission &amp; payment details below, then verify to activate the student.
                    </span>
                  </div>
                  {rq.map((s) => (
                    <div key={s.id} className="card" style={{ border: '1px solid #fde68a' }}>
                      <div className="row" style={{ alignItems: 'center' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                          {s.ph && (
                            <img src={s.ph} alt="" style={{ width: 46, height: 46, borderRadius: '50%', objectFit: 'cover' }} />
                          )}
                          <div>
                            <b style={{ fontSize: 18, margin: 0 }}>{s.n}</b>
                            <span>ID: {s.sid || '-'} · Added by: {s.by || 'Owner'}</span>
                          </div>
                        </div>
                        <div style={{ textAlign: 'right' }}>
                          <b style={{ fontSize: 18, color: '#0f172a' }}>{inr(s.fee)}</b>
                          <span
                            className={`tag ${s.payMode ? 't-ok' : 't-bad'}`}
                            style={{ display: 'inline-block', marginTop: 4 }}
                          >
                            {s.payMode
                              ? `Paid: ${s.payMode} (${s.payCollectedBy || 'Staff'})`
                              : 'Payment Not Marked'}
                          </span>
                        </div>
                      </div>

                      <div style={{ marginTop: 10, padding: 10, background: '#f8fafc', borderRadius: 12, fontSize: 13, color: '#334155', lineHeight: 1.65 }}>
                        <div><b>Shift:</b> {s.s} · <b>Seat:</b> {s.seat || 'Not assigned'}</div>
                        <div><b>Joining Date:</b> {fd(s.join || s.at || Date.now())} · <b>Valid Till (after verify):</b> {fd(Date.now() + 30 * D)}</div>
                        <div><b>WhatsApp:</b> {s.p} {s.em ? `· Email: ${s.em}` : ''}</div>
                        <div><b>Parent/Guardian:</b> {s.par || '—'} {s.parp ? `(${s.parp})` : ''}</div>
                        <div><b>DOB:</b> {s.dob || '—'} · <b>ID:</b> {s.idt || 'Aadhaar'} {s.idn ? `(${s.idn})` : ''}</div>
                        <div><b>Address:</b> {s.a || '—'}</div>
                        {s.payCollectedAt && (
                          <div><b>Payment Marked At:</b> {new Date(s.payCollectedAt).toLocaleString('en-IN')}</div>
                        )}
                      </div>

                      {(s.idf || s.idb) && (
                        <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                          {s.idf && <img src={s.idf} alt="ID Front" style={{ width: '48%', borderRadius: 10, border: '1px solid var(--bd)' }} />}
                          {s.idb && <img src={s.idb} alt="ID Back" style={{ width: '48%', borderRadius: 10, border: '1px solid var(--bd)' }} />}
                        </div>
                      )}

                      <div className="acts" style={{ marginTop: 12 }}>
                        <button
                          className="g"
                          onClick={() => {
                            const updated = {
                              ...s,
                              st: 'ok',
                              exp: Date.now() + 30 * D,
                              paid: [...(s.paid || []), { d: Date.now(), amt: s.fee, mode: s.payMode || s.rcv?.mode || 'Cash' }],
                            };
                            putStudents(students.map((x) => (x.id === s.id ? updated : x)));
                            sendConfirmReceiptEmail(updated, true);
                            setPayId(s.id);
                            setIcMode(false);
                            setView('pay');
                          }}
                        >
                          Verify &amp; Confirm ✓
                        </button>
                        <button
                          className="o"
                          style={{ color: '#dc2626', borderColor: '#fca5a5' }}
                          onClick={() => {
                            if (window.confirm(`Decline and remove admission request for ${s.n}?`)) {
                              putStudents(students.filter((x) => x.id !== s.id));
                            }
                          }}
                        >
                          Decline
                        </button>
                      </div>
                    </div>
                  ))}
                  {!rq.length && (
                    <div className="card">
                      <span>No admissions are waiting for verification.</span>
                    </div>
                  )}
                </>
              );
            })()}

            {subTab === 'trial' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Trial Student Registration</b>
                  <label>Name *</label>
                  <input id="tn" />
                  <label>Mobile *</label>
                  <input id="tp" type="tel" maxLength={10} />
                  <label>Shift</label>
                  <select id="tsh">
                    {cfg.sh.map((x) => <option key={x.n}>{x.n}</option>)}
                  </select>
                  <label>Trial duration (days)</label>
                  <select id="td">
                    {Array.from({ length: 15 }, (_, i) => (
                      <option key={i + 1} value={i + 1}>{i + 1} day(s)</option>
                    ))}
                  </select>
                  <button
                    className="full"
                    onClick={() => {
                      const n = document.getElementById('tn').value.trim();
                      const p = clean10(document.getElementById('tp').value);
                      const dd = +document.getElementById('td').value;
                      if (!n || p.length !== 10) return;
                      putCfg({ ...cfg, tr: [...(cfg.tr || []), { id: Date.now(), n, p, s: document.getElementById('tsh').value, days: dd, end: Date.now() + dd * D }] });
                    }}
                  >
                    Register Trial
                  </button>
                </div>
                {(cfg.tr || []).map((t) => {
                  const l = daysLeft(t.end);
                  return (
                    <div key={t.id} className="card">
                      <div className="row">
                        <div>
                          <b style={{ fontSize: 17 }}>{t.n}</b>
                          <span>{t.s}<br />{t.p} · {t.days}-day trial</span>
                        </div>
                        <span className={`tag ${l >= 0 ? 't-warn' : 't-bad'}`}>{l >= 0 ? `On Trial · ${l}d left` : 'Trial Ended'}</span>
                      </div>
                      <div className="acts">
                        <button className="o" onClick={() => putCfg({ ...cfg, tr: cfg.tr.filter((x) => x.id !== t.id) })}>Delete</button>
                      </div>
                    </div>
                  );
                })}
              </>
            )}

            {subTab === 'enq' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Enquiry Form</b>
                  <label>Name *</label>
                  <input id="en1" />
                  <label>Mobile *</label>
                  <input id="en2" type="tel" maxLength={10} />
                  <label>Preferred shift</label>
                  <select id="en4">{cfg.sh.map((x) => <option key={x.n}>{x.n}</option>)}</select>
                  <label>Note</label>
                  <input id="en6" />
                  <button
                    className="full"
                    onClick={() => {
                      const n = document.getElementById('en1').value.trim();
                      const p = clean10(document.getElementById('en2').value);
                      if (!n || p.length !== 10) return;
                      putCfg({ ...cfg, en: [...(cfg.en || []), { id: Date.now(), n, p, s: document.getElementById('en4').value, note: document.getElementById('en6').value, date: Date.now() }] });
                    }}
                  >
                    Save Enquiry
                  </button>
                </div>
                {(cfg.en || []).map((t) => (
                  <div key={t.id} className="card">
                    <div className="row">
                      <div>
                        <b style={{ fontSize: 17 }}>{t.n}</b>
                        <span>{t.s} · {t.p}{t.note ? ` · ${t.note}` : ''}</span>
                      </div>
                      <span className="tag" style={{ background: '#f3e8ff', color: '#6b21a8' }}>Enquiry</span>
                    </div>
                    <div className="acts">
                      <button className="o" onClick={() => putCfg({ ...cfg, en: cfg.en.filter((x) => x.id !== t.id) })}>Delete</button>
                    </div>
                  </div>
                ))}
              </>
            )}

            {subTab === 'seat' && (() => {
              const sh = cfg.sh[seatShiftIdx]?.n || '';
              const selOcc = selSeatNum ? occ(sh, selSeatNum) : null;
              return (
                <div className="card">
                  <b style={{ fontSize: 17 }}>Seat Map</b>
                  <label>Shift</label>
                  <select value={seatShiftIdx} onChange={(e) => setSeatShiftIdx(+e.target.value)}>
                    {cfg.sh.map((x, i) => <option key={x.n} value={i}>{x.n}</option>)}
                  </select>
                  <label>Total seats</label>
                  <input
                    type="number"
                    value={cfg.seats || 30}
                    onChange={(e) => putCfg({ ...cfg, seats: Math.max(1, Math.min(300, +e.target.value || 1)) })}
                  />
                  <span>🟢 Empty · 🔴 Occupied · 🟠 Temporary</span>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(6,1fr)', gap: 6, marginTop: 10 }}>
                    {Array.from({ length: cfg.seats || 30 }, (_, idx) => {
                      const num = idx + 1;
                      const o = occ(sh, num);
                      const bg = o ? (o.st === 'temp' ? '#f59e0b' : '#dc2626') : '#16a34a';
                      return (
                        <button key={num} style={{ padding: '10px 0', background: bg }} onClick={() => setSelSeatNum(num)}>
                          {num}
                        </button>
                      );
                    })}
                  </div>
                  {selSeatNum && (
                    <div style={{ marginTop: 12, padding: 12, border: '1px solid var(--bd)', borderRadius: 14 }}>
                      {selOcc ? (
                        <>
                          <b>Seat {selSeatNum}: {selOcc.n}</b>
                          <span>{selOcc.s} · {selOcc.p}</span>
                          {!selOcc.k && (
                            <div className="acts">
                              <button onClick={() => { setSpId(selOcc.id); setView('sp'); }}>Open Profile</button>
                              <button className="o" onClick={() => putStudents(students.map((s) => (s.id === selOcc.id ? { ...s, seat: '' } : s)))}>
                                Clear Seat
                              </button>
                            </div>
                          )}
                        </>
                      ) : (
                        <b>Seat {selSeatNum} is empty</b>
                      )}
                    </div>
                  )}
                </div>
              );
            })()}

            {subTab === 'att' && (() => {
              const rec = cfg.att?.[attDate] || {};
              const actS = students.filter((s) => s.st !== 'temp' && s.st !== 'inactive');
              return (
                <>
                  <div className="card">
                    <b style={{ fontSize: 18 }}>Daily Attendance Register</b>
                    <label>Select Date</label>
                    <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
                  </div>
                  {actS.map((s) => {
                    const r = rec[s.id];
                    const nowStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
                    return (
                      <div key={s.id} className="card">
                        <div className="row">
                          <div>
                            <b style={{ fontSize: 16, margin: 0 }}>{s.n}</b>
                            <span>Seat {s.seat || '-'} · {s.s}</span>
                          </div>
                          {r?.in ? (
                            <span className={`tag ${r.out ? 't-ok' : 't-warn'}`}>
                              {r.out ? `IN ${r.in} · OUT ${r.out}` : `Inside · IN ${r.in}`}
                            </span>
                          ) : (
                            <span className="tag" style={{ background: '#f1f5f9', color: '#475569' }}>Absent</span>
                          )}
                        </div>
                        <div className="acts">
                          <button
                            className="g"
                            onClick={() => putCfg({ ...cfg, att: { ...cfg.att, [attDate]: { ...rec, [s.id]: { in: nowStr } } } })}
                          >
                            Mark IN ✓
                          </button>
                          <button
                            onClick={() => putCfg({ ...cfg, att: { ...cfg.att, [attDate]: { ...rec, [s.id]: { in: r?.in || nowStr, out: nowStr } } } })}
                          >
                            Mark OUT
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </>
              );
            })()}

            {subTab === 'qr' && (() => {
              const link = window.location.origin;
              const qimg = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(link)}`;
              return (
                <div className="card" style={{ textAlign: 'center' }}>
                  <b style={{ fontSize: 18 }}>Admission &amp; Booking QR</b>
                  <span>Students can scan this QR code at your library desk to open your admission link.</span>
                  <div style={{ margin: '14px auto', padding: 14, background: '#fff', borderRadius: 16, border: '1px solid var(--bd)', maxWidth: 260 }}>
                    <img src={qimg} alt="QR" style={{ width: '100%', display: 'block', borderRadius: 8 }} />
                    <b style={{ fontSize: 15, color: '#0f172a', marginTop: 8 }}>{lib?.name || 'Library'}</b>
                  </div>
                  <input readOnly value={link} style={{ fontSize: 12 }} />
                </div>
              );
            })()}

            {subTab === 'eb' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 18 }}>📚 Upload E-Book / Daily Newspaper</b>
                  <label>Category</label>
                  <select id="eb_cat">
                    <option value="Newspaper">📰 Daily Newspaper</option>
                    <option value="E-Book">📚 E-Book / Study Material</option>
                    <option value="Current Affairs">📝 Current Affairs / Notes</option>
                  </select>
                  <label>Title *</label>
                  <input id="eb_tit" placeholder="e.g. Dainik Bhaskar / MPPSC Notes" />
                  <label>Paste Google Drive / Download Link *</label>
                  <input id="eb_lnk" placeholder="https://drive.google.com/..." />
                  <button
                    className="full"
                    onClick={() => {
                      const title = document.getElementById('eb_tit').value.trim();
                      const link = document.getElementById('eb_lnk').value.trim();
                      const cat = document.getElementById('eb_cat').value;
                      if (!title || !link) return;
                      putCfg({ ...cfg, eb: [...(cfg.eb || []), { id: Date.now(), cat, title, link, date: Date.now() }] });
                      document.getElementById('eb_tit').value = '';
                      document.getElementById('eb_lnk').value = '';
                    }}
                  >
                    Upload &amp; Save
                  </button>
                </div>
                {(cfg.eb || []).slice().reverse().map((item) => (
                  <div key={item.id} className="card">
                    <div className="row">
                      <div>
                        <b style={{ fontSize: 17, margin: 0 }}>{item.title}</b>
                        <span>{item.cat} · {new Date(item.date).toLocaleDateString('en-IN')}</span>
                      </div>
                      <button className="o" onClick={() => putCfg({ ...cfg, eb: cfg.eb.filter((x) => x.id !== item.id) })}>Delete</button>
                    </div>
                    <div className="acts">
                      <a className="btn g" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`*${lib?.name || 'Library'} — ${item.cat}*\n${item.title}\nRead here: ${item.link}`)}`}>
                        📢 Share on WhatsApp
                      </a>
                      <a className="btn" target="_blank" rel="noopener" href={item.link}>👁 Open</a>
                    </div>
                  </div>
                ))}
              </>
            )}

            {subTab === 'sup' && (
              <div className="card">
                <b style={{ fontSize: 19 }}>🎧 Contact Us &amp; Support</b>
                <span>Need help with setup, billing, or any feature? Reach out anytime.</span>
                <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
                  <div style={{ background: 'var(--bg)', padding: 12, borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: 12 }}>Mobile &amp; WhatsApp Support</span>
                      <b style={{ fontSize: 17, margin: '2px 0' }}>+91 {SUPPORT_MOB}</b>
                    </div>
                    <div style={{ display: 'flex', gap: 6 }}>
                      <a className="btn" href={`tel:+91${SUPPORT_MOB}`}>📞 Call</a>
                      <a className="btn g" target="_blank" rel="noopener" href={`https://wa.me/91${SUPPORT_MOB}?text=${encodeURIComponent('Hello, I need support for Library Manager.')}`}>
                        💬 WhatsApp
                      </a>
                    </div>
                  </div>
                  <div style={{ background: 'var(--bg)', padding: 12, borderRadius: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <span style={{ fontSize: 12 }}>Email Support</span>
                      <b style={{ fontSize: 16, margin: '2px 0' }}>{SUPPORT_EMAIL}</b>
                    </div>
                    <a className="btn" href={`mailto:${SUPPORT_EMAIL}`}>✉️ Mail</a>
                  </div>
                </div>
              </div>
            )}

            {subTab === 'emailcfg' && (
              <div className="card">
                <b style={{ fontSize: 18 }}>✉️ Automatic Email Setup (Resend + Supabase)</b>
                <span>Admission confirm, fee renewal receipt aur -2 se +2 din renewal reminders ke liye automatic Resend email settings:</span>
                <br /><br />
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--tx)', fontWeight: 600, marginBottom: 10 }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto', margin: 0 }}
                    checked={cfg.emailAuto?.autoOnConfirm !== false}
                    onChange={(e) => putCfg({ ...cfg, emailAuto: { ...cfg.emailAuto, autoOnConfirm: e.target.checked } })}
                  />
                  Auto-send receipt email on admission confirm &amp; fee renewal
                </label>
                <label style={{ display: 'flex', alignItems: 'center', gap: 8, color: 'var(--tx)', fontWeight: 600 }}>
                  <input
                    type="checkbox"
                    style={{ width: 'auto', margin: 0 }}
                    checked={cfg.emailAuto?.autoRenewalRem !== false}
                    onChange={(e) => putCfg({ ...cfg, emailAuto: { ...cfg.emailAuto, autoRenewalRem: e.target.checked } })}
                  />
                  Auto-send renewal reminder email (-2 days before to +2 days after expiry)
                </label>
              </div>
            )}
          </>
        )}

        {/* 8. FULL STUDENT PROFILE VIEW */}
        {me && view === 'sp' && activeSpStudent && (() => {
          const s = activeSpStudent;
          const d = daysLeft(s.exp);
          const isInactive = s.st === 'inactive';
          const temp = s.st === 'temp';
          const late = !temp && !isInactive && d < 0;
          const col = isInactive ? '#64748b' : temp ? '#d97706' : late ? '#dc2626' : '#16a34a';
          const lab = isInactive ? 'Inactive' : temp ? 'Pending' : late ? 'Expired' : 'Active';
          const penSum = (s.pens || []).reduce((a, p) => a + p.amt, 0);
          const dueSum = temp || isInactive ? 0 : d < 0 ? Math.ceil(-d / 30) * s.fee : 0;

          const missingFields = [];
          if (!s.ph) missingFields.push('Student Photo');
          if (!s.par) missingFields.push('Parent / Guardian Name');
          if (!s.dob) missingFields.push('Date of Birth');
          if (!s.a) missingFields.push('Address');
          if (!s.em) missingFields.push('Email ID');
          if (!s.idf) missingFields.push('ID Photo (Front)');
          if (!s.idb) missingFields.push('ID Photo (Back)');

          const calcAge = (dobStr) => {
            if (!dobStr) return null;
            const diff = Date.now() - new Date(dobStr).getTime();
            const yrs = Math.floor(diff / (365.25 * D));
            return yrs > 0 ? yrs : null;
          };
          const ageYrs = calcAge(s.dob);

          const toDateInput = (ts) => {
            if (!ts) return '';
            const dt = new Date(ts);
            if (isNaN(dt.getTime())) return '';
            return dt.toISOString().slice(0, 10);
          };

          const openEditDetails = () => {
            setSpEditForm({
              n: s.n || '',
              p: clean10(s.p || ''),
              em: s.em || '',
              a: s.a || '',
              s: s.s || cfg.sh[0]?.n || 'Full-day 12 hours',
              seat: s.seat || '',
              lk: s.lk || '',
              fee: s.fee || 1200,
              join: toDateInput(s.join || s.exp - 30 * D),
              exp: toDateInput(s.exp),
              par: s.par || '',
              parp: clean10(s.parp || ''),
              dob: s.dob || '',
              idt: s.idt || 'Aadhaar',
              idn: s.idn || '',
              ph: s.ph || '',
              idf: s.idf || '',
              idb: s.idb || '',
            });
            setSpEditMode(true);
          };

          const saveEditDetails = () => {
            const p10 = clean10(spEditForm.p);
            if (!spEditForm.n.trim() || p10.length !== 10) {
              alert('Please enter valid Name and 10-digit WhatsApp number.');
              return;
            }
            if (spEditForm.seat && busy(spEditForm.s, spEditForm.seat, s.id)) {
              alert('Selected seat is already occupied in this shift.');
              return;
            }

            const newJoinTs = spEditForm.join ? new Date(spEditForm.join).getTime() : (s.join || Date.now());
            const newExpTs = spEditForm.exp ? new Date(spEditForm.exp).getTime() : s.exp;

            if ((s.lk || '') !== (spEditForm.lk || '')) {
              const nextLk = (cfg.lk || []).map((l) => {
                if (l.no === s.lk) return { ...l, sid: 0 };
                if (l.no === spEditForm.lk) return { ...l, sid: s.id };
                return l;
              });
              putCfg({ ...cfg, lk: nextLk });
            }

            const next = students.map((x) =>
              x.id === s.id
                ? {
                    ...x,
                    n: spEditForm.n.trim(),
                    p: '91' + p10,
                    em: spEditForm.em.trim(),
                    a: spEditForm.a.trim(),
                    s: spEditForm.s,
                    seat: spEditForm.seat,
                    lk: spEditForm.lk,
                    fee: Number(spEditForm.fee) || x.fee,
                    join: newJoinTs,
                    exp: newExpTs,
                    par: spEditForm.par.trim(),
                    parp: spEditForm.parp ? toWa91(spEditForm.parp) : '',
                    dob: spEditForm.dob,
                    idt: spEditForm.idt,
                    idn: spEditForm.idn.trim(),
                    ph: spEditForm.ph,
                    idf: spEditForm.idf,
                    idb: spEditForm.idb,
                  }
                : x
            );
            putStudents(next);
            setSpEditMode(false);
            setStatusMsg('Student ki saari details update ho gayi hain ✓');
          };

          const sendStudentForm = () => {
            syncToCloud(me, students, lib, cfg);

            const miniObj = {
              lid: me.libId,
              id: s.id,
              sid: s.sid || '',
              lib: lib?.name || 'Library',
              n: s.n,
              par: s.par || '',
              parp: clean10(s.parp || ''),
              dob: s.dob || '',
              a: s.a || '',
              idt: s.idt || 'Aadhaar',
              idn: s.idn || '',
            };
            const encoded = btoa(unescape(encodeURIComponent(JSON.stringify(miniObj))));
            const formLink = `${window.location.origin}/?sform=${encodeURIComponent(encoded)}`;

            const waText = `Hello ${s.n}, *${lib?.name || 'Library'}* mein aapki admission details complete karne ke liye neeche diye gaye link par click karke apna form submit karein:\n\n${formLink}`;
            window.open(`https://wa.me/${toWa91(s.p)}?text=${encodeURIComponent(waText)}`, '_blank');
          };

          return (
            <>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10, margin: '4px 0 12px' }}>
                <button onClick={() => { setSpEditMode(false); setView('list'); }} style={{ background: '#a65a66' }}>‹ Back</button>
                <div style={{ fontSize: 20, fontWeight: 700 }}>Student Details</div>
              </div>

              {statusMsg && (
                <div className="spb" style={{ background: '#dcfce7', color: '#166534', fontSize: 14, marginBottom: 10 }}>
                  {statusMsg}
                </div>
              )}

              <div className="sc">
                <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                  {s.ph ? (
                    <img src={s.ph} alt="" style={{ width: 58, height: 58, borderRadius: '50%', objectFit: 'cover' }} />
                  ) : (
                    <div style={{ width: 58, height: 58, borderRadius: '50%', background: isInactive ? '#64748b' : '#0284c7', color: '#fff', fontWeight: 700, fontSize: 20, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {s.n.split(' ').map((w) => w[0]).join('').slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div style={{ flex: 1 }}>
                    <div style={{ fontSize: 20, fontWeight: 700 }}>{s.n}</div>
                    <small style={{ color: 'var(--mu)' }}>ID: {s.sid || '-'} {s.lk ? `· Locker #${s.lk}` : ''}</small>
                  </div>

                  <select
                    value={isInactive ? 'inactive' : temp ? 'temp' : 'ok'}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === 'inactive' && !isInactive) {
                        toggleStudentActive(s);
                      } else if (val === 'ok' && isInactive) {
                        toggleStudentActive(s);
                      } else if (val === 'ok' && temp && role !== 'admin') {
                        alert('Sirf Main Admin hi Pending student ko Active/Verify kar sakte hain.');
                      } else {
                        putStudents(students.map((x) => (x.id === s.id ? { ...x, st: val } : x)));
                      }
                    }}
                    style={{
                      width: 'auto',
                      margin: 0,
                      border: `1.5px solid ${col}`,
                      color: col,
                      background: late ? '#fef2f2' : isInactive ? '#f1f5f9' : '#f0fdf4',
                      borderRadius: 99,
                      padding: '6px 12px',
                      fontWeight: 700,
                      fontSize: 13,
                      cursor: 'pointer',
                    }}
                  >
                    <option value="ok">{late ? `! Expired (${lab})` : '● Active'}</option>
                    <option value="inactive">⏸ Inactive</option>
                    {temp && <option value="temp">⏳ Pending</option>}
                  </select>
                </div>

                <div className="ir" style={{ justifyContent: 'space-between', marginTop: 12 }}>
                  <div>
                    ⏱ <b style={{ fontWeight: 600 }}>{s.s}</b>
                    <div style={{ marginLeft: 26, color: 'var(--mu)', fontSize: 14 }}>{rup(s.fee)}/-</div>
                  </div>
                  <div style={{ border: '1.5px solid var(--bd)', borderRadius: 99, padding: '6px 14px', fontWeight: 600, background: '#f8fafc' }}>
                    💺 {s.seat || (isInactive && s.prevSeat ? `Was ${s.prevSeat}` : '-')}
                  </div>
                </div>

                <div className="ir" style={{ justifyContent: 'space-between' }}>
                  <span>✅ Joined: {fd(s.join || s.exp - 30 * D)}</span>
                  <span>🔄 Exp: {fd(s.exp)} <small style={{ color: 'var(--mu)' }}>({late ? `${-d}d ago` : `in ${d}d`})</small></span>
                </div>
                <div className="ir" style={{ justifyContent: 'space-between' }}>
                  <span>👨‍👧 {s.par || '—'} {s.parp ? `(${s.parp})` : ''}</span>
                  <span>🪪 {s.idt || 'ID'}: {s.idn || '—'}</span>
                </div>
                <div className="ir" style={{ justifyContent: 'space-between' }}>
                  <span>🙂 Age: {ageYrs ? `${ageYrs} years` : '—'}</span>
                  <span>📅 DOB: {s.dob ? new Date(s.dob).toLocaleDateString('en-IN') : '—'}</span>
                </div>
                <div className="ir"><span>📍 {s.a || '—'}</span></div>
                <div className="ir"><span>📞 {s.p} {s.em && `· ✉️ ${s.em}`}</span></div>

                {(s.idf || s.idb) && (
                  <div style={{ display: 'flex', gap: 8, marginTop: 10 }}>
                    {s.idf && <img src={s.idf} alt="ID Front" style={{ width: '48%', borderRadius: 10, border: '1px solid var(--bd)' }} />}
                    {s.idb && <img src={s.idb} alt="ID Back" style={{ width: '48%', borderRadius: 10, border: '1px solid var(--bd)' }} />}
                  </div>
                )}

                {missingFields.length > 0 && (
                  <div
                    onClick={() => setSpMissingOpen(!spMissingOpen)}
                    style={{
                      marginTop: 12,
                      padding: '12px 14px',
                      borderRadius: 14,
                      background: '#fff7ed',
                      border: '1px solid #fed7aa',
                      color: '#9a3412',
                      cursor: 'pointer',
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontWeight: 700, fontSize: 14 }}>
                      <span>⚠️ Student Info Missing ({missingFields.length})</span>
                      <span>{spMissingOpen ? '▲' : '▼'}</span>
                    </div>
                    {spMissingOpen && (
                      <div style={{ marginTop: 8, fontSize: 13, color: '#7c2d12', lineHeight: 1.6 }}>
                        Missing: {missingFields.join(', ')}
                      </div>
                    )}
                  </div>
                )}

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, marginTop: 14 }}>
                  <button
                    onClick={() => (spEditMode ? setSpEditMode(false) : openEditDetails())}
                    style={{
                      background: spEditMode ? '#e0f2fe' : '#fff',
                      color: '#0284c7',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: 99,
                      padding: '10px 12px',
                      fontWeight: 700,
                      fontSize: 14,
                    }}
                  >
                    ✎ {spEditMode ? 'Close Edit' : 'Update Details'}
                  </button>
                  <button
                    onClick={sendStudentForm}
                    style={{
                      background: '#fff',
                      color: '#d97706',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: 99,
                      padding: '10px 12px',
                      fontWeight: 700,
                      fontSize: 14,
                    }}
                  >
                    👑 Send Form ➤
                  </button>
                </div>

                {spEditMode && (
                  <div style={{ marginTop: 14, paddingTop: 14, borderTop: '1px dashed var(--bd)' }}>
                    <b style={{ fontSize: 17, display: 'block', marginBottom: 10, color: '#0f172a' }}>
                      Update Complete Student Details
                    </b>

                    <label>Student Name *</label>
                    <input value={spEditForm.n} onChange={(e) => setSpEditForm({ ...spEditForm, n: e.target.value })} />

                    <label>WhatsApp Number (10 digits) *</label>
                    <input type="tel" maxLength={10} value={spEditForm.p} onChange={(e) => setSpEditForm({ ...spEditForm, p: e.target.value })} />

                    <label>Email ID</label>
                    <input type="email" value={spEditForm.em} onChange={(e) => setSpEditForm({ ...spEditForm, em: e.target.value })} />

                    <label>Shift</label>
                    <select
                      value={spEditForm.s}
                      onChange={(e) => {
                        const shObj = cfg.sh.find((x) => x.n === e.target.value);
                        setSpEditForm({ ...spEditForm, s: e.target.value, fee: shObj ? shObj.f : spEditForm.fee });
                      }}
                    >
                      {cfg.sh.map((x) => <option key={x.n} value={x.n}>{x.n} (₹{x.f})</option>)}
                    </select>

                    <label>Seat Number (Current + Free Seats)</label>
                    <select value={spEditForm.seat} onChange={(e) => setSpEditForm({ ...spEditForm, seat: e.target.value })}>
                      <option value="">No seat</option>
                      {Array.from({ length: cfg.seats || 30 }, (_, i) => i + 1)
                        .filter((i) => String(i) === String(s.seat) || !busy(spEditForm.s, i, s.id))
                        .map((i) => <option key={i} value={String(i)}>Seat {i}</option>)}
                    </select>

                    <label>Locker Number</label>
                    <select value={spEditForm.lk} onChange={(e) => setSpEditForm({ ...spEditForm, lk: e.target.value })}>
                      <option value="">No locker</option>
                      {(cfg.lk || [])
                        .filter((l) => !l.sid || l.sid === s.id)
                        .map((l) => <option key={l.no} value={l.no}>Locker #{l.no}</option>)}
                    </select>

                    <label>Monthly Fee (₹) *</label>
                    <input type="number" value={spEditForm.fee} onChange={(e) => setSpEditForm({ ...spEditForm, fee: e.target.value })} />

                    <label>Admission / Joining Date</label>
                    <input type="date" value={spEditForm.join} onChange={(e) => setSpEditForm({ ...spEditForm, join: e.target.value })} />

                    <label>Valid Till / Fee Expiry Date</label>
                    <input type="date" value={spEditForm.exp} onChange={(e) => setSpEditForm({ ...spEditForm, exp: e.target.value })} />

                    <label>Parent / Guardian Name</label>
                    <input value={spEditForm.par} onChange={(e) => setSpEditForm({ ...spEditForm, par: e.target.value })} />

                    <label>Parent Mobile (10 digits)</label>
                    <input type="tel" maxLength={10} value={spEditForm.parp} onChange={(e) => setSpEditForm({ ...spEditForm, parp: e.target.value })} />

                    <label>Date of Birth (DOB)</label>
                    <input type="date" value={spEditForm.dob} onChange={(e) => setSpEditForm({ ...spEditForm, dob: e.target.value })} />

                    <label>ID Type</label>
                    <select value={spEditForm.idt} onChange={(e) => setSpEditForm({ ...spEditForm, idt: e.target.value })}>
                      <option>Aadhaar</option>
                      <option>Voter ID</option>
                      <option>Driving Licence</option>
                      <option>College / School ID</option>
                    </select>

                    <label>ID Number</label>
                    <input value={spEditForm.idn} onChange={(e) => setSpEditForm({ ...spEditForm, idn: e.target.value })} />

                    <label>Full Address</label>
                    <input value={spEditForm.a} onChange={(e) => setSpEditForm({ ...spEditForm, a: e.target.value })} />

                    <label>Student Photo</label>
                    <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSpEditForm({ ...spEditForm, ph: await imgFit(e.target.files[0], 240) })} />
                    {spEditForm.ph && <img src={spEditForm.ph} className="pv" alt="Student" />}

                    <label>ID Photo - Front</label>
                    <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSpEditForm({ ...spEditForm, idf: await imgFit(e.target.files[0], 480) })} />
                    {spEditForm.idf && <img src={spEditForm.idf} className="pv" alt="ID Front" />}

                    <label>ID Photo - Back</label>
                    <input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSpEditForm({ ...spEditForm, idb: await imgFit(e.target.files[0], 480) })} />
                    {spEditForm.idb && <img src={spEditForm.idb} className="pv" alt="ID Back" />}

                    <div className="acts" style={{ marginTop: 12 }}>
                      <button className="g" onClick={saveEditDetails}>Save All Changes ✓</button>
                      <button className="o" onClick={() => setSpEditMode(false)}>Cancel</button>
                    </div>
                  </div>
                )}
              </div>

              <div className="sc">
                <div className="sh">
                  <span>Manual Renewal Reminder</span>
                  <span className={`tag ${d < -2 ? 't-bad' : d <= 2 ? 't-warn' : 't-ok'}`}>
                    {d < -2 ? 'Manual Mode (>2d overdue)' : d <= 2 ? 'Auto Window (-2 to +2d)' : 'Active'}
                  </span>
                </div>
                <span style={{ fontSize: 13, color: 'var(--mu)', display: 'block', marginTop: 4 }}>
                  Expiry ke 2 din baad auto reminder ruk jata hai — yahan se aap manually WhatsApp ya Email (Resend) bhej sakte hain:
                </span>
                <div className="acts" style={{ marginTop: 12 }}>
                  <button className="ob obg" style={{ background: '#25a244', color: '#fff' }} onClick={() => sendAutoRemWa(s)}>
                    💬 Manual WhatsApp Reminder
                  </button>
                  {s.em ? (
                    <button className="ob obp" onClick={() => sendRenewalReminderEmail(s, false)}>
                      ✉️ Manual Email Reminder (Resend)
                    </button>
                  ) : (
                    <span style={{ fontSize: 12, color: '#9a3412' }}>Email ID nahi dali hai (Update Details se add karein)</span>
                  )}
                </div>
                {mailStatus && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600, marginTop: 8 }}>{mailStatus}</p>}
              </div>

              <div className="sc">
                <div className="sh">Student Note</div>
                <textarea
                  rows={4}
                  placeholder="Write student note here..."
                  value={s.note || ''}
                  onChange={(e) => putStudents(students.map((x) => (x.id === s.id ? { ...x, note: e.target.value } : x)))}
                />
              </div>

              <div className="sc">
                <div className="sh">Student Sheet</div>
                <div className="ir">🟢 Instant preview sheet</div>
                <div className="ir">🔵 ID card with photo</div>
                <div className="ir">🟠 Share or download</div>
                <div className="acts" style={{ marginTop: 14 }}>
                  <button className="ob obp" onClick={() => { setPayId(s.id); setIcMode(true); setView('pay'); }}>👁 Preview ID Card</button>
                  <button className="ob obb" onClick={() => downloadOrSharePdf(s, false)}>⬇ Download Receipt</button>
                </div>
              </div>

              <div className="sc">
                <div className="sh">
                  <span>Fee</span>
                  <span style={{ color: 'var(--tx)' }}>{rup(dueSum + penSum)}</span>
                </div>
                <div className="spb" style={{ background: isInactive ? '#f1f5f9' : late ? '#fde8e8' : '#e8f5e9', color: isInactive ? '#475569' : late ? '#7a1f1f' : '#166534' }}>
                  {isInactive ? '⏸ Student is currently Inactive / Deactivated.' : late ? `⚠ ${-d} days late.` : `✓ Active · ${d} days left.`}
                </div>
                <div className="acts" style={{ marginTop: 14 }}>
                  <button
                    className="ob obp"
                    onClick={() => {
                      const amt = (dueSum || s.fee) + penSum;
                      const updated = {
                        ...s,
                        st: 'ok',
                        exp: Math.max(s.exp, Date.now()) + 30 * D,
                        paid: [...(s.paid || []), { d: Date.now(), amt, mode: 'Cash' }],
                        pens: [],
                      };
                      putStudents(students.map((x) => (x.id === s.id ? updated : x)));
                      sendConfirmReceiptEmail(updated, true);
                      setPayId(s.id);
                      setIcMode(false);
                      setView('pay');
                    }}
                  >
                    💳 Collect Fee
                  </button>
                  <button
                    className="ob obr"
                    onClick={() => {
                      const val = +prompt('Enter Penalty Amount (₹):');
                      if (val > 0) {
                        putStudents(students.map((x) => (x.id === s.id ? { ...x, pens: [...(x.pens || []), { d: Date.now(), amt: val }] } : x)));
                      }
                    }}
                  >
                    ⚖ Add Penalty
                  </button>
                  <button
                    className="ob obb"
                    onClick={() => {
                      const updated = {
                        ...s,
                        st: 'ok',
                        exp: Math.max(s.exp, Date.now()) + 30 * D,
                        paid: [...(s.paid || []), { d: Date.now(), amt: s.fee, mode: 'UPI' }],
                      };
                      putStudents(students.map((x) => (x.id === s.id ? updated : x)));
                      sendConfirmReceiptEmail(updated, true);
                      setPayId(s.id);
                      setIcMode(false);
                      setView('pay');
                    }}
                  >
                    🔁 Student Renewal
                  </button>
                </div>
              </div>

              <div className="sc">
                <div className="sh">Send Message</div>
                <textarea id="spmsg_box" placeholder={`Type your message for ${s.n}`} style={{ minHeight: 110 }} />
                <div className="chips">
                  <button
                    className="ch"
                    onClick={() => {
                      document.getElementById('spmsg_box').value = `Hello ${s.n}, welcome to ${lib?.name || 'our library'}! Your shift is ${s.s} and seat no is ${s.seat || '-'}.`;
                    }}
                  >
                    🎉 Welcome Message
                  </button>
                  <button
                    className="ch"
                    onClick={() => {
                      document.getElementById('spmsg_box').value = `Hello ${s.n}, your seat number is ${s.seat || '-'} (${s.s}).`;
                    }}
                  >
                    💺 Seat No
                  </button>
                  <button
                    className="ch"
                    onClick={() => {
                      document.getElementById('spmsg_box').value = `Hello ${s.n}, your library fee of ${inr(s.fee)} is due on ${fd(s.exp)}. Thank you.`;
                    }}
                  >
                    👍 Fee Reminder
                  </button>
                </div>
                <div className="acts" style={{ justifyContent: 'flex-end' }}>
                  <button
                    className="ob obb"
                    onClick={() => {
                      const msg = document.getElementById('spmsg_box').value.trim();
                      if (msg) window.open(`https://wa.me/${toWa91(s.p)}?text=${encodeURIComponent(msg)}`, '_blank');
                    }}
                  >
                    💬 Send Message
                  </button>
                </div>
              </div>
            </>
          );
        })()}

        {/* 9. RECEIPT / PENDING QR PAYMENT / ID CARD VIEW */}
        {me && view === 'pay' && payId && (() => {
          const s = students.find((x) => x.id === payId);
          if (!s) return null;
          return (
            <>
              {icMode ? (
                <div className="card" style={{ textAlign: 'center' }}>
                  {icPreviewUrl && <img alt="ID Card" src={icPreviewUrl} style={{ maxWidth: '100%', borderRadius: 12 }} />}
                  <br />
                  <span>Long-press or save the ID card image to share on WhatsApp or print.</span>
                </div>
              ) : s.st === 'temp' ? (
                <>
                  <div className="card">
                    <span className="tag t-warn">Pending verification</span>
                    <b style={{ fontSize: 22, marginTop: 8 }}>{s.n}</b>
                    <span>ID {s.sid || '-'} · Seat {s.seat || '-'} · {s.s}</span>
                  </div>

                  <div className="card" style={{ textAlign: 'center' }}>
                    <span style={{ display: 'block', textAlign: 'left' }}>Fee for this shift</span>
                    <b style={{ fontSize: 32, textAlign: 'left', margin: '4px 0 12px' }}>{inr(s.fee)}</b>

                    {lib?.qr ? (
                      <img
                        alt="Library Payment QR"
                        src={lib.qr}
                        style={{ maxWidth: 260, width: '100%', borderRadius: 14, border: '1px solid var(--bd)', margin: '0 auto 10px', display: 'block' }}
                      />
                    ) : (
                      <div style={{ padding: 14, background: '#f8fafc', borderRadius: 12, fontSize: 13, color: 'var(--mu)', marginBottom: 10 }}>
                        Library QR not uploaded yet (Account → Profile mein Library QR upload karein)
                      </div>
                    )}

                    <div style={{ color: '#a65a66', fontWeight: 700, fontSize: 15, margin: '8px 0' }}>
                      Scan to pay {inr(s.fee)} {lib?.upi ? `· UPI: ${lib.upi}` : ''}
                    </div>

                    <p style={{ fontSize: 13, color: '#9a3412', lineHeight: 1.5, textAlign: 'left', margin: '8px 0 14px' }}>
                      This admission is now in Admission Requests. It stays pending in the students list until the Main Admin verifies the payment.
                    </p>

                    {s.payMode && (
                      <div style={{ background: '#dcfce7', color: '#166534', padding: '10px 12px', borderRadius: 12, fontSize: 13, fontWeight: 700, marginBottom: 12 }}>
                        ✓ {s.payMode} payment received (By {s.payCollectedBy || 'Staff'}) — Waiting for Main Admin verification
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                      <button
                        style={{
                          background: s.payMode === 'Cash' ? '#16a34a' : '#1d4ed8',
                          color: '#fff',
                          borderRadius: 12,
                          padding: '12px 10px',
                          fontWeight: 700,
                          fontSize: 15,
                        }}
                        onClick={() => markAdmissionPayment(s, 'Cash')}
                      >
                        Cash received ✓
                      </button>
                      <button
                        style={{
                          background: s.payMode === 'UPI' ? '#16a34a' : '#1d4ed8',
                          color: '#fff',
                          borderRadius: 12,
                          padding: '12px 10px',
                          fontWeight: 700,
                          fontSize: 15,
                        }}
                        onClick={() => markAdmissionPayment(s, 'UPI')}
                      >
                        UPI received ✓
                      </button>
                    </div>
                  </div>
                </>
              ) : (
                <div className="card" style={{ textAlign: 'center' }}>
                  <span className="tag t-ok">Admission Complete ✓</span>
                  <b style={{ fontSize: 16, margin: '6px 0 10px' }}>Fee Receipt Preview</b>
                  {rcPreviewUrl && <img alt="Fee receipt" src={rcPreviewUrl} style={{ width: '100%', border: '1px solid var(--bd)', borderRadius: 14 }} />}
                  <div className="acts">
                    <button className="g" onClick={() => downloadOrSharePdf(s, true)}>Share PDF on WhatsApp</button>
                    <button onClick={() => downloadOrSharePdf(s, false)}>Save PDF</button>
                    {s.em && (
                      <button style={{ background: '#7c3aed' }} onClick={() => sendConfirmReceiptEmail(s, false)}>
                        ✉️ Mail Receipt
                      </button>
                    )}
                  </div>
                  {mailStatus && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600 }}>{mailStatus}</p>}
                </div>
              )}
              <button className="full" style={{ background: '#a65a66' }} onClick={() => setView('list')}>
                Go to students list
              </button>
            </>
          );
        })()}

        {/* 10. LIBRARY PROFILE SETUP */}
        {me && view === 'setup' && (
          <div className="card">
            <b style={{ fontSize: 18 }}>Library Signup / Details</b>
            <span>These details appear on student IDs, payment screen, and receipts.</span>
            <br /><br />
            <label>Library name *</label>
            <input id="ln" defaultValue={lib?.name || ''} />
            <label>Owner / Admin name</label>
            <input id="lo_name" defaultValue={lib?.owner || ''} />
            <label>Library Mobile *</label>
            <input id="lm" type="tel" maxLength={10} defaultValue={lib?.mob || ''} />
            <label>Library address *</label>
            <input id="la" defaultValue={lib?.addr || ''} />
            <label>UPI ID (for collecting student fees)</label>
            <input id="lu" defaultValue={lib?.upi || ''} placeholder="srlibrary@ybl" />
            <label>Library Payment QR Code (Paytm / PhonePe / GPay QR image)</label>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                if (!e.target.files?.[0]) return;
                const qr = await imgFit(e.target.files[0], 500);
                putLib({ ...lib, qr });
              }}
            />
            {lib?.qr && <img src={lib.qr} className="pv" alt="Payment QR" style={{ maxWidth: 180 }} />}
            <label>Refund policy (shown on receipt)</label>
            <input id="lp" defaultValue={lib?.pol || 'NO REFUND: Fees once paid are non-refundable.'} />
            <label>Library Logo (optional)</label>
            <input
              type="file"
              accept="image/*"
              onChange={async (e) => {
                if (!e.target.files?.[0]) return;
                const logo = await imgFit(e.target.files[0], 200);
                putLib({ ...lib, logo });
              }}
            />
            {lib?.logo && <img src={lib.logo} className="pv" alt="" />}
            <button
              className="full"
              onClick={() => {
                const n = document.getElementById('ln').value.trim();
                const m = clean10(document.getElementById('lm').value);
                const a = document.getElementById('la').value.trim();
                if (!n || m.length !== 10 || !a) return;
                putLib({
                  ...lib,
                  name: n,
                  owner: document.getElementById('lo_name').value.trim(),
                  mob: m,
                  addr: a,
                  upi: document.getElementById('lu').value.trim(),
                  pol: document.getElementById('lp').value.trim(),
                  pre: lib?.pre || mkPre(n),
                });
                setView('acc');
              }}
            >
              Save
            </button>
          </div>
        )}

        {/* 11. WHATSAPP CONNECTION */}
        {me && view === 'wa' && (
          <>
            <button onClick={() => setView('acc')} style={{ background: '#a65a66', marginBottom: 10 }}>‹ Back</button>
            <div className="sc">
              <b style={{ fontSize: 18 }}>💬 Library WhatsApp Connection</b>
              <br /><br />
              <label>Library WhatsApp number (10 digits)</label>
              <input id="wa_n" type="tel" maxLength={10} defaultValue={lib?.wa?.num || lib?.mob || ''} />
              <button
                className="full"
                style={{ background: '#25a244' }}
                onClick={() => {
                  const num = clean10(document.getElementById('wa_n').value);
                  if (num.length !== 10) return;
                  putLib({ ...lib, wa: { num, at: Date.now() } });
                  setStatusMsg('WhatsApp connected and saved ✓');
                }}
              >
                Save WhatsApp
              </button>
              {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)' }}>{statusMsg}</p>}
            </div>
          </>
        )}

        {/* 12. GOOGLE BACKUP & RESTORE VIEW */}
        {me && view === 'bk' && (
          <>
            {renderGoogleBackupWidget(false)}
            <button className="full" style={{ background: '#a65a66' }} onClick={() => setView(role === 'admin' ? 'dash' : 'list')}>
              Back
            </button>
          </>
        )}

        {/* 13. SUPER ADMIN MASTER PANEL WITH GOOGLE BACKUP & OFFLINE FAILOVER */}
        {view === 'super' && (
          <>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <button style={{ background: '#a65a66' }} onClick={() => { setSaSelectedLibStudents(null); setView(me ? 'acc' : 'auth'); }}>
                ‹ Exit Master Panel
              </button>
              <button onClick={loadSuperAdminList}>🔄 Refresh Live</button>
            </div>

            {saOfflineMode && (
              <div className="card" style={{ background: '#fff7ed', border: '2px solid #f97316', color: '#9a3412' }}>
                <span className="tag t-warn">⚠️ Server Unreachable · Google Backup Failover Mode</span>
                <b style={{ fontSize: 17, marginTop: 6, color: '#7c2d12' }}>
                  Showing Offline Backup Data in Dashboard
                </b>
                <span style={{ fontSize: 13, color: '#9a3412', display: 'block', marginTop: 4 }}>
                  Main cloud server abhi respond nahi kar raha hai, isliye aapka connected Google Backup data dashboard par show ho raha hai.
                </span>
              </div>
            )}

            {renderGoogleBackupWidget(true)}

            {saSelectedLibStudents && (
              <div className="card" style={{ background: '#f8fafc', border: '1.5px solid #93c5fd' }}>
                <div className="row">
                  <div>
                    <b style={{ fontSize: 17, margin: 0 }}>
                      📋 {saSelectedLibStudents.libName} — Students ({saSelectedLibStudents.list.length})
                    </b>
                    <span>Showing backup student records</span>
                  </div>
                  <button className="o" onClick={() => setSaSelectedLibStudents(null)}>Close ✕</button>
                </div>
                <div style={{ marginTop: 10, maxHeight: 320, overflowY: 'auto' }}>
                  {saSelectedLibStudents.list.length > 0 ? (
                    saSelectedLibStudents.list.map((st, i) => (
                      <div key={st.id || i} style={{ borderTop: '1px dashed var(--bd)', padding: '8px 0', fontSize: 13 }}>
                        <b style={{ fontSize: 14, display: 'inline', margin: 0 }}>{st.n}</b> ({st.sid || '-'}) · 📞 {st.p}
                        <br />
                        <span style={{ color: 'var(--mu)' }}>
                          Shift: {st.s} · Seat: {st.seat || '-'} · Fee: {inr(st.fee)} · Valid till: {st.exp ? new Date(st.exp).toLocaleDateString('en-IN') : '-'}
                        </span>
                      </div>
                    ))
                  ) : (
                    <span>No student records saved in backup for this library.</span>
                  )}
                </div>
              </div>
            )}

            <div className="card">
              <input placeholder="Search library name, owner or mobile..." value={saQ} onChange={(e) => setSaQ(e.target.value)} />
              <select value={saFilter} onChange={(e) => setSaFilter(e.target.value)}>
                <option value="all">All Libraries ({saList.length})</option>
                <option value="trial">On Free Trial</option>
                <option value="exp">Expired / Locked</option>
              </select>
            </div>
            {saList
              .filter((x) => {
                const dl = daysLeft(x.exp || 0);
                const isExp = x.is_locked || dl < 0;
                if (saQ && !((x.lib_name || '') + (x.owner_name || '') + (x.owner_mobile || '')).toLowerCase().includes(saQ.toLowerCase())) return false;
                if (saFilter === 'trial') return !isExp && /Trial/i.test(x.plan || '');
                if (saFilter === 'exp') return isExp;
                return true;
              })
              .map((x) => {
                const dl = daysLeft(x.exp || 0);
                const cachedStuList = saAllStudentsMap[x.lib_id] || [];
                return (
                  <div key={x.lib_id} className="card">
                    <div className="row">
                      <div>
                        <b style={{ fontSize: 17, margin: 0 }}>{x.lib_name}</b>
                        <span>
                          Owner: {x.owner_name} · 📞 {x.owner_mobile}
                          <br />Plan: <b>{x.plan}</b> · Students: {x.students_count || cachedStuList.length || 0}/{x.seats_limit || 50}
                        </span>
                      </div>
                      <span className={`tag ${x.is_locked || dl < 0 ? 't-bad' : 't-ok'}`}>
                        {x.is_locked ? 'Locked' : dl < 0 ? `Expired ${-dl}d` : `Active · ${dl}d`}
                      </span>
                    </div>
                    <div className="acts">
                      <button
                        style={{ background: '#2563eb' }}
                        onClick={() => setSaSelectedLibStudents({ libName: x.lib_name, list: cachedStuList })}
                      >
                        👥 View Students ({cachedStuList.length})
                      </button>
                      <button className="g" onClick={() => updateSuperLib(x.lib_id, { plan: 'Monthly Plan', exp: Math.max(x.exp || 0, Date.now()) + 30 * D, seats_limit: 50, is_locked: false })}>
                        +30d (₹199)
                      </button>
                      <button className="g" onClick={() => updateSuperLib(x.lib_id, { plan: '1 Year Plan (50 Seats)', exp: Math.max(x.exp || 0, Date.now()) + 365 * D, seats_limit: 50, is_locked: false })}>
                        +1Yr 50s (₹2900)
                      </button>
                      <button className="g" onClick={() => updateSuperLib(x.lib_id, { plan: '1 Year Unlimited (100+ Seats)', exp: Math.max(x.exp || 0, Date.now()) + 365 * D, seats_limit: 999, is_locked: false })}>
                        +1Yr 100+ (₹5900)
                      </button>
                      <button className="o" onClick={() => updateSuperLib(x.lib_id, { is_locked: !x.is_locked })}>
                        {x.is_locked ? 'Unlock' : 'Lock'}
                      </button>
                    </div>
                  </div>
                );
              })}
          </>
        )}
      </main>

      {/* BOTTOM NAVIGATION BAR */}
      {me && !['setup', 'auth', 'lock', 'super'].includes(view) && (
        <nav>
          {role === 'admin' && (
            <button className={view === 'dash' ? 'on' : ''} onClick={() => setView('dash')}>
              📊<br />Dashboard
            </button>
          )}
          <button className={['list', 'sp', 'pay'].includes(view) ? 'on' : ''} onClick={() => setView('list')}>
            👥<br />Students
          </button>
          <button className={view === 'add' ? 'on' : ''} onClick={() => setView('add')}>
            ➕<br />Add
          </button>
          <button className={['acc', 'sub', 'wa', 'bk'].includes(view) ? 'on' : ''} onClick={() => setView('acc')}>
            ⚙️<br />Account
          </button>
        </nav>
      )}
    </>
  );
}
