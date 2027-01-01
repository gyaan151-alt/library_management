import React, { useState, useEffect } from 'react';
import { jsPDF } from 'jspdf';
import SettingsSection from './SettingsSection';
const D = 86400000;
const SB_URL = (import.meta.env.VITE_SUPABASE_URL || 'https://bcdagnpebhgjnzvullly.supabase.co').replace(/\/$/, ''); 
const SB_KEY = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_gUzlbbQzDQyc1xEU3uZ7Ag_CyiFg0YS';
const SB_ANON_KEY = SB_KEY;
const VENDOR_UPI = import.meta.env.VITE_VENDOR_UPI || 'srlibrary@ybl';
const VENDOR_WHATSAPP = import.meta.env.VITE_VENDOR_WHATSAPP || '919244140220';
const SUPPORT_EMAIL = import.meta.env.VITE_SUPPORT_EMAIL || 'gyaan151@gmail.com';
const SUPPORT_MOB = import.meta.env.VITE_SUPPORT_MOBILE || '9244140220';
const SUPER_ADMIN_MOB = import.meta.env.VITE_SUPER_ADMIN_MOBILE || '9244140220';

const SAAS_PLANS = [
  { id: 'm499', name: 'Monthly Plan', seats: 'Up to 50 seats', days: 30, price: 499, badge: 'Starter' },
  { id: 'y3900', name: '1 Year Plan (Up to 50 Seats)', seats: 'Max 50 seats', days: 365, price: 3900, badge: 'Popular' },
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
  regFee: 0,
  defaultTrialDays: 1,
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
function FeeConfirmBox({ student, onClose, onSubmit }) {
  const [duration, setDuration] = useState('1 Month');
  const [paymentMode, setPaymentMode] = useState('Cash');
  const [amount, setAmount] = useState(String(student?.fee || ''));
  const [discount, setDiscount] = useState('0');
const [extraAmount, setExtraAmount] = useState('0');
const [extraReason, setExtraReason] = useState('None');
  return (
    <div style={{ background: '#fff', borderRadius: 14, padding: 20, width: '100%', maxWidth: 400 }}>
      <h3 style={{ marginTop: 0 }}>Fee Confirmation</h3>
      <label style={{ display: 'block', marginBottom: 8 }}>
        Duration
        <select value={duration} onChange={(e) => setDuration(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }}>
          <option value="1 Month">1 Month</option>
          <option value="3 Months">3 Months</option>
          <option value="6 Months">6 Months</option>
        </select>
      </label>
      <label style={{ display: 'block', marginBottom: 8 }}>
        Payment Mode
        <select value={paymentMode} onChange={(e) => setPaymentMode(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }}>
          <option value="Cash">Cash</option>
          <option value="UPI">UPI</option>
          <option value="Online">Online</option>
        </select>
      </label>
      <label style={{ display: 'block', marginBottom: 8 }}>
        Amount
        <input type="number" value={amount} onChange={(e) => setAmount(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }} />
      </label>
      <label style={{ display: 'block', marginBottom: 8 }}>
        Extra Charges Type
        <select value={extraReason} onChange={(e) => setExtraReason(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }}>
          <option value="None">None</option>
          <option value="Registration Fee">Registration Fee</option>
          <option value="Seat Reservation">Seat Reservation</option>
          <option value="Penalty">Penalty</option>
        </select>
      </label>
      <label style={{ display: 'block', marginBottom: 8 }}>
        Extra Amount
        <input type="number" value={extraAmount} onChange={(e) => setExtraAmount(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }} />
      </label>
      <label style={{ display: 'block', marginBottom: 14 }}>
        Discount
        <input type="number" value={discount} onChange={(e) => setDiscount(e.target.value)} style={{ width: '100%', padding: 8, marginTop: 4 }} />
      </label>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 10 }}>
        <button type="button" onClick={onClose} style={{ padding: '8px 14px' }}>Cancel</button>
        <button
          type="button"
          onClick={() => onSubmit({ duration, paymentMode, amount, discount, extraAmount, extraReason })}
          style={{ padding: '8px 16px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 8 }}
        >
          Submit
        </button>
      </div>
    </div>
  );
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
  const [trialMailTarget, setTrialMailTarget] = useState(null);
const [waCfg, setWaCfg] = useState({
    auto_email_enabled: true,
    email_days_before: 2,
    email_days_after: 2,
    auto_admission_email: true,
    auto_wa_enabled: false,
    wa_days_before: 2,
    wa_days_after: 2,
    auto_admission_wa_receipt: false,
    wa_phone_number_id: "",
    wa_access_token: "",
  });
  const [view, setView] = useState('auth');
  const [subTab, setSubTab] = useState('');
  const [statusMsg, setStatusMsg] = useState('');
  const [mailStatus, setMailStatus] = useState('');
  const [showSettings, setShowSettings] = useState(false);
  const [showBackup, setShowBackup] = useState(false);
  const [showEmailList, setShowEmailList] = useState(false);
  const [showWaList, setShowWaList] = useState(false);
  const [qrAdmissionStep, setQrAdmissionStep] = useState('form'); // 'form' | 'pay' | 'done'
  const [qrAdmissionDraft, setQrAdmissionDraft] = useState(null);
  const [isNewAdmission, setIsNewAdmission] = useState(true);
  const [includeRegFee, setIncludeRegFee] = useState(true);
  const [includeLockerFee, setIncludeLockerFee] = useState(false);
  const [reservationFee, setReservationFee] = useState(0);
  const [extraFee, setExtraFee] = useState(0);
  const [discountAmt, setDiscountAmt] = useState(0);

  const [isSignup, setIsSignup] = useState(false);
  const [isForgot, setIsForgot] = useState(false);
  const [fgForm, setFgForm] = useState({ mob: '', libName: '', newPw: '' });
  const [authForm, setAuthForm] = useState({ lmb: '', lpw: '', sn: '', so: '', sm: '', sa: '', sp: '' });
  const [authErr, setAuthErr] = useState('');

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

  const urlParams = typeof window !== 'undefined' ? new URLSearchParams(window.location.search) : null;
  const sformParam = urlParams ? urlParams.get('sform') : null;
  const bookParam = urlParams ? urlParams.get('book') : null;
  const attQrParam = urlParams ? urlParams.get('attqr') : null;

  const [sformData, setSformData] = useState(() => {
    if (!sformParam) return null;
    try {
      return JSON.parse(decodeURIComponent(escape(atob(sformParam))));
    } catch {
      return null;
    }
  });
  const [sformBusy, setSformBusy] = useState(false);
  const [sformDone, setSformDone] = useState(false);
  const [sformErr, setSformErr] = useState('');

  const [bookForm, setBookForm] = useState({ n: '', p: '', em: '', a: '', s: 'Full-day 12 hours', par: '', dob: '' });
  const [bookDone, setBookDone] = useState(false);
  const [bookBusy, setBookBusy] = useState(false);
  const [feeConfirmOpen, setFeeConfirmOpen] = useState(false);
const [pendingFeeStudent, setPendingFeeStudent] = useState(null);
const [pendingFeeAction, setPendingFeeAction] = useState(null);

const openCollectFeesWithConfirm = (student, oldCollectHandler) => {
  setPendingFeeStudent(student);
  setPendingFeeAction(() => oldCollectHandler);
  setFeeConfirmOpen(true);
};
  const [bookStatusMsg, setBookStatusMsg] = useState('');
  const [attQrMob, setAttQrMob] = useState('');
  const [attQrStatus, setAttQrStatus] = useState('');

  const [ebShareItemId, setEbShareItemId] = useState(null);
  const [ebSelectedStuIds, setEbSelectedStuIds] = useState({});

  const [addForm, setAddForm] = useState({
    n: '', p: '', em: '', a: '', s: 'Full-day 12 hours', seat: '', fee: 1200,
    jd: new Date().toISOString().slice(0, 10), par: '', parp: '', dob: '', idt: 'Aadhaar',
    ph: '', idf: '', idb: '',
  });
  const [addErr, setAddErr] = useState('');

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
useEffect(() => {
    const targetLibId = me?.libId || lib?.id;
    if (!targetLibId || !SB_URL) return;
    fetch(
      `${SB_URL}/rest/v1/library_automation_settings?lib_id=eq.${encodeURIComponent(targetLibId)}&select=*`,
      { headers: sbHeaders() }
    )
      .then((r) => (r.ok ? r.json() : []))
      .then((rows) => {
        const row = rows?.[0];
        if (!row) return;
        setWaCfg((prev) => ({
          ...prev,
          auto_email_enabled: row.auto_email_enabled ?? prev.auto_email_enabled,
          email_days_before: row.email_days_before ?? prev.email_days_before,
          email_days_after: row.email_days_after ?? prev.email_days_after,
          auto_admission_email: row.auto_admission_email ?? prev.auto_admission_email,
          auto_wa_enabled: row.auto_wa_enabled ?? prev.auto_wa_enabled,
          wa_days_before: row.wa_days_before ?? prev.wa_days_before,
          wa_days_after: row.wa_days_after ?? prev.wa_days_after,
          auto_admission_wa_receipt: row.auto_admission_wa_receipt ?? prev.auto_admission_wa_receipt,
          wa_phone_number_id: row.wa_phone_number_id ?? '',
          wa_access_token: row.wa_access_token ?? '',
        }));
      })
      .catch(() => {});
  }, [me?.libId, lib?.id, view]);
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

const markAdmissionPayment = (stu, mode, feeBreakdown) => {
  if (!stu) return;
  const collector = role === 'mgr' ? (me?.name || 'Manager') : 'Owner';
  const baseFee = Number(feeBreakdown?.baseFee ?? stu.fee ?? 0);
  const extraAmt =
    Number(feeBreakdown?.regFee || 0) +
    Number(feeBreakdown?.lockerFee || 0) +
    Number(feeBreakdown?.resFee || 0) +
    Number(feeBreakdown?.extFee || 0);
  const discAmt = Number(feeBreakdown?.disc || 0);
  const finalAmt = Math.max(0, Number(feeBreakdown?.finalPay ?? (baseFee + extraAmt - discAmt)));

  const extraParts = [];
  if (Number(feeBreakdown?.regFee) > 0) extraParts.push('Admission Fee');
  if (Number(feeBreakdown?.lockerFee) > 0) extraParts.push('Locker Fee');
  if (Number(feeBreakdown?.resFee) > 0) extraParts.push('Seat Reservation');
  if (Number(feeBreakdown?.extFee) > 0) extraParts.push('Extra Charge');

  const next = students.map((x) =>
    x.id === stu.id
      ? {
          ...x,
          st: 'temp',
          payMode: mode,
          payCollectedBy: collector,
          payCollectedAt: Date.now(),
          rcv: { mode, by: collector, at: Date.now() },
          baseFee,
          extraFee: extraAmt,
          extra: extraAmt,
          extraReason: extraParts.length ? extraParts.join(' + ') : 'None',
          discount: discAmt,
          finalPay: finalAmt,
        }
      : x
  );
  putStudents(next);
  setStatusMsg(`${mode} payment received (${inr(finalAmt)}) ✓ — Main Admin verification ke liye save ho gaya hai.`);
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
    if (sformParam || bookParam || attQrParam) return;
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
    setIsSignup(false);
    setIsForgot(false);
    setAuthErr('');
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
const handleLogin = async () => {
    const m = clean10(authForm.lmb);
    const pw = (authForm.lpw || '').trim();

    if (!m || !pw) {
      setAuthErr('Wrong mobile number or password.');
      return;
    }

    try {
      const res = await fetch(`${SB_URL}/rest/v1/rpc/verify_library_login`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SB_ANON_KEY,
          Authorization: `Bearer ${SB_ANON_KEY}`,
        },
        body: JSON.stringify({ p_mobile: m, p_password: pw }),
      });

      const data = await res.json();
      if (!res.ok || !Array.isArray(data) || data.length === 0) {
        setAuthErr('Wrong mobile number or password.');
        return;
      }

      setAuthErr('');
      startSession(data[0]);
    } catch (e) {
      setAuthErr('Wrong mobile number or password.'); 
    }
  };

 const handleSignup = async () => {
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
    const libName = authForm.sn.trim();
    const ownerName = (authForm.so || 'Owner').trim() || 'Owner';
    const addr = authForm.sa.trim();

    let createdLib = null;
    try {
      const res = await fetch(`${SB_URL}/rest/v1/rpc/create_library_account`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          apikey: SB_ANON_KEY,
          Authorization: `Bearer ${SB_ANON_KEY}`,
        },
        body: JSON.stringify({
          p_lib_id: lid,
          p_lib_name: libName,
          p_owner_name: ownerName,
          p_owner_mobile: m,
          p_address: addr,
          p_password: authForm.sp,
        }),
      });

      const data = await res.json();
      if (res.status === 409 || (data && data.code === '23505')) {
        setAuthErr('This mobile number is already registered. Sign in instead.');
        return;
      }
      if (res.ok && Array.isArray(data) && data.length > 0) {
        createdLib = data[0];
      }
    } catch (e) {
      // नेटवर्क एरर आए तो नीचे लोकल फ़ॉलबैक चलेगा
    }

    const u = {
      id: 'U' + Date.now(),
      libId: lid,
      role: 'owner',
      name: ownerName,
      mobile: m,
      pw: authForm.sp,
    };
    const nextAcc = {
      libs: [...acc.libs, { id: lid, name: libName }],
      users: [...acc.users, u],
    };
    saveAcc(nextAcc);

    const newLib = {
      name: libName,
      owner: ownerName,
      upi: '',
      mob: m,
      addr,
      pol: 'NO REFUND: Fees once paid are non-refundable.',
      pre: mkPre(libName),
      seq: 0,
      logo: '',
      qr: '',
    };
    localStorage.setItem(`lm_${lid}_library`, JSON.stringify(newLib));

    setAuthErr('');
    startSession(createdLib || { ...newLib, lib_id: lid, lib_name: libName, owner_mobile: m });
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
      setMailStatus(`Auto email failed (${err.message}).`);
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

 /* useEffect(() => {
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
  }, [me, role, students, cfg.emailAuto?.autoRenewalRem]);*/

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

    if (!n) { setAddErr('Please enter Student Name.'); return; }
    if (p10.length !== 10) { setAddErr('Please enter a valid 10-digit WhatsApp number.'); return; }
    if (!fee || fee <= 0) { setAddErr('Please enter a valid Monthly Fee.'); return; }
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

      const mw = (tx, sz, b) => { x.font = (b ? '700 ' : '400 ') + sz + 'px ' + F; return x.measureText(tx).width; };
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
          if (x.measureText(n).width > m && cur) { ls.push(cur); cur = w; } else cur = n;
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
        x.beginPath(); x.arc(0, 0, 300, 0, 7); x.stroke();
        x.lineWidth = 4;
        x.beginPath(); x.arc(0, 0, 268, 0, 7); x.stroke();
        t('PAID', 0, 85, 230, 1, 'center', '#dc3c3c');
        t('THANK YOU', 0, -150, 40, 1, 'center', '#dc3c3c');
        t('THANK YOU', 0, 205, 40, 1, 'center', '#dc3c3c');
        x.restore();

        let tx0 = P, y = P + 34;
        if (lg) {
          x.save();
          x.beginPath(); x.arc(P + 60, P + 60, 60, 0, 7); x.clip();
          const sc = Math.max(120 / lg.width, 120 / lg.height);
          const w = lg.width * sc, h = lg.height * sc;
          x.drawImage(lg, P + 60 - w / 2, P + 60 - h / 2, w, h);
          x.restore();
          tx0 = P + 150;
        }
        wr(L.name, R - tx0, 44, 1).forEach((l, i) => { if (i) y += 54; t(l, tx0, y, 44, 1); });
        y -= 10;
        wr(L.addr, R - tx0, 27, 0).forEach((l) => { y += 38; t(l, tx0, y, 27, 0, 'left', '#222'); });
        if (L.mob) { y += 38; t('Ph: ' + L.mob, tx0, y, 27, 0, 'left', '#222'); }
        y = Math.max(y, P + 130) + 34;
        x.strokeStyle = '#bbb'; x.lineWidth = 2; x.setLineDash([6, 6]);
        x.beginPath(); x.moveTo(P, y); x.lineTo(R, y); x.stroke(); x.setLineDash([]);

        const rc = '#R' + String(lp.d).slice(-6);
        const dt = new Date(lp.d).toLocaleDateString('en-IN');
        y += 64;
        t('S.N. : ', P, y, 28, 0); u(rc, P + mw('S.N. : ', 28), y, 28, 0);
        const dw = mw(dt, 28);
        t('Date : ', R - dw, y, 28, 0, 'right'); u(dt, R, y, 28, 0, 'right');
        y += 72;
        t('Name: ', P, y, 30, 0); u(String(s.n), P + mw('Name: ', 30), y, 30, 0);
        y += 62;
        t('Payment method: ', P, y, 30, 0); u(String(lp.mode || 'Cash'), P + mw('Payment method: ', 30), y, 30, 0);

        const bt = y + 52, bh = 100, r = 22;
        x.strokeStyle = '#ccc'; x.lineWidth = 2;
        x.beginPath();
        x.moveTo(P + r, bt); x.lineTo(R - r, bt); x.arcTo(R, bt, R, bt + r, r);
        x.lineTo(R, bt + bh - r); x.arcTo(R, bt + bh, R - r, bt + bh, r);
        x.lineTo(P + r, bt + bh); x.arcTo(P, bt + bh, P, bt + bh - r, r);
        x.lineTo(P, bt + r); x.arcTo(P, bt, P + r, bt, r); x.stroke();
        x.fillStyle = '#fff'; x.fillRect(P + 34, bt - 16, mw('Shifts', 28) + 20, 32);
        t('Shifts', P + 44, bt + 10, 28, 0);
        const sh = String(s.s) + (s.seat ? ' (' + s.seat + ')' : '');
        u(sh.slice(0, 34), P + 22, bt + 70, 28, 0);
        u(rup(s.fee) + '/m', R - 22, bt + 70, 28, 0, 'right');

        y = bt + bh + 80;
        const ps = lp.d;
        const pe = new Date(lp.d).setMonth(new Date(lp.d).getMonth() + 1);
        const w1 = t('Fee for ', P, y, 30, 0);
        t(dmy(ps) + ' - ' + dmy(pe), P + w1, y, 30, 1);
      t(rup(Number(lp?.baseFee ?? lp?.fee ?? s.fee ?? 0)), R, y, 30, 0, 'right');
        y += 52;
        t('Previous due', P, y, 30, 0); t(rup(0), R, y, 30, 0, 'right');

