import { useState, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useRace } from '../context/RaceContext';

export default function RunnersList() {
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  
  const [categories, setCategories] = useState([]);
  const [runners, setRunners] = useState([]);
  
  const [search, setSearch] = useState('');
  const [catFilter, setCatFilter] = useState('');
  const [loading, setLoading] = useState(false);

  // Fetch Events
  useEffect(() => {
    async function fetchEvents() {
      const { data } = await supabase.from('events').select('id, name').order('start_date', { ascending: false });
      if (data && data.length > 0) {
        setEvents(data);
        setSelectedEventId(data[0].id);
      }
    }
    fetchEvents();
  }, []);

  // Fetch Categories & Runners on Event change
  useEffect(() => {
    if (!selectedEventId) return;
    async function fetchData() {
      setLoading(true);
      const { data: catData } = await supabase.from('categories').select('name').eq('event_id', selectedEventId);
      if (catData) setCategories(catData.map(c => c.name));
      
      const { data: runData } = await supabase.from('runners').select('*').eq('event_id', selectedEventId);
      if (runData) setRunners(runData);
      setLoading(false);
    }
    fetchData();
  }, [selectedEventId]);

  const statusOf = (r) => {
    // Basic status logic based on checkin/finish (assuming these exist in Supabase or we fallback)
    if(r.finish) return {cls:'b-fin', txt:'Finished'};
    // if(r.cps && Object.keys(r.cps).length) return {cls:'b-cp', txt:'At '+Object.keys(r.cps).sort().pop()};
    if(r.checkin) return {cls:'b-start', txt:'Checked-in'};
    if (r.registration_status) return {cls:'b-reg', txt: r.registration_status};
    return {cls:'b-reg', txt:'Registered'};
  };

  const filtered = runners.filter(r => {
    const matchSearch = search ? (r.bib?.includes(search) || r.name?.toLowerCase().includes(search.toLowerCase())) : true;
    const matchCat = catFilter ? r.cat === catFilter : true;
    return matchSearch && matchCat;
  });

  const exportCSV = () => {
    const head = "BIB,Name,Gender,Age,Category,Nationality,Status,Check-in,Finish\n";
    const body = filtered.map(r => {
      const s = statusOf(r).txt;
      const ci = r.checkin ? new Date(r.checkin).toTimeString().slice(0,8) : '';
      const f = r.finish ? new Date(r.finish).toTimeString().slice(0,8) : '';
      return `${r.bib},${r.name},${r.gender},${r.age},${r.cat},${r.nat},${s},${ci},${f}`;
    }).join('\n');
    
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(["\uFEFF"+head+body], {type:'text/csv;charset=utf-8'}));
    a.download = `runners_${Date.now()}.csv`;
    a.click();
  };

  return (
    <div className="page active">
      <div className="page-head">
        <span className="eyebrow">Database</span>
        <h1>รายชื่อนักวิ่ง</h1>
        <p>ฐานข้อมูลผู้สมัคร — ค้นหาจาก BIB หรือชื่อเพื่อตรวจสอบสถานะ</p>
      </div>

      <div className="toolbar" style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
        <select 
          className="search" 
          value={selectedEventId} 
          onChange={(e) => {
            setSelectedEventId(e.target.value);
            setCatFilter('');
          }}
        >
          {events.length === 0 && <option value="">ไม่มีงานวิ่ง</option>}
          {events.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
        </select>

        <input 
          className="search" 
          placeholder="ค้นหา BIB, ชื่อ-นามสกุล…" 
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="search" value={catFilter} onChange={(e) => setCatFilter(e.target.value)}>
          <option value="">ทุกระยะ</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>
        <button className="btn" onClick={exportCSV}>Export CSV</button>
      </div>

      <div className="card" style={{overflow: 'auto', minHeight: '300px', position: 'relative'}}>
        {loading && (
          <div style={{ position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, background: 'rgba(255,255,255,0.7)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
            กำลังโหลดข้อมูล...
          </div>
        )}
        <table>
          <thead>
            <tr>
              <th>BIB</th>
              <th>Name</th>
              <th>Cat.</th>
              <th>Gen.</th>
              <th>Age</th>
              <th>Nat.</th>
              <th>Status</th>
            </tr>
          </thead>
          <tbody>
            {filtered.length > 0 ? filtered.map(r => {
              const s = statusOf(r);
              return (
                <tr key={r.id || r.bib}>
                  <td className="mono" style={{fontWeight: 600}}>{r.bib}</td>
                  <td>{r.name}</td>
                  <td className="mono">{r.cat}</td>
                  <td>{r.gender}</td>
                  <td className="mono">{r.age}</td>
                  <td>{r.nat}</td>
                  <td>
                    <span className={`badge ${s.cls}`}>
                      <span className="dot"></span>{s.txt}
                    </span>
                  </td>
                </tr>
              )
            }) : (
              <tr><td colSpan="7" className="empty">ไม่พบข้อมูล</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
