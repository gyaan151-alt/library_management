export const DAY_MS = 86400000;

/**
 * Normalizes Indian mobile numbers on save/send into 91XXXXXXXXXX format
 * without duplicating leading '91' or '0'.
 */
export function toWa91(raw) {
  const digits = String(raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.length === 12 && digits.startsWith('91')) return digits;
  if (digits.length === 11 && digits.startsWith('0')) return '91' + digits.slice(1);
  if (digits.length >= 10) return '91' + digits.slice(-10);
  return digits;
}

export function extract10Digit(raw) {
  let d = String(raw || '').replace(/\D/g, '').replace(/^0+/, '');
  if (d.startsWith('91') && d.length === 12) d = d.slice(2);
  return d.length === 10 ? d : '';
}

export function daysRemaining(expTs, nowTs = Date.now()) {
  return Math.ceil((Number(expTs || 0) - nowTs) / DAY_MS);
}

export function formatINR(amount) {
  return '₹' + Number(amount || 0).toLocaleString('en-IN');
}

export function isInAutoReminderWindow(expTs, nowTs = Date.now()) {
  const d = daysRemaining(expTs, nowTs);
  return d >= -2 && d <= 2;
}

/**
 * Computes next-month renewal dates from a chosen renewal date and duration in months.
 */
export function computeRenewalSchedule(currentExpTs, newStartDateStr, monthsCount = 1, nowTs = Date.now()) {
  const months = Math.max(1, Number(monthsCount) || 1);
  let baseTs = Math.max(Number(currentExpTs || 0), nowTs);
  if (newStartDateStr) {
    const parsed = new Date(`${newStartDateStr}T00:00:00`).getTime();
    if (!Number.isNaN(parsed)) {
      baseTs = parsed;
    }
  }
  const expDate = new Date(baseTs);
  expDate.setMonth(expDate.getMonth() + months);
  return {
    joinTs: baseTs,
    expTs: expDate.getTime(),
    months
  };
}

export function buildReceiptPayload(student, library, senderEmail = 'gyaan151@gmail.com') {
  const lastPaid = (Array.isArray(student.paid) && student.paid.length)
    ? student.paid[student.paid.length - 1]
    : { d: Date.now(), amt: student.fee, mode: 'Cash' };
  const receiptNo = '#R' + String(lastPaid.d).slice(-6);
  const dtStr = new Date(lastPaid.d).toLocaleDateString('en-IN');
  const vtStr = new Date(student.exp_ts).toLocaleDateString('en-IN');
  const libName = (library && library.name) || 'Library';

  const bodyLines = [
    `Dear ${student.name},`,
    '',
    `Your admission & renewal at ${libName} is CONFIRMED.`,
    '',
    '--- PAYMENT RECEIPT ---',
    `Receipt No : ${receiptNo}`,
    `Date       : ${dtStr}`,
    `Student ID : ${student.sid || '-'}`,
    `Student    : ${student.name}`,
    `WhatsApp   : ${toWa91(student.phone_91)}`,
    `Email      : ${student.email || '-'}`,
    `Shift      : ${student.shift}`,
    `Seat No    : ${student.seat || '-'}`,
    `Fee Paid   : ${formatINR(lastPaid.amt)} (${lastPaid.mode || 'Cash'})`,
    `Valid Till : ${vtStr}`,
    '-----------------------',
    '',
    library && library.address ? `Address: ${library.address}` : '',
    library && library.mobile ? `Contact: +91 ${library.mobile}` : '',
    library && library.policy ? library.policy : '',
    '',
    'Thank you,',
    libName
  ].filter(Boolean);

  return {
    from_email: senderEmail,
    reply_to: senderEmail,
    to_email: student.email || '',
    to: student.email || '',
    receipt_no: receiptNo,
    student_name: student.name,
    student_id: student.sid || '-',
    shift: student.shift,
    seat_no: student.seat || '-',
    fee_paid: `${formatINR(lastPaid.amt)} (${lastPaid.mode || 'Cash'})`,
    valid_till: vtStr,
    library_name: libName,
    subject: `Fee Receipt (${receiptNo}) - ${libName}`,
    message: bodyLines.join('\n')
  };
}
