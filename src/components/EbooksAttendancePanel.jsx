import React, { useState } from 'react';
import { toWa91 } from '../securityUtils';

export default function EbooksAttendancePanel({ students: rawStudents = [], library = null, onSendWhatsApp }) {
  const students = rawStudents.filter((st) => st && st.status !== 'deactive');
  const [subView, setSubView] = useState('ebooks'); // 'ebooks' | 'attendance'
  const [attDate, setAttDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [attendanceMap, setAttendanceMap] = useState({});

  const [category, setCategory] = useState('Newspaper');
  const [title, setTitle] = useState('');
  const [driveLink, setDriveLink] = useState('');
  const [note, setNote] = useState('');
  const [selectedStudentId, setSelectedStudentId] = useState('');
  const [items, setItems] = useState([]);

  function markAttendance(studentId, mode) {
    const timeStr = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
    setAttendanceMap((prev) => {
      const dayRec = { ...(prev[attDate] || {}) };
      if (mode === 'clear') {
        delete dayRec[studentId];
      } else if (mode === 'in') {
        dayRec[studentId] = { in: timeStr, out: '' };
      } else if (mode === 'out') {
        dayRec[studentId] = { in: dayRec[studentId]?.in || timeStr, out: timeStr };
      }
      return { ...prev, [attDate]: dayRec };
    });
  }

  function addResource(e) {
    e.preventDefault();
    if (!title.trim() || !driveLink.trim()) return;
    setItems((prev) => [
      {
        id: Date.now(),
        category,
        title: title.trim(),
        link: driveLink.trim(),
        note: note.trim(),
        date: new Date().toLocaleDateString('en-IN')
      },
      ...prev
    ]);
    setTitle('');
    setDriveLink('');
    setNote('');
  }

  function shareResource(item, targetStudent) {
    const libName = library?.name || 'Library';
    const text = `*${libName} — ${item.category}*\nTitle: *${item.title}* (${item.date})${item.note ? `\n${item.note}` : ''}\nLink: ${item.link}`;
    if (targetStudent && onSendWhatsApp) {
      onSendWhatsApp(targetStudent, `Hello ${targetStudent.name},\n${text}`);
    } else if (typeof window !== 'undefined') {
      window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
    }
  }

  const dayRecord = attendanceMap[attDate] || {};
  const presentCount = students.filter((s) => dayRecord[s.id]?.in).length;

  return (
    <div style={{ background: '#fff', border: '1px solid #e2e8f0', borderRadius: 14, padding: 14, marginBottom: 12 }}>
      <div style={{ display: 'flex', gap: 8, marginBottom: 12 }}>
        <button
          type="button"
          onClick={() => setSubView('ebooks')}
          style={{ flex: 1, padding: 8, border: 0, borderRadius: 8, background: subView === 'ebooks' ? '#7c3aed' : '#e2e8f0', color: subView === 'ebooks' ? '#fff' : '#0f172a', fontWeight: 600 }}
        >
          📚 E-Books &amp; Newspapers
        </button>
        <button
          type="button"
          onClick={() => setSubView('attendance')}
          style={{ flex: 1, padding: 8, border: 0, borderRadius: 8, background: subView === 'attendance' ? '#2563eb' : '#e2e8f0', color: subView === 'attendance' ? '#fff' : '#0f172a', fontWeight: 600 }}
        >
          🕒 Daily Attendance ({presentCount}/{students.length})
        </button>
      </div>

      {subView === 'ebooks' ? (
        <div>
          <form onSubmit={addResource}>
            <label>Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 8 }}>
              <option value="Newspaper">📰 Daily Newspaper</option>
              <option value="E-Book">📚 E-Book / Study Material</option>
              <option value="Current Affairs / Notes">📝 Current Affairs / Notes</option>
            </select>
            <label>Title *</label>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Dainik Bhaskar / MPPSC Notes" required style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <label>Google Drive / Read Link *</label>
            <input value={driveLink} onChange={(e) => setDriveLink(e.target.value)} placeholder="https://drive.google.com/..." required style={{ width: '100%', padding: 8, marginBottom: 8 }} />
            <label>Short Note</label>
            <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional message for students" style={{ width: '100%', padding: 8, marginBottom: 10 }} />
            <button type="submit" style={{ width: '100%', padding: 10, background: '#7c3aed', color: '#fff', border: 0, borderRadius: 8, fontWeight: 600 }}>
              Add &amp; Prepare Share
            </button>
          </form>

          {items.map((it) => {
            const chosen = students.find((s) => String(s.id) === String(selectedStudentId));
            return (
              <div key={it.id} style={{ borderTop: '1px dashed #e2e8f0', paddingTop: 10, marginTop: 10 }}>
                <b>{it.title}</b> <small>({it.category} · {it.date})</small>
                <div style={{ display: 'flex', gap: 6, marginTop: 8, flexWrap: 'wrap' }}>
                  <select
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    style={{ flex: 1, minWidth: 140, padding: 6 }}
                  >
                    <option value="">Select student...</option>
                    {students.map((st) => (
                      <option key={st.id} value={st.id}>{st.name} ({toWa91(st.phone_91)})</option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => shareResource(it, chosen)}
                    style={{ padding: '6px 12px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 8 }}
                  >
                    Share WA
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div>
          <label>Date</label>
          <input type="date" value={attDate} onChange={(e) => setAttDate(e.target.value)} style={{ width: '100%', padding: 8, marginBottom: 10 }} />
          {students.length === 0 ? (
            <p style={{ fontSize: 13, color: '#64748b' }}>No students available for attendance.</p>
          ) : (
            students.map((st) => {
              const rec = dayRecord[st.id];
              return (
                <div key={st.id} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px dashed #e2e8f0', paddingTop: 8, marginTop: 8 }}>
                  <div>
                    <b>{st.name}</b> <small>(Seat {st.seat || '-'})</small>
                    <div style={{ fontSize: 12, color: '#64748b' }}>
                      {rec?.in ? `IN: ${rec.in}${rec.out ? ` · OUT: ${rec.out}` : ' · Inside'}` : 'Absent'}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: 6 }}>
                    <button type="button" onClick={() => markAttendance(st.id, 'in')} style={{ padding: '5px 9px', background: '#16a34a', color: '#fff', border: 0, borderRadius: 6 }}>IN</button>
                    <button type="button" onClick={() => markAttendance(st.id, 'out')} style={{ padding: '5px 9px', background: '#2563eb', color: '#fff', border: 0, borderRadius: 6 }}>OUT</button>
                    {rec?.in && (
                      <button type="button" onClick={() => markAttendance(st.id, 'clear')} style={{ padding: '5px 9px', background: '#dc2626', color: '#fff', border: 0, borderRadius: 6 }}>Clear</button>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}
    </div>
  );
}