const extraAmt = Number(lp?.extra ?? lp?.extraAmount ?? 0);
if (extraAmt > 0) {
  y += 44;
  const extraLbl = lp?.extraReason && lp.extraReason !== 'None' ? lp.extraReason : 'Extra charge';
  t(extraLbl, P, y, 30, 0);
  t(rup(extraAmt), R, y, 30, 0, 'right');
}
const discAmt = Number(lp?.discount || 0);
if (discAmt > 0) {
  y += 44;
  t('Discount', P, y, 30, 0);
  t('-' + rup(discAmt), R, y, 30, 0, 'right');
}
y += 16; x.fillStyle = '#bbb'; x.fillRect(P, y, W - 2 * P, 2);
const rawExtra = Number(lp?.extra ?? lp?.extraAmount ?? s.extraFee ?? s.extra ?? 0);
const rawDisc = Number(lp?.discount ?? s.discount ?? 0);
const baseAmt = Number(lp?.baseFee ?? lp?.fee ?? s.fee ?? 0);
const finalTotal =
  rawExtra > 0 || rawDisc > 0
    ? Math.max(0, baseAmt + rawExtra - rawDisc)
    : Number(s.finalPay ?? lp?.amt ?? baseAmt);    
y += 48; t('Total fee', P, y, 30, 0); t(rup(finalTotal), R, y, 30, 0, 'right');
       y += 52; t('Fee received', P, y, 30, 0); t(rup(finalTotal), R, y, 30, 0, 'right');
        y += 96; u('RECEIPT FOR PAYMENT', W / 2, y, 40, 0, 'center');
        y += 92; t('Full fee amount received!', P, y, 22, 0, 'left', '#444');
        t('Signature', R, y - 8, 28, 0, 'right');
        let yy = y - 8;
        wr(L.name, 380, 30, 1).forEach((l) => { yy += 44; t(l, R, yy, 30, 1, 'right'); });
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
      } else finishDraw(null);
    });
  };

  const buildIdCardUrl = (s) => {
    return new Promise((resolve) => {
      const L = lib || { name: 'Library', addr: '' };
      const c = document.createElement('canvas');
      c.width = 600; c.height = 380;
      const x = c.getContext('2d');

      const paint = (im, lgi) => {
        const bg = x.createLinearGradient(0, 0, 600, 380);
        bg.addColorStop(0, '#eef2ff'); bg.addColorStop(1, '#fdf2f8');
        x.fillStyle = bg; x.fillRect(0, 0, 600, 380);
        const gr = x.createLinearGradient(0, 0, 600, 0);
        gr.addColorStop(0, '#7c3aed'); gr.addColorStop(1, '#ec4899');
        x.fillStyle = gr; x.fillRect(0, 0, 600, 96);
        if (lgi) {
          x.fillStyle = '#fff'; x.beginPath(); x.arc(52, 48, 38, 0, 7); x.fill();
          const lr = Math.min(60 / lgi.width, 60 / lgi.height);
          x.drawImage(lgi, 52 - (lgi.width * lr) / 2, 48 - (lgi.height * lr) / 2, lgi.width * lr, lgi.height * lr);
        }
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 24px sans-serif';
        x.fillText(L.name.slice(0, 34), lgi ? 330 : 300, 44);
        x.font = '14px sans-serif';
        x.fillText((L.addr || '').slice(0, 70), lgi ? 330 : 300, 72);
        x.fillStyle = '#7c3aed'; x.fillRect(26, 106, 158, 188);
        x.fillStyle = '#c7d2fe'; x.fillRect(30, 110, 150, 180);
        if (im) {
          const r = Math.max(150 / im.width, 180 / im.height);
          const w = im.width * r, h = im.height * r;
          x.save(); x.beginPath(); x.rect(30, 110, 150, 180); x.clip();
          x.drawImage(im, 30 + (150 - w) / 2, 110 + (180 - h) / 2, w, h); x.restore();
        } else {
          x.fillStyle = '#6366f1'; x.font = 'bold 70px sans-serif';
          x.fillText(s.n.charAt(0).toUpperCase(), 105, 225);
        }
        x.textAlign = 'left';
        [['Name', s.n], ['Student ID', s.sid || '-'], ['Shift', s.s], ['Seat', s.seat || '-'], ['Mobile', s.p]].forEach((r, i) => {
          x.fillStyle = '#7c3aed'; x.font = '14px sans-serif'; x.fillText(r[0], 205, 128 + i * 38);
          x.fillStyle = '#0f172a'; x.font = 'bold 20px sans-serif'; x.fillText(String(r[1]).slice(0, 26), 205, 150 + i * 38);
        });
        const fg = x.createLinearGradient(0, 0, 600, 0);
        if (s.st === 'temp' || s.st === 'inactive') { fg.addColorStop(0, '#f59e0b'); fg.addColorStop(1, '#ea580c'); }
        else { fg.addColorStop(0, '#06b6d4'); fg.addColorStop(1, '#7c3aed'); }
        x.fillStyle = fg; x.fillRect(0, 330, 600, 50);
        x.fillStyle = '#fff'; x.textAlign = 'center'; x.font = 'bold 18px sans-serif';
        x.fillText(
          s.st === 'inactive' ? 'INACTIVE / DEACTIVATED' : s.st === 'temp' ? 'PENDING OWNER VERIFICATION' : 'Valid till ' + new Date(s.exp).toLocaleDateString('en-IN'),
          300, 362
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
      if (icMode) buildIdCardUrl(s).then(setIcPreviewUrl);
      else if (s.st !== 'temp') buildReceiptCanvas(s).then((c) => setRcPreviewUrl(c.toDataURL('image/jpeg', 0.92)));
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
      try { await navigator.share({ files: [file], text: `Receipt from ${lib?.name || 'the library'}` }); return; } catch {}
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
      const res = await fetch(`${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(me.libId)}&select=*`, { headers: sbHeaders() });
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
  const trialParam = new URLSearchParams(window.location.search).get('trial');
  // PUBLIC TRIAL BOOKING QR PAGE (?trial=...)
      if (trialParam) {
        let trialMeta = { libId: '', lib: 'S R Library Self Study Centre' };
        try {
          trialMeta = JSON.parse(decodeURIComponent(escape(atob(trialParam))));
        } catch {}
        const submitPublicTrial = async (e) => {
          e.preventDefault();
          const fd = new FormData(e.currentTarget);
          const n = String(fd.get('name') || '').trim();
          const p = clean10(String(fd.get('mobile') || ''));
          const email = String(fd.get('email') || '').trim();
          const date = String(fd.get('date') || new Date().toISOString().slice(0, 10));
          if (!n || p.length !== 10) {
            alert('Please enter valid Name and 10-digit mobile number.');
            return;
          }
          try {
            const { data: rows } = await sb
              .from('saas_libraries')
              .select('id, cfg_json')
              .eq('id', trialMeta.libId)
              .limit(1);
            const curCfg = rows?.[0]?.cfg_json || {};
            const nextTr = [
              ...(curCfg.tr || []),
              { id: Date.now(), n, p, email, date, s: curCfg.sh?.[0]?.n || '', days: curCfg.defaultTrialDays || 1 },
            ];
            await sb
              .from('saas_libraries')
              .update({ cfg_json: { ...curCfg, tr: nextTr } })
              .eq('id', trialMeta.libId);
            alert('Trial booking submitted! Library team will contact you.');
            e.currentTarget.reset();
          } catch {
            alert('Could not submit trial booking. Please try again.');
          }
        };
        return (
          <div style={{ maxWidth: 420, margin: '32px auto', padding: 20, background: '#fff', borderRadius: 12 }}>
            <h2 style={{ marginTop: 0 }}>{trialMeta.lib || 'S R Library Self Study Centre'}</h2>
            <p style={{ color: '#64748b', fontSize: 13 }}>Book your free trial</p>
            <form onSubmit={submitPublicTrial} style={{ display: 'grid', gap: 10 }}>
              <input name="name" placeholder="Name" required style={{ padding: 10 }} />
              <input name="mobile" type="tel" maxLength={10} placeholder="Mobile" required style={{ padding: 10 }} />
              <input name="email" type="email" placeholder="Email ID" style={{ padding: 10 }} />
              <input name="date" type="date" defaultValue={new Date().toISOString().slice(0, 10)} style={{ padding: 10 }} />
              <button type="submit" style={{ padding: 12, background: '#2563eb', color: '#fff', border: 0, borderRadius: 8, fontWeight: 600 }}>
                Submit Trial Booking
              </button>
            </form>
          </div>
        );
      }
  // PUBLIC SELF-ADMISSION & BOOKING QR PAGE (?book=...)
  if (bookParam) {
    let bookMeta = { lid: '', lib: 'Library' };
    try { bookMeta = JSON.parse(decodeURIComponent(escape(atob(bookParam)))); } catch {}
    const submitPublicBooking = async () => {
      const p10 = clean10(bookForm.p);
      if (!bookForm.n.trim() || p10.length !== 10) { alert('Please enter valid Name and 10-digit mobile number.'); return; }
      setBookBusy(true);
      setBookStatusMsg('आपका admission form submit हो रहा है... कृपया प्रतीक्षा करें।');
      try {
const res = await fetch(
  `${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(bookMeta.lid)}&select=*`,
  { headers: sbHeaders() }
);
if (!res.ok) {
  const getErr = await res.text();
  throw new Error(`GET ${res.status}: ${getErr || 'Failed to load students'}`);
}
const rows = await res.json();
let existingList = [];
const rawStudents = rows?.[0]?.students_json;
if (Array.isArray(rawStudents)) {
  existingList = rawStudents;
} else if (typeof rawStudents === 'string' && rawStudents.trim()) {
  try {
    const parsed = JSON.parse(rawStudents);
    existingList = Array.isArray(parsed) ? parsed : [];
  } catch {
    existingList = [];
  }
}
        const nid = Date.now();
        const shiftFeeMap = {
  'Afternoon 6 hours': 700,
  'Full-day 12 hours': 1200,
};
const shiftObj = (DEFAULT_SHIFTS || []).find((x) => x.n === bookForm.s) || {};
const resolvedFee = Number(bookForm.fee || shiftObj.fee || shiftObj.price || shiftFeeMap[bookForm.s] || 0);
        const newReq = {
          join: nid, id: nid, sid: 'QR-' + String(nid).slice(-4), st: 'temp', by: 'Self QR Booking', at: nid,
          n: bookForm.n.trim(), p: '91' + p10, em: bookForm.em.trim(), a: bookForm.a.trim(), s: bookForm.s,
          seat: '',fee: resolvedFee, exp: nid + 30 * D, paid: [], par: bookForm.par.trim(), dob: bookForm.dob,
        };
        const nextList = [...existingList, newReq];
       const saveRes = await fetch(`${SB_URL}/rest/v1/saas_students`, {
        method: 'POST',
        headers: sbHeaders(),
        body: JSON.stringify({
          lib_id: bookMeta.lid,
          lib_name: bookMeta.lib || 'Library',
          students_json: JSON.stringify(nextList),
          students_count: nextList.length,
        }),
      });
      if (!saveRes.ok) {
        const errTxt = await saveRes.text();
        alert(`Submit failed (${saveRes.status}): ${errTxt || 'Try again'}`);
        return;
      }
        setBookDone(true);
      setBookStatusMsg('आपका admission form सफलतापूर्वक submit हो गया है!');
      if (typeof setQrAdmissionStep === 'function') setQrAdmissionStep('done');
    
      } catch { alert('Network error. Please try again.'); }
      finally { setBookBusy(false); }
    };

  return (
    <main style={{ maxWidth: 520, margin: '0 auto', padding: 14 }}>
      <div className="card">
        <b style={{ fontSize: 20 }}>📚 {bookMeta.lib || 'Library'} — Online Admission &amp; Seat Booking</b>
        {qrAdmissionStep === 'done' || bookDone ? (
          <div style={{ marginTop: 14, padding: 18, background: '#ecfdf5', borderRadius: 14, color: '#065f46', textAlign: 'center' }}>
           <b style={{ fontSize: 19 }}>{bookStatusMsg || 'Admission Request Submitted!'}</b>
            <span style={{ display: 'block', marginTop: 6 }}>Aapki booking library admin ko bhej di gayi hai.</span>
          </div>
        ) : qrAdmissionStep === 'pay' ? (
          <div style={{ marginTop: 12 }}>
            {(() => {
              const draft = qrAdmissionDraft || bookForm;
              const shiftFeeMap = {
                'Afternoon 6 hours': 700,
                'Full-day 12 hours': 1200,
              };
              const shiftObj = (DEFAULT_SHIFTS || []).find((x) => x.n === draft.s) || {};
              const amount = Number(
                draft.fee ||
                shiftObj.fee ||
                shiftObj.price ||
                shiftFeeMap[draft.s] ||
                bookMeta.fee ||
                0
              );
              const upiId = bookMeta.upi || 'srlibrary@ybl';
              const upiUrl = `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(bookMeta.lib || 'S R LIBRARY SELF STUDY CENTER')}${amount > 0 ? `&am=${amount}` : ''}&cu=INR`;

              return (
                <div style={{ padding: 14, border: '1px solid #d1d5db', borderRadius: 12, background: '#fff', textAlign: 'center' }}>
                  <div style={{ fontWeight: 700, fontSize: 16, marginBottom: 6 }}>Scan &amp; Pay Admission Fee</div>
                  <div style={{ fontSize: 13, color: '#4b5563', marginBottom: 4 }}>
                    Shift: <b>{draft.s || 'Default'}</b>
                  </div>
                  <div style={{ fontSize: 18, fontWeight: 800, color: '#111827', marginBottom: 6 }}>
                    {amount > 0 ? `₹${amount}` : 'Fee set nahi hai'}
                  </div>
                  <div style={{ fontSize: 13, color: '#4b5563', marginBottom: 10 }}>
                    UPI ID: <b>{upiId}</b>
                  </div>
                  <img
                    src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(upiUrl)}`}
                    alt="Payment QR"
                    style={{ width: 180, height: 180, borderRadius: 10, margin: '0 auto', display: 'block' }}
                  />
                  <div style={{ fontSize: 12, color: '#6b7280', marginTop: 8 }}>
                    Payment ke baad niche <b>Confirm &amp; Submit Request</b> dabayein.
                  </div>
                </div>
              );
            })()}
            <div className="acts" style={{ marginTop: 12 }}>
              <button className="o" onClick={() => setQrAdmissionStep('form')}>‹ Back</button>
             <button
  className="g"
  disabled={bookBusy}
  onClick={async () => {
    try {
      await submitPublicBooking();
      setQrAdmissionStep('done');
    } catch (err) {
      console.error(err);
    }
  }}
>
  {bookBusy ? 'Submitting...' : 'Confirm & Submit Request'}
</button>
            </div>
          </div>
        ) : (
          <div style={{ marginTop: 10 }}>
            <label>Student Name *</label><input value={bookForm.n} onChange={(e) => setBookForm({ ...bookForm, n: e.target.value })} />
            <label>WhatsApp Number (10 digits) *</label><input type="tel" maxLength={10} value={bookForm.p} onChange={(e) => setBookForm({ ...bookForm, p: e.target.value })} />
            <label>Email ID</label><input type="email" value={bookForm.em} onChange={(e) => setBookForm({ ...bookForm, em: e.target.value })} />
            <label>Preferred Shift</label>
            <select value={bookForm.s} onChange={(e) => setBookForm({ ...bookForm, s: e.target.value })}>
              {DEFAULT_SHIFTS.map((x) => <option key={x.n}>{x.n}</option>)}
            </select>
            <label>Parent Name</label><input value={bookForm.par} onChange={(e) => setBookForm({ ...bookForm, par: e.target.value })} />
            <label>Date of Birth</label><input type="date" value={bookForm.dob} onChange={(e) => setBookForm({ ...bookForm, dob: e.target.value })} />
            <label>Address</label><input value={bookForm.a} onChange={(e) => setBookForm({ ...bookForm, a: e.target.value })} />
            <button
              className="full g"
              disabled={bookBusy}
              onClick={() => {
                setQrAdmissionDraft(bookForm);
                setQrAdmissionStep('pay');
              }}
            >
              Proceed to Payment QR
            </button>
          </div>
        )}
      </div>
    </main>
  );
  }
 
  // PUBLIC ATTENDANCE QR SCANNER PAGE (?attqr=...)
  if (attQrParam) {
    let attMeta = { lid: '', lib: 'Library' };
    try { attMeta = JSON.parse(decodeURIComponent(escape(atob(attQrParam)))); } catch {}
    const markSelfAttendance = async (type) => {
      const m10 = clean10(attQrMob);
      if (m10.length !== 10) { setAttQrStatus('Please enter your 10-digit registered mobile number.'); return; }
      setAttQrStatus('Marking attendance...');
      try {
        const res = await fetch(`${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(attMeta.lid)}&select=*`, { headers: sbHeaders() });
        const rows = await res.json();
        const list = rows?.[0]?.students_json ? JSON.parse(rows[0].students_json) : [];
        const stu = list.find((x) => clean10(x.p) === m10 && x.st !== 'inactive');
        if (!stu) { setAttQrStatus('Mobile number not found in active students list.'); return; }
        const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
        setAttQrStatus(`✓ ${stu.n} (Seat ${stu.seat || '-'}) — ${type} marked at ${timeStr}!`);
      } catch {
        setAttQrStatus('Network error. Try again.');
      }
    };
    return (
      <main style={{ maxWidth: 480, margin: '0 auto', padding: 14 }}>
        <div className="card" style={{ textAlign: 'center' }}>
          <b style={{ fontSize: 20 }}>📲 {attMeta.lib || 'Library'} — Student Attendance QR</b>
          <span style={{ display: 'block', margin: '6px 0 12px' }}>Apna registered mobile number daalkar IN ya OUT mark karein:</span>
          <input type="tel" maxLength={10} placeholder="10-digit Mobile Number" value={attQrMob} onChange={(e) => setAttQrMob(e.target.value)} />
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            <button className="g" onClick={() => markSelfAttendance('IN')}>Mark IN ✓</button>
            <button style={{ background: '#0284c7' }} onClick={() => markSelfAttendance('OUT')}>Mark OUT</button>
          </div>
          {attQrStatus && <p style={{ fontSize: 14, fontWeight: 700, color: '#166534', marginTop: 12 }}>{attQrStatus}</p>}
      </div>
    </main>
  );
  }

  // PUBLIC STUDENT SELF-FILL FORM (?sform=...)
  if (sformParam && sformData) {
    const submitFormToCloud = async () => {
      if (!sformData.par?.trim() || !sformData.dob || !sformData.a?.trim()) { setSformErr('Kripya Parent Name, Date of Birth aur Address zaroor bharein.'); return; }
      setSformErr(''); setSformBusy(true);
      try {
        const res = await fetch(`${SB_URL}/rest/v1/saas_students?lib_id=eq.${encodeURIComponent(sformData.lid)}&select=*`, { headers: sbHeaders() });
        const rows = await res.json();
        if (!rows?.[0]?.students_json) throw new Error('Library record not found.');
        const list = JSON.parse(rows[0].students_json);
        const nextList = list.map((x) =>
          String(x.id) === String(sformData.id) || (sformData.sid && x.sid === sformData.sid)
            ? { ...x, par: sformData.par.trim(), parp: sformData.parp ? toWa91(sformData.parp) : x.parp || '', dob: sformData.dob, a: sformData.a.trim(), idt: sformData.idt || x.idt || 'Aadhaar', idn: (sformData.idn || '').trim() || x.idn || '', ph: sformData.ph || x.ph || '', idf: sformData.idf || x.idf || '', idb: sformData.idb || x.idb || '', formSubmittedAt: Date.now() }
            : x
        );
        const saveRes = await fetch(`${SB_URL}/rest/v1/saas_students`, {
          method: 'POST', headers: sbHeaders(),
          body: JSON.stringify({ lib_id: sformData.lid, lib_name: rows[0].lib_name || sformData.lib || 'Library', students_json: JSON.stringify(nextList), students_count: nextList.length, updated_at: Date.now() }),
        });
        if (!saveRes.ok) throw new Error('Failed to save.');
        setSformDone(true);
      } catch (err) { setSformErr('Submit failed: ' + err.message); }
      finally { setSformBusy(false); }
    };

    return (
      <main style={{ maxWidth: 520, margin: '0 auto', padding: 14 }}>
        <div className="card">
          <b style={{ fontSize: 20 }}>📋 {sformData.lib || 'Library'} — Student Form</b>
          <span>Student: <b>{sformData.n}</b> (ID: {sformData.sid || '-'})</span>
          {sformDone ? (
            <div style={{ marginTop: 14, padding: 20, background: '#ecfdf5', border: '1.5px solid #10b981', color: '#065f46', borderRadius: 16, textAlign: 'center' }}>
              <b style={{ fontSize: 21 }}>🎉 Thanks for Admission, {sformData.n}!</b>
              <span style={{ display: 'block', marginTop: 6 }}>Aapki saari details successfully submit ho gayi hain.</span>
            </div>
          ) : (
            <div style={{ marginTop: 12 }}>
              {sformErr && <div className="spb" style={{ background: '#fee2e2', color: '#991b1b' }}>{sformErr}</div>}
              <label>Parent / Guardian Name *</label><input value={sformData.par || ''} onChange={(e) => setSformData({ ...sformData, par: e.target.value })} />
              <label>Parent Mobile</label><input type="tel" maxLength={10} value={sformData.parp || ''} onChange={(e) => setSformData({ ...sformData, parp: e.target.value })} />
              <label>Date of Birth *</label><input type="date" value={sformData.dob || ''} onChange={(e) => setSformData({ ...sformData, dob: e.target.value })} />
              <label>Full Address *</label><input value={sformData.a || ''} onChange={(e) => setSformData({ ...sformData, a: e.target.value })} />
              <label>ID Type</label>
              <select value={sformData.idt || 'Aadhaar'} onChange={(e) => setSformData({ ...sformData, idt: e.target.value })}>
                <option>Aadhaar</option><option>Voter ID</option><option>Driving Licence</option><option>College / School ID</option>
              </select>
              <label>ID Number</label><input value={sformData.idn || ''} onChange={(e) => setSformData({ ...sformData, idn: e.target.value })} />
              <label>Passport Size Photo</label><input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSformData({ ...sformData, ph: await imgFit(e.target.files[0], 240) })} />
              <label>ID Front Photo</label><input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSformData({ ...sformData, idf: await imgFit(e.target.files[0], 480) })} />
              <label>ID Back Photo</label><input type="file" accept="image/*" onChange={async (e) => e.target.files?.[0] && setSformData({ ...sformData, idb: await imgFit(e.target.files[0], 480) })} />
              <button className="full g" disabled={sformBusy} style={{ marginTop: 14 }} onClick={submitFormToCloud}>{sformBusy ? 'Saving...' : 'Submit Form ✓'}</button>
            </div>
          )}
        </div>
      </main>
    );
  }

  const now = new Date();
  let actCount = 0, expCount = 0, unpSum = 0, colSum = 0, totSum = 0, pendCount = 0, inactCount = 0;
  students.forEach((s) => {
    const d = daysLeft(s.exp);
    if (s.st === 'inactive') inactCount++;
    else if (s.st === 'temp') { unpSum += s.fee; pendCount++; totSum += s.fee; }
    else if (d < 0) { expCount++; unpSum += s.fee; totSum += s.fee; }
    else { actCount++; totSum += s.fee; }
    (s.paid || []).forEach((p) => {
      const pd = new Date(p.d);
      if (pd.getMonth() === now.getMonth() && pd.getFullYear() === now.getFullYear()) colSum += p.amt;
    });
  });
  const emBefore = Number(waCfg?.email_days_before ?? cfg?.emailAuto?.daysBefore ?? 2);
  const emAfter = Number(waCfg?.email_days_after ?? cfg?.emailAuto?.daysAfter ?? 2);
  const waBefore = Number(waCfg?.wa_days_before ?? cfg?.waAuto?.daysBefore ?? 2);
  const waAfter = Number(waCfg?.wa_days_after ?? cfg?.waAuto?.daysAfter ?? 2);

  const autoWaWindowList = students
    .filter((s) => s && s.st !== 'temp' && s.st !== 'inactive' && s.p && daysLeft(s.exp) >= -waAfter && daysLeft(s.exp) <= waBefore)
    .sort((a, b) => a.exp - b.exp);

  const autoEmailWindowList = students
    .filter((s) => s && s.st !== 'temp' && s.st !== 'inactive' && s.em && daysLeft(s.exp) >= -emAfter && daysLeft(s.exp) <= emBefore)
    .sort((a, b) => a.exp - b.exp);

  const sendAutoRemWa = (s) => {
    const d = daysLeft(s.exp);
    const expStr = new Date(s.exp).toLocaleDateString('en-IN');
    const msg = d < 0
      ? `Hello ${s.n}, aapki *${lib?.name || 'Library'}* (Seat ${s.seat || '-'}) ki membership *${-d} din pehle* (${expStr}) expire ho chuki hai. Kripya *${inr(s.fee)}* fee jama karke apna renewal kara lein.${lib?.upi ? `\nUPI ID: ${lib.upi}` : ''}`
      : `Hello ${s.n}, aapki *${lib?.name || 'Library'}* (Seat ${s.seat || '-'}) ki membership ${d === 0 ? '*aaj*' : d === 1 ? '*kal*' : '*2 din baad*'} (${expStr}) expire hone wali hai. Samay par seat banaye rakhne ke liye *${inr(s.fee)}* fee jama karke renewal kara lein.${lib?.upi ? `\nUPI ID: ${lib.upi}` : ''}`;
    const tag = `${s.id}_${new Date().toISOString().slice(0, 10)}`;
    const nextSent = { ...autoRemSent, [tag]: Date.now() };
    setAutoRemSent(nextSent);
    localStorage.setItem('lm_auto_rem_sent_v1', JSON.stringify(nextSent));
    window.open(`https://wa.me/${toWa91(s.p)}?text=${encodeURIComponent(msg)}`, '_blank');
  };

  const filteredStudents = students.slice().sort((a, b) => a.exp - b.exp).filter((s) => {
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
const renderDashboardCharts = () => {
  const list = Array.isArray(students) ? students : [];
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  // 1. Status-wise Students
  let regular = 0, expired = 0, remDue = 0, expiring = 0;
  let paidAmt = 0, unpaidAmt = 0;
  const shiftCounts = {};
  const feeByDate = {};

  list.forEach((s) => {
    const fee = Number(s.f ?? s.fee ?? 0) || 0;
    const paid = Number(s.p ?? s.paid ?? (s.st === 'paid' ? fee : 0)) || 0;
    const due = Math.max(0, fee - paid);
    paidAmt += paid;
    unpaidAmt += due;
    if (due > 0) remDue += 1;

    const expStr = s.exp || s.expiry || s.e || '';
    if (expStr) {
      const expDate = new Date(expStr);
      if (!isNaN(expDate)) {
        const diffDays = Math.ceil((expDate - today) / (1000 * 60 * 60 * 24));
        if (diffDays < 0) expired += 1;
        else if (diffDays <= 5) expiring += 1;
        else regular += 1;
      } else {
        regular += 1;
      }
    } else {
      regular += 1;
    }

    const shiftName = s.sh || s.shift || 'Full-day';
    shiftCounts[shiftName] = (shiftCounts[shiftName] || 0) + 1;

    const payDate = s.pd || s.date || s.doj || '';
    if (payDate && paid > 0) {
      const dKey = String(payDate).slice(0, 10);
      feeByDate[dKey] = (feeByDate[dKey] || 0) + paid;
    }
  });

  // Fee Collection Line Data (last 5 dates)
  const sortedDates = Object.keys(feeByDate).sort().slice(-5);
  const maxFee = Math.max(100, ...sortedDates.map((d) => feeByDate[d]));

  // Bar Chart Data
  const barData = [
    { label: 'Regular', val: regular },
    { label: 'Expired', val: expired },
    { label: 'Remaining Due', val: remDue },
    { label: 'Expiring', val: expiring },
  ];
  const maxBar = Math.max(5, ...barData.map((b) => b.val));

  // Shift-wise Doughnut Data
  const palette = ['#ff4d79', '#0ea5e9', '#c084fc', '#facc15', '#22c55e', '#fb923c', '#38bdf8', '#a855f7'];
  const shiftEntries = Object.entries(shiftCounts);
  const totalShifts = Math.max(1, shiftEntries.reduce((a, [, v]) => a + v, 0));
  let cumDeg = 0;
  const donutGradient = shiftEntries.length
    ? shiftEntries.map(([, val], i) => {
        const start = cumDeg;
        const deg = (val / totalShifts) * 360;
        cumDeg += deg;
        return `${palette[i % palette.length]} ${start.toFixed(1)}deg ${cumDeg.toFixed(1)}deg`;
      }).join(', ')
    : '#e2e8f0 0deg 360deg';

  // Paid vs Unpaid Pie Data
  const totalAmt = Math.max(1, paidAmt + unpaidAmt);
  const paidDeg = (paidAmt / totalAmt) * 360;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '14px', marginTop: '14px', marginBottom: '14px' }}>
      {/* 1. Fee collections (Line Chart) */}
      <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px' }}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '16px', marginBottom: '10px', color: '#0f172a' }}>Fee collections</div>
        {sortedDates.length === 0 ? (
          <div style={{ textAlign: 'center', color: '#64748b', fontSize: '13px', padding: '20px 0' }}>No fee records yet</div>
        ) : (
          <svg viewBox="0 0 320 150" style={{ width: '100%', height: 'auto' }}>
            {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
              const y = 115 - t * 90;
              return (
                <g key={i}>
                  <line x1="42" y1={y} x2="305" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                  <text x="36" y={y + 4} fontSize="9" fill="#64748b" textAnchor="end">{Math.round(maxFee * t)}</text>
                </g>
              );
            })}
            <polyline
              fill="none"
              stroke="#0ea5e9"
              strokeWidth="2.5"
              points={sortedDates.map((d, i) => {
                const x = sortedDates.length === 1 ? 170 : 50 + (i / (sortedDates.length - 1)) * 245;
                const y = 115 - (feeByDate[d] / maxFee) * 90;
                return `${x},${y}`;
              }).join(' ')}
            />
            {sortedDates.map((d, i) => {
              const x = sortedDates.length === 1 ? 170 : 50 + (i / (sortedDates.length - 1)) * 245;
              const y = 115 - (feeByDate[d] / maxFee) * 90;
              return (
                <g key={d}>
                  <circle cx={x} cy={y} r="4.5" fill="#0ea5e9" stroke="#fff" strokeWidth="1.5" />
                  <text x={x} y="135" fontSize="8.5" fill="#475569" textAnchor="middle">{d}</text>
                </g>
              );
            })}
          </svg>
        )}
      </div>

      {/* 2. Status-wise Students (Bar Chart) */}
      <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px' }}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '16px', marginBottom: '10px', color: '#0f172a' }}>Status-wise Students</div>
        <svg viewBox="0 0 320 155" style={{ width: '100%', height: 'auto' }}>
          {[0, 0.25, 0.5, 0.75, 1].map((t, i) => {
            const y = 115 - t * 90;
            return (
              <g key={i}>
                <line x1="30" y1={y} x2="305" y2={y} stroke="#e2e8f0" strokeWidth="1" />
                <text x="24" y={y + 4} fontSize="9" fill="#64748b" textAnchor="end">{Math.round(maxBar * t)}</text>
              </g>
            );
          })}
          {barData.map((b, i) => {
            const barW = 46;
            const x = 44 + i * 66;
            const h = (b.val / maxBar) * 90;
            const y = 115 - h;
            return (
              <g key={b.label}>
                <rect x={x} y={y} width={barW} height={Math.max(2, h)} rx="3" fill="#a5b4fc" stroke="#6366f1" strokeWidth="1.5" />
                <text x={x + barW / 2} y={Math.max(12, y - 4)} fontSize="9" fontWeight="700" fill="#334155" textAnchor="middle">{b.val}</text>
                <text x={x + barW / 2} y="135" fontSize="8.5" fill="#475569" textAnchor="middle">{b.label}</text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* 3. Shift-wise student (Doughnut Chart) */}
      <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px' }}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '16px', marginBottom: '10px', color: '#0f172a' }}>Shift-wise student</div>
        <div style={{ display: 'flex', flexWrap: 'wrap', justifyContent: 'center', gap: '8px 14px', marginBottom: '14px', fontSize: '12px' }}>
          {shiftEntries.map(([name, val], i) => (
            <div key={name} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
              <span style={{ width: '20px', height: '9px', borderRadius: '2px', background: palette[i % palette.length], display: 'inline-block' }} />
              <span style={{ color: '#334155' }}>{name} ({val})</span>
            </div>
          ))}
        </div>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ width: '150px', height: '150px', borderRadius: '50%', background: `conic-gradient(${donutGradient})`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            <div style={{ width: '74px', height: '74px', borderRadius: '50%', background: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
              <b style={{ fontSize: '18px', color: '#0f172a' }}>{list.length}</b>
              <span style={{ fontSize: '10px', color: '#64748b' }}>Total</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Paid vs Unpaid Fees (Pie Chart) */}
      <div className="card" style={{ background: '#ffffff', border: '1px solid #e2e8f0', borderRadius: '14px', padding: '14px' }}>
        <div style={{ textAlign: 'center', fontWeight: 700, fontSize: '16px', marginBottom: '10px', color: '#0f172a' }}>Paid vs Unpaid Fees</div>
        <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', marginBottom: '14px', fontSize: '12px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '20px', height: '9px', borderRadius: '2px', background: '#d946ef', display: 'inline-block' }} />
            <span style={{ color: '#334155' }}>Paid (₹{paidAmt})</span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <span style={{ width: '20px', height: '9px', borderRadius: '2px', background: '#facc15', display: 'inline-block' }} />
            <span style={{ color: '#334155' }}>Unpaid (₹{unpaidAmt})</span>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'center' }}>
          <div style={{ width: '160px', height: '160px', borderRadius: '50%', background: 'conic-gradient(#d946ef 0deg 180deg, #facc15 180deg 360deg)' }} />
        </div> 
      </div>
    </div>
  );
};
  const renderGoogleBackupWidget = (isMaster = false) => (
    <div className="card" style={{ borderLeft: '5px solid #2563eb', background: '#f8fafc' }}>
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
        <span className={`tag ${saBackupEmail ? 't-ok' : 't-warn'}`}>{saBackupEmail ? 'Connected ✓' : 'Not Connected'}</span>
      </div>

      <label style={{ marginTop: 10 }}>Backup Gmail ID *</label>
      <div style={{ display: 'flex', gap: 6 }}>
        <input type="email" placeholder="yourname@gmail.com" value={saBackupEmailInp} onChange={(e) => setSaBackupEmailInp(e.target.value)} style={{ margin: 0, flex: 1 }} />
        <button
          className="g"
          onClick={() => {
            const em = saBackupEmailInp.trim();
            if (!em || !em.includes('@')) { setSaBackupStatus('Please enter a valid Gmail address.'); return; }
            setSaBackupEmail(em);
            localStorage.setItem('lm_sa_backup_email', em);
            setSaBackupStatus(`Google Backup Account connected: ${em} ✓`);
          }}
        >
          Connect
        </button>
      </div>

      <div className="acts" style={{ marginTop: 10 }}>
        <button style={{ background: '#2563eb' }} onClick={() => sendGoogleBackupEmail(saBackupEmailInp || saBackupEmail, isMaster)}>
          📧 Send Backup to Gmail Now
        </button>
        <button
          style={{ background: '#0f172a' }}
          onClick={() => {
            const backupObj = isMaster
              ? { app: 'library-manager-saas-master', backupEmail: saBackupEmail || saBackupEmailInp, createdAt: Date.now(), libraries: saList, studentsMap: saAllStudentsMap }
              : { v: 1, app: 'library-manager', backupEmail: saBackupEmail || saBackupEmailInp, at: Date.now(), students, lib, cfg };
            const a = document.createElement('a');
            a.href = URL.createObjectURL(new Blob([JSON.stringify(backupObj, null, 2)], { type: 'application/json' }));
            a.download = isMaster ? `LibrarySaaS-GoogleBackup-${new Date().toISOString().slice(0, 10)}.json` : `library-google-backup-${new Date().toISOString().slice(0, 10)}.json`;
            a.click();
            setSaBackupStatus('Backup JSON downloaded ✓');
          }}
        >
          ⬇ Download Backup JSON
        </button>
      </div>

      <div style={{ borderTop: '1px dashed var(--bd)', marginTop: 12, paddingTop: 10 }}>
        <label style={{ margin: '0 0 6px', fontSize: 13 }}>📂 Server Down Failover — Load Backup JSON from Gmail / Google Drive into Dashboard:</label>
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
                  if (!Array.isArray(parsed.libraries)) throw new Error();
                  setSaList(parsed.libraries);
                  setSaAllStudentsMap(parsed.studentsMap || {});
                  setSaOfflineMode(true);
                  localStorage.setItem('lm_sa_google_failover_cache', JSON.stringify({ savedAt: parsed.createdAt || Date.now(), libraries: parsed.libraries, studentsMap: parsed.studentsMap || {} }));
                  setSaBackupStatus(`✓ Master Backup loaded (${parsed.libraries.length} libraries)!`);
                } else {
                  if (parsed.app !== 'library-manager' || !Array.isArray(parsed.students)) throw new Error();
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
              } catch { setSaBackupStatus('Invalid backup JSON file.'); }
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
                    await fetch(`${SB_URL}/rest/v1/saas_libraries`, { method: 'POST', headers: sbHeaders(), body: JSON.stringify(item) });
                    const stuArr = saAllStudentsMap[item.lib_id];
                    if (Array.isArray(stuArr)) {
                      await fetch(`${SB_URL}/rest/v1/saas_students`, {
                        method: 'POST', headers: sbHeaders(),
                        body: JSON.stringify({ lib_id: item.lib_id, lib_name: item.lib_name || 'Library', students_json: JSON.stringify(stuArr), students_count: stuArr.length, updated_at: Date.now() }),
                      });
                    }
                  }
                } else if (me) syncToCloud(me, students, lib, cfg);
                setSaOfflineMode(false);
                setSaBackupStatus('✓ Backup data synced back to Cloud Server!');
              } catch { setSaBackupStatus('Server still unreachable.'); }
            }}
          >
            ☁️ Sync Loaded Backup to Cloud Server
          </button>
        )}
      </div>
      {saBackupStatus && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600, margin: '8px 0 0' }}>{saBackupStatus}</p>}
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
            <span style={{ color: '#047857', display: 'block', margin: '6px 0 12px' }}>Use all Library Manager features free for 30 days (up to 50 seats).</span>
            <button className="full g" style={{ fontSize: 17, padding: 15 }} onClick={() => {
              putCfg({ ...cfg, sub: { plan: 'Free Trial (30 Days)', exp: Date.now() + 30 * D, seatsLimit: 50, trialUsed: true, manualLock: false } });
              setView(role === 'admin' ? 'dash' : 'list');
            }}>🚀 Start 30-Day Free Trial Now</button>
          </div>
        )}
        {!isTrialEligible && locked && (
          <div className="card" style={{ background: '#fee2e2', borderColor: '#fca5a5', color: '#991b1b' }}>
            <span className="tag t-bad">Service Locked · Trial / Plan Expired</span>
            <b style={{ fontSize: 20, marginTop: 8 }}>Subscription Expired</b>
          </div>
        )}
        {!isTrialEligible && !locked && (
          <div className="card">
            <span className="tag t-ok">Active</span>
            <b style={{ fontSize: 20 }}>{sb.plan}</b>
            <span>Expiring in <b>{dl} day(s)</b> · Valid till {new Date(sb.exp).toLocaleDateString('en-IN')}</span>
          </div>
        )}
        <div className="card">
          <b style={{ fontSize: 17 }}>Choose a Subscription Plan</b>
          <div style={{ marginTop: 10 }}>
            {SAAS_PLANS.map((p) => {
              const on = p.id === selPlan;
              return (
                <div key={p.id} onClick={() => setSelPlan(p.id)} style={{ border: `2px solid ${on ? 'var(--pr)' : 'var(--bd)'}`, background: on ? 'rgba(37,99,235,.07)' : 'var(--card)', borderRadius: 14, padding: 12, marginBottom: 8, cursor: 'pointer' }}>
                  <div className="row">
                    <div><b style={{ fontSize: 16, margin: 0 }}>{p.name}</b><span>{p.seats} · {p.days} days</span></div>
                    <div style={{ textAlign: 'right' }}><span className={`tag ${on ? 't-ok' : 't-warn'}`}>{p.badge}</span><b style={{ fontSize: 19, color: 'var(--pr)' }}>₹{p.price.toLocaleString('en-IN')}/-</b></div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
        <div className="card" style={{ textAlign: 'center' }}>
          <b style={{ fontSize: 17 }}>Pay ₹{pl.price.toLocaleString('en-IN')}/- ({pl.name})</b>
          <img src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(`upi://pay?pa=${VENDOR_UPI}&pn=SR%20Library%20Software&am=${pl.price}&cu=INR`)}`} alt="Vendor UPI QR" style={{ maxWidth: 220, width: '100%', borderRadius: 14, margin: '10px auto', display: 'block' }} />
          <b style={{ fontSize: 17 }}>{VENDOR_UPI}</b>
          <input value={utrInp} onChange={(e) => setUtrInp(e.target.value)} placeholder="Enter 12-digit UTR / Ref No *" />
          <button className="full" onClick={() => {
            if (!utrInp.trim()) { setStatusMsg('Please enter Transaction ID / UTR.'); return; }
            window.open(`https://wa.me/${VENDOR_WHATSAPP}?text=${encodeURIComponent(`Hello, I paid ₹${pl.price} for *Library Manager Software* (${pl.name}).\nLibrary: ${lib?.name || ''}\nMobile: ${lib?.mob || me?.mobile}\nUTR: ${utrInp}`)}`, '_blank');
            setStatusMsg('Activation request sent on WhatsApp ✓');
          }}>Submit Payment &amp; Send on WhatsApp</button>
          <div style={{ borderTop: '1px dashed var(--bd)', margin: '14px 0 10px', paddingTop: 12, textAlign: 'left' }}>
            <label>Already Paid? Enter Activation Key</label>
            <div style={{ display: 'flex', gap: 6 }}>
              <input value={actCodeInp} onChange={(e) => setActCodeInp(e.target.value.toUpperCase())} placeholder="SR-365-XXXXXX" style={{ margin: 0, flex: 1 }} />
              <button className="g" onClick={() => {
                const mob = lib?.mob || me?.mobile || '';
                let validDays = 0, planName = '', sLim = 50;
                if (actCodeInp === makeActCode(mob, 30)) { validDays = 30; planName = 'Monthly Plan'; }
                else if (actCodeInp === makeActCode(mob, 365)) { validDays = 365; planName = '1 Year Plan (Up to 50 Seats)'; }
                else if (actCodeInp === makeActCode(mob, 366)) { validDays = 365; planName = '1 Year Unlimited Plan (100+ Seats)'; sLim = 999; }
                if (!validDays) { setStatusMsg('Invalid Activation Key.'); return; }
                putCfg({ ...cfg, sub: { plan: planName, exp: Math.max(cfg.sub?.exp || 0, Date.now()) + validDays * D, seatsLimit: sLim, trialUsed: true, manualLock: false } });
                setStatusMsg('Subscription Activated ✓');
                setView(role === 'admin' ? 'dash' : 'list');
              }}>Activate</button>
            </div>
          </div>
          {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600 }}>{statusMsg}</p>}
        </div>
      </>
    );
  };

  const MenuItem = ({ title, desc, onClick, color = '#7c3aed', badge, crown }) => (
    <div className="card" style={{ borderLeft: `5px solid ${color}`, cursor: 'pointer' }} onClick={onClick}>
      <b style={{ fontSize: 17, margin: 0 }}>
        {title} {crown && <span style={{ fontSize: 14 }}>👑</span>} {badge}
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
          {lib?.logo ? <img src={lib.logo} alt="Logo" style={{ width: 40, height: 40, borderRadius: '50%', objectFit: 'cover' }} /> : <span style={{ fontSize: 24 }}>📚</span>}
          <div>
            <span>{(lib ? lib.name : 'Library Manager') + (role === 'mgr' ? ' (Manager)' : '')}</span>
            <small>{now.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}</small>
          </div>
        </div>
        {me && <button onClick={logout} style={{ background: '#dc2626', padding: '8px 12px' }}>Sign out</button>}
      </header>

      <main>
        {/* 1. AUTH SCREEN */}
        {(!me || view === 'auth') && (
          <div className="card">
            <b style={{ fontSize: 20 }}>{isForgot ? 'Reset Password / PIN' : isSignup ? 'Create library account' : 'Sign in'}</b>
            <span>{isForgot ? 'Verify your registered mobile number & library name.' : 'Every library has its own account and its own separate data.'}</span>
            {isForgot ? (
              <div style={{ marginTop: 10 }}>
                <label>Registered Mobile number *</label><input type="tel" maxLength={10} value={fgForm.mob} onChange={(e) => setFgForm({ ...fgForm, mob: e.target.value })} />
                <label>Library Name *</label><input value={fgForm.libName} onChange={(e) => setFgForm({ ...fgForm, libName: e.target.value })} />
                <label>New Password * (min 6 chars)</label><input type="password" value={fgForm.newPw} onChange={(e) => setFgForm({ ...fgForm, newPw: e.target.value })} />
                <button className="full g" onClick={() => {
                  const m = clean10(fgForm.mob);
                  const u = acc.users.find((x) => x.mobile === m);
                  if (!u || u.role === 'manager') { setAuthErr('Account not found or Manager PIN must be reset by Owner.'); return; }
                  const libObj = acc.libs.find((l) => l.id === u.libId);
                  if (!libObj || libObj.name.trim().toLowerCase() !== fgForm.libName.trim().toLowerCase() || fgForm.newPw.length < 6) { setAuthErr('Invalid Library Name or short password.'); return; }
                  saveAcc({ ...acc, users: acc.users.map((x) => (x.id === u.id ? { ...x, pw: fgForm.newPw } : x)) });
                  setAuthErr(''); setIsForgot(false); alert('Password reset successful ✓');
                }}>Update New Password ✓</button>
              </div>
            ) : !isSignup ? (
              <div style={{ marginTop: 10 }}>
                <label>Mobile number</label><input type="tel" maxLength={10} value={authForm.lmb} onChange={(e) => setAuthForm({ ...authForm, lmb: e.target.value })} />
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <label style={{ margin: 0 }}>Password / PIN</label>
                  <button type="button" style={{ background: 'none', color: 'var(--pr)', fontSize: 13, fontWeight: 600, padding: '2px 0' }} onClick={() => { setIsForgot(true); setAuthErr(''); }}>Forgot Password / PIN?</button>
                </div>
                <input type="password" value={authForm.lpw} onChange={(e) => setAuthForm({ ...authForm, lpw: e.target.value })} />
                <button className="full" onClick={handleLogin}>Sign in</button>
              </div>
            ) : (
              <div style={{ marginTop: 10 }}>
                <label>Library name *</label><input value={authForm.sn} onChange={(e) => setAuthForm({ ...authForm, sn: e.target.value })} />
                <label>Owner name</label><input value={authForm.so} onChange={(e) => setAuthForm({ ...authForm, so: e.target.value })} />
                <label>Mobile number *</label><input type="tel" maxLength={10} value={authForm.sm} onChange={(e) => setAuthForm({ ...authForm, sm: e.target.value })} />
                <label>Library address *</label><input value={authForm.sa} onChange={(e) => setAuthForm({ ...authForm, sa: e.target.value })} />
                <label>Password * (min 6 chars)</label><input type="password" value={authForm.sp} onChange={(e) => setAuthForm({ ...authForm, sp: e.target.value })} />
                <button className="full" onClick={handleSignup}>Create library account</button>
              </div>
            )}
            {authErr && <p style={{ color: 'var(--bad)', fontWeight: 600 }}>{authErr}</p>}
            <button style={{ background: 'none', color: 'var(--pr)', padding: '8px 0' }} onClick={() => { if (isForgot) setIsForgot(false); else setIsSignup(!isSignup); setAuthErr(''); }}>
              {isForgot ? '‹ Back to Sign in' : isSignup ? 'I already have an account' : 'Create a new library account'}
            </button>
            <div style={{ borderTop: '1px dashed var(--bd)', marginTop: 10, paddingTop: 8, textAlign: 'right' }}>
              <button style={{ background: 'none', color: 'var(--mu)', fontSize: 12, padding: '4px 0' }} onClick={() => {
                const pin = prompt('Enter Super Admin Master PIN:');
                if (pin === saPin) { setView('super'); loadSuperAdminList(); } else if (pin !== null) alert('Wrong Master PIN!');
              }}>🔐 Software Owner / Super Admin</button>
            </div>
          </div>
        )}

        {/* 2. LOCK SCREEN */}
        {me && view === 'lock' && renderSubscriptionBox(true)}

        {/* 3. DASHBOARD VIEW */}
        {me && view === 'dash' && role === 'admin' && (
          <>
            {saOfflineMode && (
              <div className="card" style={{ background: '#fff7ed', border: '2px solid #f97316', color: '#9a3412' }}>
                <span className="tag t-warn">⚠️ Server Unreachable · Google Backup Failover Mode</span>
                <b style={{ fontSize: 16, marginTop: 6, color: '#7c2d12' }}>Showing Offline / Google Backup Data in Dashboard</b>
              </div>
            )}

            {/* GOOGLE BACKUP ACCOUNT CARD DIRECTLY VISIBLE IN DASHBOARD */}
<button
  className="full"
  onClick={() => setShowBackup(!showBackup)}
  style={{
    background: '#2563eb',
    color: '#fff',
    marginBottom: '12px',
    borderRadius: '12px',
    padding: '12px',
    fontWeight: 'bold',
    cursor: 'pointer'
  }}
>
  {showBackup ? '▲ Close Google Backup Account' : '☁️ Google Backup Account Connect'}
</button>
{showBackup && renderGoogleBackupWidget(false)}

            {/* AUTO EMAIL & WHATSAPP RENEWAL REMINDERS */}
<div className="card" style={{ borderLeft: '5px solid #7c3aed', padding: '10px 14px', marginBottom: 10 }}>
        <div
          className="row"
          style={{ alignItems: 'center', cursor: 'pointer' }}
          onClick={() => setShowEmailList((p) => !p)}
        >
          <div>
           <b style={{ fontSize: 14, margin: 0, color: '#5b21b6', lineHeight: 1.2 }}>Auto Email Renewal Reminder (Resend)</b>
           <span style={{ display: 'block', marginTop: 1, fontSize: 12, lineHeight: 1.25 }}>
             Window: <b>-{emAfter} to +{emBefore}d</b> · Due: <b>{autoEmailWindowList.length}</b>
            </span>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <label
              style={{ display: 'flex', alignItems: 'center', gap: 4, margin: 0, fontSize: 12, fontWeight: 700 }}
              onClick={(e) => e.stopPropagation()}
            >
              <input
                type="checkbox"
                style={{ width: 'auto', margin: 0 }}
                checked={cfg?.emailAuto?.autoRenewalRem !== false}
                onChange={(e) => putCfg({ ...cfg, emailAuto: { ...(cfg?.emailAuto || {}), autoRenewalRem: e.target.checked } })}
              />
              Auto ON
            </label>
            <button
              type="button"
              style={{
                padding: '5px 12px',
                fontSize: 12,
                fontWeight: 700,
                borderRadius: 999,
                border: 'none',
                background: '#2563eb',
                color: '#fff',
                cursor: 'pointer',
              }}
              onClick={(e) => {
                e.stopPropagation();
                setShowEmailList((p) => !p);
              }}
            >
              {showEmailList ? 'Hide List' : 'Open List'}
            </button>
          </div>
        </div>
        {showEmailList && (
          <>
            {mailStatus && <p style={{ fontSize: 12, color: 'var(--ok)', fontWeight: 600, margin: '6px 0 0' }}>{mailStatus}</p>}
            {autoEmailWindowList.map((s) => (
              <div key={s.id} style={{ borderTop: '1px dashed var(--bd)', padding: '8px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 13 }}><b>{s.n}</b> · {s.em}<br /><span style={{ color: 'var(--mu)' }}>Seat {s.seat || '-'} · Exp: {new Date(s.exp).toLocaleDateString()}</span></div>
                <button style={{ padding: '5px 10px', fontSize: 12, background: '#7c3aed' }} onClick={() => sendRenewalReminderEmail(s, false)}>Send Mail</button>
              </div>
            ))}
          </>
        )}
      </div>
         <div className="card" style={{ borderLeft: '5px solid #25a244' }}>
        <div
          className="row"
          style={{ alignItems: 'center', cursor: 'pointer' }}
          onClick={() => setShowWaList((p) => !p)}
        >
          <div>
           <b style={{ fontSize: 16, margin: 0, color: '#15803d' }}>Auto WhatsApp Renewal Reminder (-{waAfter} to +{waBefore}d)</b>
            <span style={{ display: 'block', marginTop: 2 }}>WA Due: <b>{autoWaWindowList.length}</b></span>
          </div>
          <button
            type="button"
            style={{
              padding: '5px 12px',
              fontSize: 12,
              fontWeight: 700,
              borderRadius: 999,
              border: 'none',
              background: '#16a34a',
              color: '#fff',
              cursor: 'pointer',
            }}
            onClick={(e) => {
              e.stopPropagation();
              setShowWaList((p) => !p);
            }}
          >
            {showWaList ? 'Hide List' : 'Open List'}
          </button>
        </div>

        {showWaList && (
          <>
            {autoWaWindowList.map((s) => (
              <div key={s.id} style={{ borderTop: '1px dashed var(--bd)', padding: '8px 0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <div style={{ fontSize: 13 }}><b>{s.n}</b> · {s.ph}<br /><span style={{ color: 'var(--mu)' }}>Seat {s.seat || '-'} · {inr(s.fee)}</span></div>
                <button style={{ padding: '5px 10px', fontSize: 12, background: '#25a244' }} onClick={() => sendAutoRemWa(s)}>Send WA</button>
              </div>
            ))}
          </>
        )}
      </div>  

            <div className="card" style={{ background: '#fef3c7', color: '#78350f' }}>
              <span style={{ color: '#92400e' }}>Expected earning this month</span>
              <b>{inr(totSum)}</b>
            </div>

<div className="grid">
              <div className="card" style={{ cursor: 'pointer', background: '#e0f2fe', border: '1.5px solid #7dd3fc' }} onClick={() => { setFilterF('all'); setView('list'); }}><span>Total Students ›</span><b>{students.length - pendCount - inactCount}</b></div>
              <div className="card" style={{ cursor: 'pointer', background: '#dcfce7', border: '1.5px solid #86efac' }} onClick={() => { setFilterF('act'); setView('list'); }}><span>Active ›</span><b style={{ color: 'var(--ok)' }}>{actCount}</b></div>
              <div className="card" style={{ cursor: 'pointer', background: '#fee2e2', border: '1.5px solid #fca5a5' }} onClick={() => { setFilterF('exp'); setView('list'); }}><span>Expired ›</span><b style={{ color: 'var(--bad)' }}>{expCount}</b></div>
              <div className="card" style={{ cursor: 'pointer', background: '#f1f5f9', border: '1.5px solid #cbd5e1' }} onClick={() => { setFilterF('inact'); setView('list'); }}><span>Inactive ›</span><b style={{ color: '#64748b' }}>{inactCount}</b></div>
            </div>

            <div className="grid">
              <div className="card" style={{ cursor: 'pointer', background: '#ffedd5', border: '1.5px solid #fdba74' }} onClick={() => { setFilterF('unp'); setView('list'); }}><span>Unpaid Fees ›</span><b>{inr(unpSum)}</b></div>
              <div className="card" style={{ cursor: 'pointer', background: '#ccfbf1', border: '1.5px solid #5eead4' }} onClick={() => { setSubTab('trial'); setView('sub'); }}><span>On Trial ›</span><b style={{ color: '#2563eb' }}>{(cfg.tr || []).filter((t) => t.end >= Date.now()).length}</b></div>
              <div className="card"style={{ cursor: 'pointer', background: '#f3e8ff', border: '1.5px solid #d8b4fe' }}onClick={() => { setSubTab('enq'); setView('sub'); }}><span>Enquiry ›</span><b style={{ color: '#9333ea' }}>{(cfg.en || []).length}</b></div>
              <div className="card" style={{ cursor: 'pointer', background: '#fef3c7', border: '1.5px solid #fcd34d' }} onClick={() => { setSubTab('req'); setView('sub'); }}><span>Pending Verify ›</span><b style={{ color: '#d97706' }}>{pendCount}</b></div>
            </div>

            <div className="card" style={{ background: '#dcfce7', border: '1.5px solid #86efac' }}><span>Collected this month</span><b style={{ color: 'var(--ok)' }}>{inr(colSum)}</b></div>
       
     
            <button className="full" onClick={() => setView('add')}>+ New Student</button>
            <button className="full" style={{ background: '#a65a66', marginTop: 8 }} onClick={() => setView('setup')}>⚙ Library Details</button>
            {renderDashboardCharts()}
          </>
        )}

        {/* 4. STUDENTS LIST VIEW */}
        {me && view === 'list' && (
          <>
            <input placeholder="Search name or phone.." value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
            <select value={filterF} onChange={(e) => setFilterF(e.target.value)}>
              <option value="all">All students</option><option value="act">Active</option><option value="inact">Inactive</option><option value="exp">Expired</option><option value="soon">Expiring soon</option><option value="temp">Pending verification</option><option value="unp">Unpaid</option>
            </select>
            {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600 }}>{statusMsg}</p>}
            <button style={{ background: '#0284c7', marginBottom: 10, fontSize: 13, padding: '8px 12px' }} onClick={restoreStudentsFromCloud}>☁ Sync / Restore Students from Cloud DB</button>
            {filteredStudents.map((s) => {
              const d = daysLeft(s.exp);
              const isInactive = s.st === 'inactive';
              return (
                <div key={s.id} className="card" style={{ opacity: isInactive ? 0.78 : 1 }}>
                  <div className="row" style={{ cursor: 'pointer' }} onClick={() => { setSpId(s.id); setView('sp'); }}>
                    <div>
                      {s.ph && <img className="av" src={s.ph} alt="" />}
                      <b style={{ fontSize: 17 }}>{s.n}</b>
                      <span>ID {s.sid || '-'} · Seat {s.seat || '-'} · {s.s}<br />📞 {s.p}</span>
                    </div>
                    <div style={{ textAlign: 'right' }}>
                      <span className={`tag ${isInactive ? '' : s.st === 'temp' ? 't-warn' : d < 0 ? 't-bad' : 't-ok'}`}>
                        {isInactive ? 'Inactive' : s.st === 'temp' ? 'Pending' : d < 0 ? `Expired ${-d}d` : `${d}d left`}
                      </span>
                      <br /><b style={{ fontSize: 16 }}>{inr(s.fee)}</b>
                    </div>
                  </div>
                  <div className="acts">
                    <button onClick={() => { setSpId(s.id); setView('sp'); }}>Profile</button>
                    <button style={{ background: isInactive ? '#16a34a' : '#64748b' }} onClick={() => toggleStudentActive(s)}>{isInactive ? 'Activate ✓' : 'Deactive'}</button>
                    {s.st === 'temp' ? (
                      <button onClick={() => { setPayId(s.id); setIcMode(false); setView('pay'); }}>Collect Payment</button>
                    ) : !isInactive ? (
                      <>
                        <button className="g" onClick={() => putStudents(students.map((x) => (x.id === s.id ? { ...x, exp: Math.max(x.exp, Date.now()) + 30 * D, paid: [...(x.paid || []), { d: Date.now(), amt: x.fee, mode: 'Cash' }] } : x)))}>Mark Paid ✓</button>
                        <button onClick={() => { setPayId(s.id); setIcMode(false); setView('pay'); }}>Receipt</button>
                      </>
                    ) : null}
                    <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/${toWa91(s.p)}?text=${encodeURIComponent(`Hello ${s.n}, your library fee of ${inr(s.fee)} is due.`)}`}>WhatsApp</a>
                    <button onClick={() => { setPayId(s.id); setIcMode(true); setView('pay'); }}>ID Card</button>
                    <button onClick={() => setOpenDetails({ ...openDetails, [s.id]: !openDetails[s.id] })}>Details</button>
                    <button className="o" onClick={() => {
                      if (pendDel === s.id) { putStudents(students.filter((x) => x.id !== s.id)); setPendDel(null); }
                      else { setPendDel(s.id); setTimeout(() => setPendDel(null), 3000); }
                    }}>{pendDel === s.id ? 'Sure?' : 'Delete'}</button>
                  </div>
                  {openDetails[s.id] && (
                    <div style={{ marginTop: 10, fontSize: 13, color: 'var(--mu)' }}>
                      Address: {s.a || '-'} · Parent: {s.par || '-'} {s.parp || ''} · DOB: {s.dob || '-'} · ID: {s.idt || '-'} · Valid till: {new Date(s.exp).toLocaleDateString('en-IN')}
                    </div>
                  )}
                </div>
              );
            })}
          </>
        )}

        {/* 5. ADD NEW STUDENT (COMPLETE ORIGINAL FORM WITH PHOTO & ID FRONT/BACK) */}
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
            {role === 'admin' && (
              <>
                <SectionHeading title="ACCOUNT" color="#5b21b6" />
                <MenuItem title="Profile" desc="Library Name, Mobile No, UPI" color="#7c3aed" onClick={() => setView('setup')} />
                <MenuItem
  title="Settings"
  desc="Registration, Locker, Late Fee, Templates & More"
  color="#059669"
  onClick={() => setView('settings')}
/>
                <MenuItem
                  title="Subscription"
                  badge={<span className={`tag ${daysLeft(cfg.sub?.exp || 0) >= 0 ? 't-ok' : 't-bad'}`}>{daysLeft(cfg.sub?.exp || 0) >= 0 ? 'Active' : 'Expired'}</span>}
                  desc={daysLeft(cfg.sub?.exp || 0) >= 0 ? `Expiring in ${daysLeft(cfg.sub.exp)} days` : 'Renew now'}
                  color="#f59e0b"
                  onClick={() => { setSubTab('subs'); setView('sub'); }}
                />
                <MenuItem
                  title="Google Backup & Restore"
                  desc={saBackupEmail ? `Connected: ${saBackupEmail}` : 'Connect Gmail backup & download/restore JSON'}
                  color="#2563eb"
                  onClick={() => setView('bk')}
                />
            
    </>
  )}
  

            <SectionHeading title="LIBRARY SETUP" color="#ea580c" />
            <MenuItem title="Shifts" desc="Manage time slots for students" color="#3b82f6" onClick={() => { setSubTab('shift'); setView('sub'); }} />
            <MenuItem title="Lockers" crown desc="Manage lockers for students" color="#475569" onClick={() => { setSubTab('lock'); setView('sub'); }} />
            <MenuItem title="Packages" crown desc="Manage packages for students" color="#f97316" onClick={() => { setSubTab('pk'); setView('sub'); }} />
            {role === 'admin' && (
              <MenuItem title="Managers" crown desc="Manage receptionists or managers" color="#9333ea" onClick={() => { setSubTab('mgr'); setView('sub'); }} />
            )}
            <MenuItem title="LoggedIn Devices" crown desc="Manage logged in devices" color="#64748b" onClick={() => { setSubTab('dev'); setView('sub'); }} />

            <SectionHeading title="STUDENT MANAGEMENT" color="#15803d" />
            {role === 'admin' && (
              <MenuItem
                title="Admission Requests (Verification)"
                desc={`${students.filter((s) => s.st === 'temp').length} waiting for verification`}
                color="#dc2626"
                onClick={() => { setSubTab('req'); setView('sub'); }}
              />
            )}
            <MenuItem title="Daily Attendance" crown desc="Manage daily student attendance" color="#16a34a" onClick={() => { setSubTab('att'); setView('sub'); }} />
            <MenuItem title="Students Icard" crown desc="Download student ID cards" color="#2563eb" onClick={() => setView('list')} />
            <MenuItem title="Trial Booking QR" crown desc="Student trial booking QR" color="#0284c7" onClick={() => { setSubTab('trialqr'); setView('sub'); }} />
            <MenuItem title="Admission & Booking QR" crown desc="Student admission & booking QR" color="#0d9488" onClick={() => { setSubTab('qr'); setView('sub'); }} />
            <MenuItem title="Attendance QR" crown desc="Student attendance QR" color="#16a34a" onClick={() => { setSubTab('attqr'); setView('sub'); }} />
            <MenuItem title="Daily Newspaper & E-Books" crown desc="Send daily newspaper to all students at once or individually" color="#7c3aed" onClick={() => { setSubTab('eb'); setView('sub'); }} />
            <MenuItem title="Trial Students" desc="Register 1 to 15 day trials" color="#f59e0b" onClick={() => { setSubTab('trial'); setView('sub'); }} />
            <MenuItem title="Enquiry Students" desc={`${(cfg.en || []).length} enquiries`} color="#9333ea" onClick={() => { setSubTab('enq'); setView('sub'); }} />
            <MenuItem title="Seat Map" crown desc="Visual seat occupancy map" color="#0ea5e9" onClick={() => { setSubTab('seat'); setView('sub'); }} />
            <SectionHeading title="PAYMENTS & EXPENSES" color="#dc2626" />
            <MenuItem title="Library Expenses" desc="Track and manage expenses" color="#ef4444" onClick={() => { setSubTab('exp'); setView('sub'); }} />
            <MenuItem title="Payment QR" desc="Library payment QR" color="#16a34a" onClick={() => { setSubTab('payqr'); setView('sub'); }} />

            <SectionHeading title="APP SETTINGS" color="#475569" />
      
            <MenuItem title="Contact Us / Support" desc={`${SUPPORT_MOB} · ${SUPPORT_EMAIL}`} color="#0284c7" onClick={() => { setSubTab('sup'); setView('sub'); }} />
            {me.mobile === SUPER_ADMIN_MOB && (
              <MenuItem title="Super Admin Master Panel" desc="Manage all client libraries, trials & Master Backup" color="#111827" onClick={() => { setView('super'); loadSuperAdminList(); }} />
            )}
          </>
        )}

        {/* 7. ALL SUB-VIEWS */}
        {me && view === 'sub' && (
          <>
            <button style={{ background: '#a65a66', marginBottom: 10 }} onClick={() => setView('acc')}>‹ Account</button>
            {subTab === 'subs' && role === 'admin' && renderSubscriptionBox(false)}

            {subTab === 'shift' && (
              <>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Shifts</b>
                  {cfg.sh.map((x, i) => (
                    <div key={x.n} className="row" style={{ alignItems: 'center', borderBottom: '1px dashed var(--bd)', padding: '8px 0' }}>
                      <span>{x.n}</span>
                      <span style={{ display: 'flex', gap: 6 }}>
                        <input style={{ width: 85, margin: 0 }} type="number" value={x.f} onChange={(e) => { const nextSh = [...cfg.sh]; nextSh[i].f = +e.target.value || 0; putCfg({ ...cfg, sh: nextSh }); }} />
                        {cfg.sh.length > 1 && <button className="o" onClick={() => putCfg({ ...cfg, sh: cfg.sh.filter((_, idx) => idx !== i) })}>X</button>}
                      </span>
                    </div>
                  ))}
                </div>
                <div className="card">
                  <b style={{ fontSize: 17 }}>Add Shift</b>
                  <input id="new_sh_n" placeholder="Shift Name" /><input id="new_sh_f" type="number" placeholder="Fee ₹" />
                  <button className="full" onClick={() => {
                    const n = document.getElementById('new_sh_n').value.trim(); const f = +document.getElementById('new_sh_f').value;
                    if (n && f) putCfg({ ...cfg, sh: [...cfg.sh, { n, f }] });
                  }}>Add Shift</button>
                </div>
              </>
            )}

            {subTab === 'lock' && (
              <div className="card">
                <b style={{ fontSize: 17 }}>Lockers ({(cfg.lk || []).length})</b>
                <div style={{ display: 'flex', gap: 8 }}>
                  <input id="lkf" type="number" placeholder="From (1)" /><input id="lkt" type="number" placeholder="To (20)" />
                </div>
                <button className="full" onClick={() => {
                  const a = +document.getElementById('lkf').value; const z = +document.getElementById('lkt').value;
                  if (!a || !z || z < a) return;
                  const nextLk = [...(cfg.lk || [])];
                  for (let n = a; n <= z; n++) if (!nextLk.some((l) => l.no === String(n))) nextLk.push({ no: String(n), sid: 0 });
                  putCfg({ ...cfg, lk: nextLk });
                }}>Generate Lockers</button>
              </div>
            )}

            {subTab === 'pk' && (
              <div className="card">
                <b style={{ fontSize: 17 }}>Packages ({(cfg.pk || []).length})</b>
                <input id="pkn" placeholder="Package Name" /><input id="pkm" type="number" placeholder="Months" /><input id="pkf" type="number" placeholder="Fee ₹" />
                <button className="full" onClick={() => {
                  const n = document.getElementById('pkn').value.trim(); const m = +document.getElementById('pkm').value; const f = +document.getElementById('pkf').value;
                  if (n && m && f) putCfg({ ...cfg, pk: [...(cfg.pk || []), { n, m, f }] });
                }}>Add Package</button>
              </div>
            )}

            {subTab === 'mgr' && role === 'admin' && (
              <div className="card">
                <b style={{ fontSize: 17 }}>Managers: {(cfg.mg || []).length}/3</b>
                {(cfg.mg || []).map((m, i) => (
                  <div key={i} className="row" style={{ padding: '6px 0' }}>
                    <span>{m.n} ({m.p} · PIN {m.pin})</span>
                    <button className="o" onClick={() => { saveAcc({ ...acc, users: acc.users.filter((u) => !(u.libId === me.libId && u.mobile === m.p)) }); putCfg({ ...cfg, mg: cfg.mg.filter((_, idx) => idx !== i) }); }}>X</button>
                  </div>
                ))}
                {(cfg.mg || []).length < 3 && (
                  <>
                    <input id="mn" placeholder="Manager Name" /><input id="mp" type="tel" maxLength={10} placeholder="Mobile" /><input id="mk" type="tel" maxLength={4} placeholder="4-digit PIN" />
                    <button className="full" onClick={() => {
                      const n = document.getElementById('mn').value.trim(); const p = clean10(document.getElementById('mp').value); const k = document.getElementById('mk').value.trim();
                      if (n && p.length === 10 && k.length === 4) {
                        saveAcc({ ...acc, users: [...acc.users, { id: 'U' + Date.now(), libId: me.libId, role: 'manager', name: n, mobile: p, pw: k }] });
                        putCfg({ ...cfg, mg: [...(cfg.mg || []), { n, p, pin: k }] });
                      }
                    }}>Add Manager</button>
                  </>
                )}
              </div>
            )}

            {subTab === 'exp' && (
              <div className="card">
                <b style={{ fontSize: 17 }}>Library Expenses</b>
                <input id="et" placeholder="Title (Electricity, Rent)" /><input id="ea" type="number" placeholder="Amount ₹" />
                <button className="full" onClick={() => {
                  const t = document.getElementById('et').value.trim(); const a = +document.getElementById('ea').value;
                  if (t && a) putCfg({ ...cfg, ex: [...(cfg.ex || []), { id: Date.now(), t, a, d: Date.now() }] });
                }}>Add Expense</button>
                {(cfg.ex || []).map((e) => <div key={e.id} className="row" style={{ padding: '6px 0' }}><span>{e.t}</span><b>{inr(e.a)}</b></div>)}
              </div>
            )}

            {subTab === 'dev' && (
              <div className="card">
                <b style={{ fontSize: 17 }}>LoggedIn Devices ({(cfg.devs || []).length})</b>
                {(cfg.devs || []).map((d) => <div key={d.sid} style={{ padding: '6px 0' }}><b>{d.label}</b> — {d.name} ({d.mobile})</div>)}
              </div>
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
                          onClick={() => {const baseFee = Number(s.baseFee ?? s.fee ?? 0);
const extraAmt = Number(s.extraFee ?? s.extra ?? s.admissionFee ?? 0) + Number(s.lockerFee ?? 0);
const discAmt = Number(s.discount ?? 0);
const finalAmt = Math.max(0, baseFee + extraAmt - discAmt);
                            
                            const updated = {
                              ...s,
                              st: 'ok',
        paid: [...(s.paid || []), { d: Date.now(), amt: finalAmt, baseFee, fee: baseFee, extra: extraAmt, extraReason: s.extraReason || 'Admission / Extra Fee', discount: discAmt, mode: s.payMode || s.rcv?.mode || 'Cash' }],
          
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
        <div className="card">
          <b style={{ fontSize: 17 }}>Trial Students ({(cfg.tr || []).length})</b>
          <input id="tn" placeholder="Name" />
          <input id="tp" type="tel" maxLength={10} placeholder="Mobile" />
          <input id="te" type="email" placeholder="Email ID" />
          <input id="td" type="date" defaultValue={new Date().toISOString().slice(0, 10)} />
          <button
            className="full"
            onClick={() => {
              const n = document.getElementById('tn').value.trim();
              const p = clean10(document.getElementById('tp').value);
              const email = (document.getElementById('te')?.value || '').trim();
              const date = document.getElementById('td')?.value || new Date().toISOString().slice(0, 10);
              const td = cfg.defaultTrialDays || 3;
              if (n && p.length === 10) {
                putCfg({
                  ...cfg,
                  tr: [
                    ...(cfg.tr || []),
                    { id: Date.now(), n, p, email, date, s: cfg.sh?.[0]?.n || '', days: td },
                  ],
                });
                document.getElementById('tn').value = '';
                document.getElementById('tp').value = '';
                if (document.getElementById('te')) document.getElementById('te').value = '';
              }
            }}
          >
            Register {cfg.defaultTrialDays || 1}-Day Trial
          </button>

         {(cfg.tr || []).length > 0 && (
            <div style={{ marginTop: 14, borderTop: '1px solid #e2e8f0', paddingTop: 10 }}>
              {(cfg.tr || []).map((t, i) => {
                const name = t.n || t.name || '-';
                const phone = t.p || t.mobile || '-';
                const email = (t.email || '').trim();
                const date = t.date || t.startDate || '-';
                const subject = encodeURIComponent(`1-Day Trial - ${lib?.name || 'S R Library Self Study Centre'}`);
                const body = encodeURIComponent(
                  `Namaste ${name},\n\nYour trial starts on ${date} at ${lib?.name || 'S R Library Self Study Centre'}.\n\nRegards,\n${lib?.name || 'Management'}`
                );
                return (
                  <div
                    key={t.id || i}
                    style={{
                      padding: '10px 0',
                      borderBottom: '1px dashed #cbd5e1',
                      fontSize: 13,
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'flex-start',
                      gap: 8,
                    }}
                  >
                    <div>
                      <div><b>{name}</b></div>
                      <div>📞 {phone}</div>
                      <div>✉️ {email || '-'}</div>
                      <div>📅 {date}</div>
                    </div>
                    <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
                      {email ? (
                        <a
                          href={`mailto:${email}?subject=${subject}&body=${body}`}
                          style={{
                            background: '#2563eb',
                            color: '#fff',
                            padding: '6px 10px',
                            borderRadius: 6,
                            textDecoration: 'none',
                            fontSize: 12,
                            fontWeight: 600,
                          }}
                        >
                          ✉️ Mail
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => alert('Is student ki Email ID nahi dali gayi hai.')}
                          style={{ background: '#94a3b8', color: '#fff', padding: '6px 10px', borderRadius: 6, border: 0, fontSize: 12 }}
                        >
                          ✉️ Mail
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          if (!window.confirm(`${name} ko trial list se delete karein?`)) return;
                          putCfg({
                            ...cfg,
                            tr: (cfg.tr || []).filter((x, idx) =>
                              t.id ? x.id !== t.id : idx !== i
                            ),
                          });
                        }}
                        style={{ background: '#dc2626', color: '#fff', padding: '6px 10px', borderRadius: 6, border: 0, fontSize: 12 }}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

            {subTab === 'enq' && (
              <div className="card">
                <b style={{ fontSize: 17 }}>Enquiry Students ({(cfg.en || []).length})</b>
                <input id="en1" placeholder="Name" /><input id="en2" type="tel" maxLength={10} placeholder="Mobile" />
                <button className="full" onClick={() => {
                  const n = document.getElementById('en1').value.trim(); const p = clean10(document.getElementById('en2').value);
                  if (n && p.length === 10) putCfg({ ...cfg, en: [...(cfg.en || []), { id: Date.now(), n, p, s: cfg.sh[0]?.n || '', date: Date.now() }] });
                }}>Save Enquiry</button>
              </div>
            )}

            {subTab === 'seat' && (() => {
              const sh = cfg.sh[seatShiftIdx]?.n || '';
              const selOcc = selSeatNum ? occ(sh, selSeatNum) : null;
              return (
                <div className="card">
                  <b style={{ fontSize: 17 }}>Seat Map</b>
                  <select value={seatShiftIdx} onChange={(e) => setSeatShiftIdx(+e.target.value)}>
                    {cfg.sh.map((x, i) => <option key={x.n} value={i}>{x.n}</option>)}
                  </select>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
  <button
    type="button"
    onClick={() => {
      const nextSeats = (cfg.seats || 30) + 1;
      putCfg({ ...cfg, seats: nextSeats });
    }}
    style={{ background: '#16a34a', color: '#fff', border: 0, borderRadius: 8, padding: '6px 12px', fontWeight: 600, cursor: 'pointer' }}
  >
    + Add Seat
  </button>
  <button
    type="button"
    onClick={() => {
      const cur = cfg.seats || 30;
      if (cur <= 1) return;
      putCfg({ ...cfg, seats: cur - 1 });
    }}
    style={{ background: '#dc2626', color: '#fff', border: 0, borderRadius: 8, padding: '6px 12px', fontWeight: 600, cursor: 'pointer' }}
  >
    - Delete Last Seat
  </button>
</div>
                  <div style={{ display: 'flex', gap: 12, fontSize: 12, marginTop: 10, flexWrap: 'wrap' }}>
  <span>🟢 Empty</span>
  <span>🟡 Booked</span>
  <span>🔴 Expired</span>
</div>

<div style={{ display: 'grid', gridTemplateColumns: 'repeat(6, 1fr)', gap: 6, marginTop: 8 }}>
  {Array.from({ length: cfg.seats || 30 }, (_, idx) => {
    const num = idx + 1;
    const o = occ(sh, num);
    const todayStr = new Date().toISOString().slice(0, 10);
    const expStr = String(o?.exp || o?.expiry || o?.dueDate || o?.endDate || '').slice(0, 10);
    const isExpired = !!o && (
      o?.expired === true ||
      o?.st === 'expired' ||
      (expStr && expStr < todayStr)
    );

    const bg = !o ? '#16a34a' : isExpired ? '#dc2626' : '#eab308';
    const fg = !o || isExpired ? '#fff' : '#111827';

    return (
      <button
        key={num}
        type="button"
        style={{
          padding: '10px 0',
          background: bg,
          color: fg,
          border: selSeatNum === num ? '2px solid #0f172a' : '0',
          borderRadius: 8,
          fontWeight: 700,
          cursor: 'pointer',
        }}
        onClick={() => setSelSeatNum(num)}
      >
        {num}
      </button>
    );
  })}
</div>
                  {selSeatNum && (
                    <div style={{ marginTop: 10, padding: 10, border: '1px solid var(--bd)', borderRadius: 12 }}>
                      {selOcc ? <b>Seat {selSeatNum}: {selOcc.n} ({selOcc.s})</b> : <b>Seat {selSeatNum} is empty</b>}
                    </div>
                  )}
                </div>
              );
            })()}

            {subTab === 'att' && (() => {
              const rec = cfg.att?.[attDate] || {};
              return (
                <div className="card">
                  <b style={{ fontSize: 17 }}>Daily Attendance</b>
                  <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} />
                  {students.filter((s) => s.st !== 'temp' && s.st !== 'inactive').map((s) => (
                    <div key={s.id} className="row" style={{ padding: '8px 0', borderTop: '1px dashed var(--bd)' }}>
                      <span>{s.n} (Seat {s.seat || '-'})</span>
                      <button className="g" onClick={() => putCfg({ ...cfg, att: { ...cfg.att, [attDate]: { ...rec, [s.id]: { in: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) } } } })}>
                        {rec[s.id]?.in ? `IN ${rec[s.id].in}` : 'Mark IN ✓'}
                      </button>
                    </div>
                  ))}
                </div>
              );
            })()}
{subTab === 'trialqr' && (() => {
        const trialPayload = btoa(
          unescape(
            encodeURIComponent(
              JSON.stringify({
                libId: lib?.id || me?.libId || '',
                lib: lib?.name || 'S R Library Self Study Centre',
              })
            )
          )
        );
        const trialUrl = `${window.location.origin}/?trial=${encodeURIComponent(trialPayload)}`;
        const qimg = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(trialUrl)}`;
        const waText = encodeURIComponent(
          `Namaste! ${lib?.name || 'S R Library Self Study Centre'} mein free trial booking ke liye is link par click karein:\n${trialUrl}`
        );
        return (
          <div className="card" style={{ textAlign: 'center' }}>
            <b style={{ fontSize: 18 }}>Trial Booking QR</b>
            <div style={{ color: '#64748b', fontSize: 13, marginTop: 4, marginBottom: 14 }}>
              Students scan karke apni online trial booking kar sakte hain:
            </div>
            <img
              src={qimg}
              alt="Trial Booking QR"
              style={{ margin: '12px auto', display: 'block', borderRadius: 12, border: '1px solid var(--bd)' }}
            />
            <input
              readOnly
              value={trialUrl}
              style={{ width: '100%', padding: 8, marginBottom: 12, fontSize: 12 }}
            />
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard?.writeText(trialUrl);
                  alert('Trial link copied!');
                }}
                style={{ background: '#16a34a', color: '#fff', padding: '8px 16px', borderRadius: 8, border: 0, fontWeight: 600 }}
              >
                Copy Link
              </button>
              <a
                href={`https://wa.me/?text=${waText}`}
                target="_blank"
                rel="noreferrer"
                style={{ background: '#2563eb', color: '#fff', padding: '8px 16px', borderRadius: 8, textDecoration: 'none', fontWeight: 600 }}
              >
                Share on WhatsApp
              </a>
            </div>
          </div>
        );
      })()}
            {subTab === 'qr' && (() => {
              const bookPayload = btoa(unescape(encodeURIComponent(JSON.stringify({ lid: me.libId, lib: lib?.name || 'Library' }))));
              const bookUrl = `${window.location.origin}/?book=${encodeURIComponent(bookPayload)}`;
              const qimg = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(bookUrl)}`;
              return (
                <div className="card" style={{ textAlign: 'center' }}>
                  <b style={{ fontSize: 18 }}>Admission &amp; Booking QR</b>
                  <span>Students scan karke apni online admission booking kar sakte hain:</span>
                  <img src={qimg} alt="Booking QR" style={{ margin: '12px auto', display: 'block', borderRadius: 12, border: '1px solid var(--bd)' }} />
                  <input readOnly value={bookUrl} style={{ fontSize: 12 }} />
                  <div className="acts" style={{ justifyContent: 'center' }}>
                    <button className="g" onClick={() => { navigator.clipboard?.writeText(bookUrl); setStatusMsg('Booking QR link copied ✓'); }}>Copy Link</button>
                    <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(`*${lib?.name || 'Library'}* mein Online Admission & Seat Booking ke liye is link par click karein:\n${bookUrl}`)}`}>Share on WhatsApp</a>
                  </div>
                  {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600 }}>{statusMsg}</p>}
                </div>
              );
            })()}

            {subTab === 'attqr' && (() => {
              const attPayload = btoa(unescape(encodeURIComponent(JSON.stringify({ lid: me.libId, lib: lib?.name || 'Library' }))));
              const attUrl = `${window.location.origin}/?attqr=${encodeURIComponent(attPayload)}`;
              const qimg = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(attUrl)}`;
              return (
                <div className="card" style={{ textAlign: 'center' }}>
                  <b style={{ fontSize: 18 }}>📲 Student Attendance QR</b>
                  <span>Is QR code ko library gate par lagayein — students scan karke khud IN/OUT mark kar sakte hain:</span>
                  <img src={qimg} alt="Attendance QR" style={{ margin: '12px auto', display: 'block', borderRadius: 12, border: '1px solid var(--bd)' }} />
                  <input readOnly value={attUrl} style={{ fontSize: 12 }} />
                  <div className="acts" style={{ justifyContent: 'center' }}>
                    <button className="g" onClick={() => { navigator.clipboard?.writeText(attUrl); setStatusMsg('Attendance QR link copied ✓'); }}>Copy Link</button>
                  </div>
                </div>
              );
            })()}

            {subTab === 'payqr' && (
              <div className="card" style={{ textAlign: 'center' }}>
                <b style={{ fontSize: 18 }}>💳 Library Payment QR</b>
                <span>Students se fee collect karne ke liye aapka Library UPI QR:</span>
                {lib?.qr ? (
                  <img src={lib.qr} alt="Payment QR" style={{ maxWidth: 260, width: '100%', margin: '12px auto', display: 'block', borderRadius: 14, border: '1px solid var(--bd)' }} />
                ) : lib?.upi ? (
                  <img src={`https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(`upi://pay?pa=${lib.upi}&pn=${encodeURIComponent(lib.name || 'Library')}&cu=INR`)}`} alt="UPI QR" style={{ margin: '12px auto', display: 'block', borderRadius: 14 }} />
                ) : (
                  <p style={{ color: 'var(--mu)', marginTop: 10 }}>Profile mein jakar apna UPI ID ya Payment QR upload karein.</p>
                )}
                {lib?.upi && <b style={{ fontSize: 16 }}>UPI ID: {lib.upi}</b>}
                <button className="full" style={{ marginTop: 10 }} onClick={() => setView('setup')}>Upload / Change QR in Profile</button>
              </div>
            )}


            {subTab === 'eb' && (() => {
              const activeStudents = students.filter((s) => s.st !== 'inactive' && s.p);
              return (
                <>
                  <div className="card">
                    <b style={{ fontSize: 18 }}>📰 Daily Newspaper &amp; E-Books</b>
                    <span>Daily newspaper ya study PDF upload/link karein aur sabhi students ko ek saath ya alag-alag bhejein:</span>
                    <label>Category</label>
                    <select id="eb_cat">
                      <option value="Daily Newspaper">📰 Daily Newspaper</option>
                      <option value="E-Book">📚 E-Book / Study Material</option>
                      <option value="Current Affairs">📝 Current Affairs</option>
                    </select>
                    <label>Newspaper / Book Title *</label>
<input id="eb_tit" placeholder="e.g. Dainik Bhaskar - Today Edition" />
                   <label>Google Drive / PDF Link</label>
<input id="eb_lnk" placeholder="https://drive.google.com/..." />
<div style={{ marginTop: 10, marginBottom: 12, padding: 12, border: '1.5px dashed #93c5fd', borderRadius: 12, background: '#eff6ff' }}>
  <label style={{ fontWeight: 700, fontSize: 13, color: '#1e3a8a', display: 'block', marginBottom: 6 }}>
    📄 Ya Direct PDF File Upload Karein (Max 50 MB)
  </label>
  <input
    id="eb_pdf"
    type="file"
    accept="application/pdf"
    onChange={(e) => {
      const f = e.target.files?.[0];
      if (!f) return;
      if (f.type !== 'application/pdf') { alert('Sirf PDF file (.pdf) upload karein.'); e.target.value = ''; return; }
      if (f.size > 50 * 1024 * 1024) { alert('PDF file 50 MB se chhoti honi chahiye (badi file ke liye Google Drive link use karein).'); e.target.value = ''; return; }
      const titEl = document.getElementById('eb_tit');
      if (titEl && !titEl.value.trim()) titEl.value = f.name.replace(/\.pdf$/i, '');
    }}
  />
</div>
<button className="full" onClick={async () => {
  const title = document.getElementById('eb_tit').value.trim();
  let link = document.getElementById('eb_lnk').value.trim();
  const cat = document.getElementById('eb_cat').value;
  const pdfInput = document.getElementById('eb_pdf');
  const file = pdfInput?.files?.[0];

  if (!title || (!link && !file)) {
    alert('Title aur Google Drive link ya PDF file mein se ek zaroor dalein.');
    return;
  }

  let pdfBase64 = '';
  let pdfName = '';

  if (file) {
    pdfName = file.name;
    const cleanName = `${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._-]/g, '_')}`;
    const upRes = await fetch(`${SB_URL}/storage/v1/object/library-files/${cleanName}`, {
      method: 'POST',
      headers: {
        apikey: SB_KEY,
        Authorization: `Bearer ${SB_KEY}`,
        'Content-Type': 'application/pdf',
        'x-upsert': 'true',
      },
      body: file,
    });
    if (upRes.ok) {
     link = `${window.location.origin}/pdf/${cleanName}`;
    } else {
      alert('Supabase Storage upload failed — check karein ki library-files bucket Public hai aur policy lagi hai.');
      return;
    }
 if (file.size <= 4 * 1024 * 1024) {
      pdfBase64 = await new Promise((resolve) => {
        const reader = new FileReader();
        reader.onload = () => {
          const res = String(reader.result || '');
          resolve(res.includes(',') ? res.split(',')[1] : res);
        };
        reader.readAsDataURL(file);
      });
    }   
  }

  putCfg({ ...cfg, eb: [...(cfg.eb || []), { id: Date.now(), cat, title, link, pdfBase64, pdfName, date: Date.now() }] });
  document.getElementById('eb_tit').value = '';
  document.getElementById('eb_lnk').value = '';
  if (pdfInput) pdfInput.value = '';
}}>Save Newspaper / E-Book</button>
    
                  </div>

                  {(cfg.eb || []).slice().reverse().map((item) => {
                    const shareMsg = `*${lib?.name || 'Library'} — ${item.cat}*\n📄 *${item.title}*\n📅 ${new Date(item.date).toLocaleDateString('en-IN')}\n\n${item.link ? `Padhne ke liye link par click karein:\n${item.link}` : `📎 PDF File (${item.pdfName || item.title + '.pdf'}) attached hai.`}`;
                    const isOpen = ebShareItemId === item.id;
                    const emailStudents = activeStudents.filter((s) => s.em);

                    return (
                      <div key={item.id} className="card" style={{ borderLeft: '5px solid #7c3aed' }}>
                        <div className="row">
                          <div>
                            <b style={{ fontSize: 17, margin: 0 }}>{item.title}</b>
                            <span>{item.cat} · {new Date(item.date).toLocaleDateString('en-IN')}</span>
                          </div>
                          <button className="o" onClick={() => putCfg({ ...cfg, eb: cfg.eb.filter((x) => x.id !== item.id) })}>Delete</button>
                        </div>

                        <div className="acts" style={{ marginTop: 10 }}>
                          <button
                            className="g"
                            onClick={() => {
                              setEbShareItemId(isOpen ? null : item.id);
                              const allMap = {};
                              activeStudents.forEach((s) => { allMap[s.id] = true; });
                              setEbSelectedStuIds(allMap);
                            }}
                          >
                            👥 Send to Students ({activeStudents.length})
                          </button>

                          {emailStudents.length > 0 && (
                            <button
                              style={{ background: '#7c3aed' }}
                              onClick={async () => {
                                setStatusMsg(`Sending ${item.title} to ${emailStudents.length} student emails...`);
                                for (const st of emailStudents) {
                                  await fetch(`${SB_URL}/functions/v1/send-library-email`, {
                                    method: 'POST',
                                    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${SB_KEY}` },
                                    body: JSON.stringify({
                                      to: st.em,
                                      studentName: st.n,
                                      studentId: st.sid || '-',
                                      receiptNo: 'NEWSPAPER',
                                      date: new Date().toLocaleDateString('en-IN'),
                                      shift: item.cat,
                                      seat: st.seat || '-',
                                      feePaid: item.title,
                                      validTill: item.link,
                                      libraryName: lib?.name || 'Library',
                                      libraryAddress: lib?.addr || '',
                                      libraryMobile: lib?.mob || '',
                               policy: item.link ? `Read Today's Edition: ${item.link}` : `Attached PDF: ${item.pdfName || item.title}`,
pdfBase64: item.pdfBase64 || undefined,
pdfFilename: item.pdfName || undefined,
                                    }),
                                  }).catch(() => {});
                                }
                                setStatusMsg(`✓ ${item.title} sent to all ${emailStudents.length} registered emails!`);
                              }}
                            >
                              📧 Email All ({emailStudents.length})
                            </button>
                          )}

                          <a className="btn" target="_blank" rel="noopener" href={`https://wa.me/?text=${encodeURIComponent(shareMsg)}`}>
                            📢 Broadcast Group
                          </a>
                          {item.pdfBase64 && (
  <button
    type="button"
    style={{ background: '#0f766e', padding: '6px 12px', fontSize: 12 }}
    onClick={async () => {
      const byteChars = atob(item.pdfBase64);
      const byteArr = new Uint8Array(byteChars.length);
      for (let i = 0; i < byteChars.length; i++) byteArr[i] = byteChars.charCodeAt(i);
      const file = new File([byteArr], item.pdfName || `${item.title}.pdf`, { type: 'application/pdf' });
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: item.title, text: shareMsg });
      } else {
        const url = URL.createObjectURL(file);
        const a = document.createElement('a');
        a.href = url;
        a.download = file.name;
        a.click();
        URL.revokeObjectURL(url);
      }
    }}
  >
    📥 Share / Download PDF
  </button>
)}
                        </div>

                        {isOpen && (
                          <div style={{ marginTop: 12, paddingTop: 10, borderTop: '1px dashed var(--bd)' }}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                              <b style={{ fontSize: 14, margin: 0 }}>Select Students (Alag-alag ya Sabhi ko bhejein):</b>
                              <button
                                style={{ padding: '4px 10px', fontSize: 12, background: '#0284c7' }}
                                onClick={() => {
                                  const anyUnchecked = activeStudents.some((s) => !ebSelectedStuIds[s.id]);
                                  const next = {};
                                  if (anyUnchecked) activeStudents.forEach((s) => { next[s.id] = true; });
                                  setEbSelectedStuIds(next);
                                }}
                              >
                                Select / Deselect All
                              </button>
                            </div>

                            {activeStudents.map((st) => (
                              <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '6px 0', borderBottom: '1px solid #f1f5f9' }}>
                                <label style={{ display: 'flex', alignItems: 'center', gap: 8, margin: 0, fontSize: 14 }}>
                                  <input
                                    type="checkbox"
                                    style={{ width: 'auto', margin: 0 }}
                                    checked={!!ebSelectedStuIds[st.id]}
                                    onChange={(e) => setEbSelectedStuIds({ ...ebSelectedStuIds, [st.id]: e.target.checked })}
                                  />
                                  <span><b>{st.n}</b> (Seat {st.seat || '-'})</span>
                                </label>
                                <a
                                  className="btn g"
                                  style={{ padding: '5px 10px', fontSize: 12 }}
                                  target="_blank"
                                  rel="noopener"
                                  href={`https://wa.me/${toWa91(st.p)}?text=${encodeURIComponent(`Hello ${st.n},\n${shareMsg}`)}`}
                                >
                                  Send WA ➤
                                </a>
                              </div>
                            ))}

                            <button
                              className="full"
                              style={{ marginTop: 10, background: '#16a34a' }}
                              onClick={() => {
                                const selectedList = activeStudents.filter((s) => ebSelectedStuIds[s.id]);
                                if (!selectedList.length) { alert('Please select at least 1 student.'); return; }
                                navigator.clipboard?.writeText(shareMsg);
                                setStatusMsg(`✓ Message copied! Selected ${selectedList.length} students — tap Send WA next to each student or paste in WhatsApp Broadcast.`);
                                if (selectedList[0]) {
                                  window.open(`https://wa.me/${toWa91(selectedList[0].p)}?text=${encodeURIComponent(`Hello ${selectedList[0].n},\n${shareMsg}`)}`, '_blank');
                                }
                              }}
                            >
                              🚀 Start Sending to Selected ({activeStudents.filter((s) => ebSelectedStuIds[s.id]).length})
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {statusMsg && <p style={{ fontSize: 13, color: 'var(--ok)', fontWeight: 600 }}>{statusMsg}</p>}
                </>
              );
            })()}

            {subTab === 'sup' && (
              <div className="card">
                <b style={{ fontSize: 18 }}>🎧 Contact Support</b>
                <span>📞 +91 {SUPPORT_MOB} · ✉️ {SUPPORT_EMAIL}</span>
              </div>
            )}
          </>
        )}

        {/* 8. FULL STUDENT PROFILE VIEW (COMPLETE ORIGINAL FEATURES) */}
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
const saveAutomationSettings = async () => {
    const targetLibId = me?.libId || lib?.id || curLib?.id;
    if (!targetLibId) {
      alert("Library ID not found.");
      return;
    }

    const hasWaKey = Boolean(
      waCfg.wa_phone_number_id?.trim() && waCfg.wa_access_token?.trim()
    );

    const payload = {
      lib_id: targetLibId,
      auto_email_enabled: Boolean(waCfg.auto_email_enabled),
      email_days_before: Number(waCfg.email_days_before ?? 2),
      email_days_after: Number(waCfg.email_days_after ?? 2),
      auto_admission_email: Boolean(waCfg.auto_admission_email),
      auto_wa_enabled: Boolean(waCfg.auto_wa_enabled && hasWaKey),
      wa_days_before: Number(waCfg.wa_days_before ?? 2),
      wa_days_after: Number(waCfg.wa_days_after ?? 2),
      auto_admission_wa_receipt: Boolean(waCfg.auto_admission_wa_receipt && hasWaKey),
      wa_phone_number_id: waCfg.wa_phone_number_id?.trim() || null,
      wa_access_token: waCfg.wa_access_token?.trim() || null,
      updated_at: new Date().toISOString(),
    };

    const res = await fetch(
      `${SB_URL}/rest/v1/library_automation_settings?on_conflict=lib_id`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SB_KEY,
          Authorization: `Bearer ${SB_KEY}`,
          Prefer: "resolution=merge-duplicates,return=representation",
        },
        body: JSON.stringify(payload),
      }
    );

    alert(res.ok ? "Automation settings saved!" : "Failed to save settings");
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
                      if (val === 'inactive' && !isInactive) toggleStudentActive(s);
                      else if (val === 'ok' && isInactive) toggleStudentActive(s);
                      else if (val === 'ok' && temp && role !== 'admin') alert('Sirf Main Admin hi Pending student ko Active/Verify kar sakte hain.');
                      else putStudents(students.map((x) => (x.id === s.id ? { ...x, st: val } : x)));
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
               
                    onClick={() =>
            openCollectFeesWithConfirm(s, (stu, feePayload) => {
              const days =
                feePayload?.duration === '3 Months'
                  ? 90
                  : feePayload?.duration === '6 Months'
                  ? 180
                  : 30;
              const mode = feePayload?.paymentMode || 'Cash';
              const disc = Number(feePayload?.discount || 0);
              const rawAmt = Number(feePayload?.amount);
             const extra = Math.max(0, Number(feePayload?.extraAmount || 0));
const extraReason = extra > 0 ? (feePayload?.extraReason || 'Extra Charge') : 'None';
const durationLabel = feePayload?.duration || '1 Month';
const baseFee = Number.isFinite(rawAmt) && rawAmt > 0 ? rawAmt : (dueSum || s.fee) + penSum;
const amt = Math.max(0, baseFee + extra - disc);
              const updated = {
                ...s,
                st: 'ok',
                exp: Math.max(s.exp, Date.now()) + days * 86400000,
                paid: [
  ...(s.paid || []),
  {
    d: Date.now(),
    amt,
    baseFee,
    extra,
    extraReason,
    discount: disc,
    mode,
    duration: durationLabel,
  },
],

                pens: [],
              };
              putStudents(students.map((x) => (x.id === s.id ? updated : x)));
              sendConfirmReceiptEmail(updated, true);
              setPayId(s.id);
              setIcMode(false);
              setView('pay');
            })
          }
                  >
                   💳 Collect Fee
                </button>
                <button
                  className="ob obr"
                  onClick={() => {
                    const val = +prompt('Enter Penalty Amount (₹):');
                    if (val > 0) {
                      putStudents(
                        students.map((x) =>
                          x.id === s.id
                            ? { ...x, pens: [...(x.pens || []), { d: Date.now(), amt: val }] }
                            : x
                        )
                      );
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

        const baseFee = Number(s.fee || 0);
        const regFee = isNewAdmission && includeRegFee ? Number(cfg?.fees?.registration ?? cfg?.registrationFee ?? 100) : 0;
        const lockerFee = includeLockerFee ? Number(cfg?.fees?.locker ?? cfg?.lockerFee ?? 100) : 0;
        const resFee = Math.max(0, Number(reservationFee) || 0);
        const extFee = Math.max(0, Number(extraFee) || 0);
        const disc = Math.max(0, Number(discountAmt) || 0);
        const finalPay = Math.max(0, baseFee + regFee + lockerFee + resFee + extFee - disc);
        const feeBreakdown = {
          baseFee,
          regFee,
          lockerFee,
          resFee,
          extFee,
          disc,
          finalPay,
          isNewAdmission,
          includeRegFee: isNewAdmission && includeRegFee,
          includeLockerFee,
        };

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
                  <b style={{ fontSize: 32, textAlign: 'left', margin: '4px 0 12px' }}>{inr(finalPay)}</b>
{(() => {
  const lastPaid = Array.isArray(s?.paid) && s.paid.length ? s.paid[s.paid.length - 1] : null;
  if (!lastPaid || !(Number(lastPaid.extra) > 0)) return null;
  const label = lastPaid.extraReason && lastPaid.extraReason !== 'None'
    ? lastPaid.extraReason
    : 'Extra Charge';
  return (
    <div style={{ marginTop: 6, fontSize: 13 }}>
      {label}: ₹{lastPaid.extra}
    </div>
  );
})()}
                  {lib?.qr ? (
                    <img
                      alt="Library Payment QR"
                      src={lib.qr}
                      style={{ maxWidth: 260, width: '100%', borderRadius: 14, border: '1px solid var(--bd)', margin: '0 auto 10px', display: 'block' }}
                    />
                  ) : lib?.upi ? (
                    <img
                      alt="Library UPI QR"
                      src={`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodeURIComponent(
                        `upi://pay?pa=${lib.upi}&pn=${encodeURIComponent(lib.name || 'Library')}&am=${finalPay}&cu=INR`
                      )}`}
                      style={{ maxWidth: 240, width: '100%', borderRadius: 14, border: '1px solid var(--bd)', margin: '0 auto 10px', display: 'block' }}
                    />
                  ) : (
                    <div style={{ padding: 14, background: '#f8fafc', borderRadius: 12, fontSize: 13, color: 'var(--mu)', marginBottom: 10 }}>
                      Library QR not uploaded yet (Account → Profile mein Library QR upload karein)
                    </div>
                  )}

                  <div style={{ margin: '10px 0', padding: 10, background: '#f8fafc', borderRadius: 8, border: '1px solid #e2e8f0', fontSize: 12 }}>
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, marginBottom: 8 }}>
                      <label style={{ display: 'flex', gap: 4, alignItems: 'center', margin: 0 }}>
                        <input type="checkbox" checked={isNewAdmission} onChange={(e) => setIsNewAdmission(e.target.checked)} />
                        New Admission
                      </label>
                      <label style={{ display: 'flex', gap: 4, alignItems: 'center', margin: 0 }}>
                        <input
                          type="checkbox"
                          disabled={!isNewAdmission}
                          checked={isNewAdmission && includeRegFee}
                          onChange={(e) => setIncludeRegFee(e.target.checked)}
                        />
                        Admission Fee (₹{Number(cfg?.fees?.registration ?? cfg?.registrationFee ?? 100)})
                      </label>
                      <label style={{ display: 'flex', gap: 4, alignItems: 'center', margin: 0 }}>
                        <input type="checkbox" checked={includeLockerFee} onChange={(e) => setIncludeLockerFee(e.target.checked)} />
                        Locker Fee (₹{Number(cfg?.fees?.locker ?? cfg?.lockerFee ?? 100)})
                      </label>
                    </div>

                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 6 }}>
                      <input type="number" min="0" placeholder="Seat Reservation ₹" value={reservationFee || ''} onChange={(e) => setReservationFee(e.target.value)} />
                      <input type="number" min="0" placeholder="Extra Add ₹" value={extraFee || ''} onChange={(e) => setExtraFee(e.target.value)} />
                      <input type="number" min="0" placeholder="Discount ₹" value={discountAmt || ''} onChange={(e) => setDiscountAmt(e.target.value)} />
                    </div>

                    <div style={{ marginTop: 8, display: 'flex', justifyContent: 'space-between', fontWeight: 700, color: '#0f172a' }}>
                      <span>Base ₹{baseFee} + Add ₹{regFee + lockerFee + resFee + extFee} - Disc ₹{disc}</span>
                      <span>Final: {inr(finalPay)}</span>
                    </div>
                  </div>

                  <div style={{ color: '#a65a66', fontWeight: 700, fontSize: 15, margin: '8px 0' }}>
                    Scan to pay {inr(finalPay)} {lib?.upi ? `· UPI: ${lib.upi}` : ''}
                  </div>

                  <p style={{ fontSize: 13, color: '#9a3412', lineHeight: 1.5, textAlign: 'left', margin: '8px 0 14px' }}>
                    This admission is now in Admission Requests. It stays pending in the students list until the Main Admin verifies the payment.
                  </p>

                  {s.payMode && (
                    <div style={{ background: '#dcfce7', color: '#166534', padding: '10px 12px', borderRadius: 12, fontSize: 13 }}>
                      ✓ {s.payMode} payment received (By {s.payCollectedBy || 'Staff'}) - Waiting for Main Admin verification
                    </div>
                  )}

                  <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
                    <button
                      style={{ padding: '12px 10px', fontWeight: 700, fontSize: 15 }}
                      onClick={() => markAdmissionPayment(s, 'Cash', feeBreakdown)}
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
                      onClick={() => markAdmissionPayment(s, 'UPI', feeBreakdown)}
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

      {/* SETTINGS SCREEN */}
      {me && view === 'settings' && (
       <SettingsSection
            lib={{ ...(me || {}), ...(lib || {}), id: lib?.id || me?.libId || me?.id }}
            cfg={cfg}
            putCfg={putCfg} 
            waCfg={waCfg}
            onSavedWaCfg={(nextPayload) => {
              setWaCfg((prev) => ({ ...prev, ...nextPayload }));
              putCfg({
                ...cfg,
                emailAuto: {
                  ...(cfg?.emailAuto || {}),
                  autoRenewalRem: Boolean(nextPayload.auto_email_enabled),
                  autoOnConfirm: Boolean(nextPayload.auto_admission_email),
                  daysBefore: Number(nextPayload.email_days_before ?? 2),
                  daysAfter: Number(nextPayload.email_days_after ?? 2),
                },
                waAuto: {
                  ...(cfg?.waAuto || {}),
                  enabled: Boolean(nextPayload.auto_wa_enabled),
                  daysBefore: Number(nextPayload.wa_days_before ?? 2),
                  daysAfter: Number(nextPayload.wa_days_after ?? 2),
                },
              });
            }}
            onBack={() => setView('acc')}
            sbUrl={SB_URL}
            sbKey={SB_KEY}
          />
      )}

      {/* 10. PROFILE SETUP */}
      {me && view === 'setup' && (
        <div className="card">
          <b style={{ fontSize: 18 }}>Library Details</b>
          <label>Library name *</label><input id="ln" defaultValue={lib?.name || ''} />
          <label>Library Mobile *</label><input id="lm" type="tel" maxLength={10} defaultValue={lib?.mob || ''} />
          <label>Library address *</label><input id="la" defaultValue={lib?.addr || ''} />
          <label>UPI ID</label><input id="lu" defaultValue={lib?.upi || ''} />
          <label>Library Payment QR Code</label>
          <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) putLib({ ...lib, qr: await imgFit(e.target.files[0], 500) }); }} />
          {lib?.qr && <img src={lib.qr} className="pv" alt="Payment QR" style={{ maxWidth: 160 }} />}
          <label>Library Logo</label>
          <input type="file" accept="image/*" onChange={async (e) => { if (e.target.files?.[0]) putLib({ ...lib, logo: await imgFit(e.target.files[0], 200) }); }} />
          <button className="full" onClick={() => {
            const n = document.getElementById('ln').value.trim(); const m = clean10(document.getElementById('lm').value); const a = document.getElementById('la').value.trim();
            if (n && m.length === 10 && a) { putLib({ ...lib, name: n, mob: m, addr: a, upi: document.getElementById('lu').value.trim() }); setView('acc'); }
          }}>Save</button>
        </div>
      )}
        {/* 12. GOOGLE BACKUP & RESTORE VIEW */}
      {me && view === 'bk' && (
        <>
          {renderGoogleBackupWidget(false)}
          <button className="full" style={{ background: '#a65a66' }} onClick={() => setView(role === 'admin' ? 'dash' : 'list')}>Back</button>
        </>
      )}

      {/* 13. SUPER ADMIN MASTER PANEL */}
      {view === 'super' && (
        <>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
            <button style={{ background: '#a65a66' }} onClick={() => { setSaSelectedLibStudents(null); setView(me ? 'acc' : 'auth'); }}>‹ Exit Master Panel</button>
            <button onClick={loadSuperAdminList}>🔄 Refresh Live</button>
          </div>
          {saOfflineMode && (
            <div className="card" style={{ background: '#fff7ed', border: '2px solid #f97316', color: '#9a3412' }}>
              <span className="tag t-warn">⚠️ Server Unreachable · Google Backup Failover Mode</span>
              <b style={{ fontSize: 17, marginTop: 6, color: '#7c2d12' }}>Showing Offline Backup Data in Dashboard</b>
            </div>
          )}
          {renderGoogleBackupWidget(true)}
          {saSelectedLibStudents && (
            <div className="card" style={{ background: '#f8fafc', border: '1.5px solid #93c5fd' }}>
              <div className="row">
                <b style={{ fontSize: 17, margin: 0 }}>📋 {saSelectedLibStudents.libName} — Students ({saSelectedLibStudents.list.length})</b>
                <button className="o" onClick={() => setSaSelectedLibStudents(null)}>Close ✕</button>
              </div>
              {saSelectedLibStudents.list.map((st, i) => (
                <div key={st.id || i} style={{ borderTop: '1px dashed var(--bd)', padding: '6px 0', fontSize: 13 }}>
                  <b>{st.n}</b> ({st.sid || '-'}) · 📞 {st.p} · Seat: {st.seat || '-'}
                </div>
              ))}
            </div>
          )}
          <div className="card">
            <input placeholder="Search library name, owner or mobile..." value={saQ} onChange={(e) => setSaQ(e.target.value)} />
            <select value={saFilter} onChange={(e) => setSaFilter(e.target.value)}>
              <option value="all">All Libraries ({saList.length})</option><option value="trial">On Free Trial</option><option value="exp">Expired / Locked</option>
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
                      <span>Owner: {x.owner_name} · 📞 {x.owner_mobile}<br />Plan: <b>{x.plan}</b> · Students: {x.students_count || cachedStuList.length || 0}/{x.seats_limit || 50}</span>
                    </div>
                    <span className={`tag ${x.is_locked || dl < 0 ? 't-bad' : 't-ok'}`}>{x.is_locked ? 'Locked' : dl < 0 ? `Expired ${-dl}d` : `Active · ${dl}d`}</span>
                  </div>
                  <div className="acts">
                    <button style={{ background: '#2563eb' }} onClick={() => setSaSelectedLibStudents({ libName: x.lib_name, list: cachedStuList })}>👥 View Students ({cachedStuList.length})</button>
                    <button className="g" onClick={() => updateSuperLib(x.lib_id, { plan: 'Monthly Plan', exp: Math.max(x.exp || 0, Date.now()) + 30 * D, seats_limit: 50, is_locked: false })}>+30d (₹499)</button>
                    <button className="g" onClick={() => updateSuperLib(x.lib_id, { plan: '1 Year Plan (50 Seats)', exp: Math.max(x.exp || 0, Date.now()) + 365 * D, seats_limit: 50, is_locked: false })}>+1Yr 50s (₹3900)</button>
                    <button className="g" onClick={() => updateSuperLib(x.lib_id, { plan: '1 Year Unlimited (100+ Seats)', exp: Math.max(x.exp || 0, Date.now()) + 365 * D, seats_limit: 999, is_locked: false })}>+1Yr 100+ (₹5900)</button>
                    <button className="o" onClick={() => updateSuperLib(x.lib_id, { is_locked: !x.is_locked })}>{x.is_locked ? 'Unlock' : 'Lock'}</button>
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
        {role === 'admin' && <button className={view === 'dash' ? 'on' : ''} onClick={() => setView('dash')}>📊<br />Dashboard</button>}
        <button className={['list', 'sp', 'pay'].includes(view) ? 'on' : ''} onClick={() => setView('list')}>👥<br />Students</button>
        <button className={view === 'add' ? 'on' : ''} onClick={() => setView('add')}>➕<br />Add</button>
        <button className={['acc', 'sub', 'wa', 'bk'].includes(view) ? 'on' : ''} onClick={() => setView('acc')}>⚙️<br />Account</button>
      </nav>
    )}
      {feeConfirmOpen && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(15, 23, 42, 0.55)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 99999,
            padding: 16,
          }}
        >
          <FeeConfirmBox
            student={pendingFeeStudent} 
            onClose={() => {
              setFeeConfirmOpen(false);
              setPendingFeeAction(null);
            }}
            onSubmit={(feePayload) => {
              const fn = pendingFeeAction;
              const stu = pendingFeeStudent;
              setFeeConfirmOpen(false);
              setPendingFeeAction(null);
              if (typeof fn === 'function') fn(stu, feePayload);
            }}
          />
        </div>
           )}
    </>
  );
}
