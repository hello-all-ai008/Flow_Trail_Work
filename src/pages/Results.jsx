import { useState, useMemo } from 'react';
import { useRace } from '../context/RaceContext';
import ESlipModal from '../components/ESlipModal';
import { Trophy, Clock, Timer, Download } from 'lucide-react';

export default function Results() {
  const { 
    events, 
    selectedEventId, 
    setSelectedEventId, 
    categories, 
    runners 
  } = useRace();
  
  const [catFilter, setCatFilter] = useState('');
  const [genderFilter, setGenderFilter] = useState('');
  const [rankMode, setRankMode] = useState('gun'); // 'gun' | 'chip'
  const [selectedRunner, setSelectedRunner] = useState(null);

  const fmtDur = (ms) => {
    if (ms == null || isNaN(ms)) return '—';
    const s = Math.floor(ms / 1e3);
    const h = String(Math.floor(s / 3600)).padStart(2, '0');
    const m = String(Math.floor(s % 3600 / 60)).padStart(2, '0');
    const ss = String(s % 60).padStart(2, '0');
    return `${h}:${m}:${ss}`;
  };

  const fmtTime = (ts) => ts ? new Date(ts).toTimeString().slice(0, 8) : '—';

  // Calculate durations helper
  const getGunDuration = (r) => {
    if (!r.finish) return null;
    const start = r.gunStartTime || r.checkin;
    return start ? (r.finish - start) : null;
  };

  const getChipDuration = (r) => {
    if (!r.finish || !r.checkin) return null;
    return r.finish - r.checkin;
  };

  // Filter finished runners
  const finished = useMemo(() => {
    return runners.filter(r => r.finish && (r.checkin || r.gunStartTime));
  }, [runners]);

  // Rankings sorted by chosen mode (Gun Time vs Chip Time)
  const rankings = useMemo(() => {
    return [...finished].sort((a, b) => {
      const timeA = rankMode === 'gun' ? (getGunDuration(a) || Infinity) : (getChipDuration(a) || Infinity);
      const timeB = rankMode === 'gun' ? (getGunDuration(b) || Infinity) : (getChipDuration(b) || Infinity);
      return timeA - timeB;
    });
  }, [finished, rankMode]);

  const getRank = (runner, list) => {
    const idx = list.findIndex(r => r.bib === runner.bib);
    return idx >= 0 ? idx + 1 : '—';
  };

  // Available categories for filter dropdown
  const availableCats = useMemo(() => {
    if (categories && categories.length > 0) return categories.map(c => c.name);
    return [...new Set(runners.map(r => r.cat).filter(Boolean))].sort();
  }, [categories, runners]);

  const filtered = useMemo(() => {
    return rankings.filter(r => {
      const matchCat = catFilter ? r.cat === catFilter : true;
      const matchGen = genderFilter ? (r.gender === genderFilter || (genderFilter === 'M' && String(r.gender).includes('ชาย')) || (genderFilter === 'F' && String(r.gender).includes('หญิง'))) : true;
      return matchCat && matchGen;
    });
  }, [rankings, catFilter, genderFilter]);

  const exportResultsCSV = () => {
    const head = "Rank,BIB,Name,Category,Gender,CheckIn_Scan_Time,Gun_Time,Chip_Time\n";
    const body = filtered.map((r, i) => {
      const gunTime = fmtDur(getGunDuration(r));
      const chipTime = fmtDur(getChipDuration(r));
      const checkinTime = fmtTime(r.checkin);
      return `${i+1},${r.bib},"${r.name}",${r.cat},${r.gender},${checkinTime},${gunTime},${chipTime}`;
    }).join('\n');
    
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(["\uFEFF" + head + body], { type: 'text/csv;charset=utf-8' }));
    a.download = `results_${selectedEventId || 'race'}_${rankMode}_${Date.now()}.csv`;
    a.click();
  };

  return (
    <div className="page active">
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <span className="eyebrow">Report</span>
          <h1>ผลการแข่งขัน</h1>
          <p>จัดอันดับผลการแข่งขันตาม Gun Time (เวลาทางการ) หรือ Chip Time (เวลาสุทธิ) · กดดู e-Slip รายบุคคล</p>
        </div>

        {/* Event Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', background: 'var(--bg-soft)', padding: '8px 14px', borderRadius: '10px', border: '1px solid var(--line)' }}>
          <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink)' }}>เลือกงานวิ่ง:</label>
          <select 
            className="search" 
            style={{ width: '220px', padding: '6px 10px', fontSize: '0.85rem' }}
            value={selectedEventId} 
            onChange={(e) => {
              setSelectedEventId(e.target.value);
              setCatFilter('');
            }}
          >
            {events.length === 0 && <option value="">ไม่มีงานวิ่งในระบบ</option>}
            {events.map(ev => (
              <option key={ev.id} value={ev.id}>{ev.name}</option>
            ))}
          </select>
        </div>
      </div>
      
      {/* ── Toolbar & Ranking Mode Switch ── */}
      <div className="toolbar" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' }}>
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Mode Switcher */}
          <div style={{ display: 'flex', background: 'var(--bg-soft)', borderRadius: '9px', padding: '3px', border: '1px solid var(--line)' }}>
            <button 
              className={`btn ${rankMode === 'gun' ? 'btn-dark' : ''}`}
              style={{ padding: '6px 14px', fontSize: '13px', borderRadius: '7px', display: 'flex', alignItems: 'center', gap: '6px', border: 'none' }}
              onClick={() => setRankMode('gun')}
            >
              <Timer size={15} /> Gun Time (เวลาทางการ)
            </button>
            <button 
              className={`btn ${rankMode === 'chip' ? 'btn-dark' : ''}`}
              style={{ padding: '6px 14px', fontSize: '13px', borderRadius: '7px', display: 'flex', alignItems: 'center', gap: '6px', border: 'none' }}
              onClick={() => setRankMode('chip')}
            >
              <Clock size={15} /> Chip Time (เวลาจริง)
            </button>
          </div>

          <select className="search" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
            <option value="">ทุกระยะ</option>
            {availableCats.map(c => <option key={c} value={c}>{c}</option>)}
          </select>

          <select className="search" value={genderFilter} onChange={(e) => setGenderFilter(e.target.value)}>
            <option value="">ทุกเพศ</option>
            <option value="M">ชาย (Male)</option>
            <option value="F">หญิง (Female)</option>
          </select>
        </div>

        <button className="btn btn-dark" onClick={exportResultsCSV} style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <Download size={15} /> Export ผลการแข่งขัน (CSV)
        </button>
      </div>

      {/* ── Results Table ── */}
      <div className="card" style={{ overflow: 'auto' }}>
        <table>
          <thead>
            <tr>
              <th style={{ width: '65px', textAlign: 'center' }}>Rank</th>
              <th style={{ width: '100px' }}>BIB</th>
              <th>Name</th>
              <th>Cat.</th>
              <th>Gen.</th>
              <th>Check-in (Scan)</th>
              <th style={{ color: rankMode === 'gun' ? 'var(--ink)' : 'var(--ink-2)', fontWeight: rankMode === 'gun' ? 700 : 500 }}>
                {rankMode === 'gun' ? '🏆 Gun Time' : 'Gun Time'}
              </th>
              <th style={{ color: rankMode === 'chip' ? 'var(--ink)' : 'var(--ink-2)', fontWeight: rankMode === 'chip' ? 700 : 500 }}>
                {rankMode === 'chip' ? '⏱️ Chip Time' : 'Chip Time'}
              </th>
              <th style={{ width: '90px' }}></th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? filtered.map((r, i) => {
              const gunDur = getGunDuration(r);
              const chipDur = getChipDuration(r);

              return (
                <tr key={r.bib || r.id}>
                  <td style={{ textAlign: 'center', fontWeight: 700, fontSize: '16px', color: i === 0 ? '#d97706' : i === 1 ? '#4b5563' : i === 2 ? '#b45309' : 'inherit' }}>
                    {i === 0 ? '🥇 1' : i === 1 ? '🥈 2' : i === 2 ? '🥉 3' : i + 1}
                  </td>
                  <td className="mono" style={{ fontWeight: 600 }}>{r.bib}</td>
                  <td style={{ fontWeight: 500 }}>{r.name}</td>
                  <td><span className="badge">{r.cat}</span></td>
                  <td>{r.gender}</td>
                  <td className="mono" style={{ fontSize: '13px', color: 'var(--ink-2)' }}>{fmtTime(r.checkin)}</td>
                  <td className="mono" style={{ fontWeight: rankMode === 'gun' ? 700 : 500, fontSize: rankMode === 'gun' ? '15px' : '13.5px', color: rankMode === 'gun' ? 'var(--ink)' : 'var(--ink-2)' }}>
                    {fmtDur(gunDur)}
                  </td>
                  <td className="mono" style={{ fontWeight: rankMode === 'chip' ? 700 : 500, fontSize: rankMode === 'chip' ? '15px' : '13.5px', color: rankMode === 'chip' ? 'var(--start)' : 'var(--ink-2)' }}>
                    {fmtDur(chipDur)}
                  </td>
                  <td style={{ textAlign: 'right' }}>
                    <button className="btn btn-sm" onClick={() => setSelectedRunner(r)}>e-Slip</button>
                  </td>
                </tr>
              );
            }) : (
              <tr><td colSpan="9" className="empty">ยังไม่มีผลการแข่งขัน หรือไม่พบข้อมูลตามเงื่อนไข</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedRunner && (
        <ESlipModal 
          runner={selectedRunner} 
          overallRank={getRank(selectedRunner, rankings)}
          catRank={getRank(selectedRunner, rankings.filter(r => r.cat === selectedRunner.cat))}
          onClose={() => setSelectedRunner(null)} 
        />
      )}
    </div>
  );
}
