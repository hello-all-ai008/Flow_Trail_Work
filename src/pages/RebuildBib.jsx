import { useState, useMemo, useEffect } from 'react';
import { supabase } from '../lib/supabaseClient';
import { useRace } from '../context/RaceContext';
import { Filter, Save, RefreshCw, Download, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import AdvancedTable from '../components/AdvancedTable';

const getGenderCode = (g) => {
  if (!g) return '';
  const str = String(g).trim().toLowerCase();
  if (str.includes('หญิง') || str.includes('female') || str === 'f') {
    return 'F';
  }
  if (str.includes('ชาย') || str.includes('male') || str === 'm') {
    return 'M';
  }
  return g;
};

export default function RebuildBib() {
  const { addToast } = useRace(); // Just for toast messages
  const [events, setEvents] = useState([]);
  const [selectedEventId, setSelectedEventId] = useState('');
  
  const [runners, setRunners] = useState([]);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);

  // Filters
  const [filterCat, setFilterCat] = useState('');
  const [filterGender, setFilterGender] = useState('');
  const [filterAge, setFilterAge] = useState('');

  // Start BIB number
  const [startBib, setStartBib] = useState('1001');
  const [prefixFormat, setPrefixFormat] = useState('');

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

  // Fetch Runners
  useEffect(() => {
    if (!selectedEventId) return;
    async function fetchRunners() {
      setLoading(true);
      const { data } = await supabase.from('runners').select('*').eq('event_id', selectedEventId);
      if (data) setRunners(data);
      setLoading(false);
    }
    fetchRunners();
  }, [selectedEventId]);

  // Dynamic filter options
  const availableCats = useMemo(() => [...new Set(runners.map(r => r.cat).filter(Boolean))].sort(), [runners]);
  const availableAges = useMemo(() => [...new Set(runners.map(r => r.age).filter(Boolean))].sort(), [runners]);

  const filteredRunners = useMemo(() => {
    let result = runners.filter(r => {
      if (filterCat && r.cat !== filterCat) return false;
      if (filterGender) {
        const gCode = getGenderCode(r.gender);
        if (gCode !== filterGender && r.gender !== filterGender) return false;
      }
      if (filterAge && r.age !== filterAge) return false;
      return true;
    });

    // Sort alphabetically by name
    return result.sort((a, b) => (a.name || '').localeCompare((b.name || ''), 'th'));
  }, [runners, filterCat, filterGender, filterAge]);

  const assignments = useMemo(() => {
    const base = parseInt(startBib) || 1001;
    return filteredRunners.map((r, i) => {
      const genderCode = getGenderCode(r.gender);
      let prefix = prefixFormat
        .replace(/{GENDER}/gi, genderCode)
        .replace(/{SEX}/gi, genderCode)
        .replace(/{CATEGORY}/gi, r.cat || '')
        .replace(/{CAT}/gi, r.cat || '')
        .replace(/{AGE}/gi, r.age || '')
        .replace(/{NAT}/gi, r.nat || '')
        .replace(/{NATIONALITY}/gi, r.nat || '');
        
      return {
        id: r.id, // need ID for supabase update
        displayIndex: i + 1,
        oldBib: r.bib || 'N/A', // display 'N/A' if null
        newBib: prefix + String(base + i),
        name: r.name,
        cat: r.cat
      };
    });
  }, [filteredRunners, startBib, prefixFormat]);

  const columns = [
    { key: 'displayIndex', label: '#', defaultWidth: 70 },
    { key: 'name', label: 'Name', defaultWidth: 300, render: (val) => <span style={{ fontWeight: 500 }}>{val}</span> },
    { key: 'cat', label: 'Category', defaultWidth: 150, render: (val) => <span className="badge">{val}</span> },
    { key: 'oldBib', label: 'Old BIB', defaultWidth: 150, align: 'center', render: (val) => <span style={{ color: 'var(--muted)', textDecoration: 'line-through' }}>{val}</span> },
    { key: 'newBib', label: 'New BIB', defaultWidth: 150, align: 'center', render: (val) => <span style={{ color: 'var(--primary-dark)', fontWeight: 'bold' }}>{val}</span> },
  ];

  const handleSave = async () => {
    if (assignments.length === 0) return;
    if (window.confirm(`ยืนยันการเปลี่ยนหมายเลข BIB สำหรับนักวิ่ง ${assignments.length} ท่าน?`)) {
      setSaving(true);
      try {
        // Prepare bulk update via upsert or individual updates
        // Supabase REST API doesn't support bulk update natively unless using upsert
        // We'll update sequentially or using a stored procedure. Sequential for simplicity since max is usually a few thousand.
        // Actually, promise.all in chunks of 50 is better.
        
        const chunks = [];
        for (let i = 0; i < assignments.length; i += 50) {
          chunks.push(assignments.slice(i, i + 50));
        }

        for (const chunk of chunks) {
          await Promise.all(
            chunk.map(a => supabase.from('runners').update({ bib: a.newBib }).eq('id', a.id))
          );
        }
        
        addToast(`อัปเดตหมายเลข BIB สำเร็จ ${assignments.length} ท่าน`, false);
        // Refresh runners
        const { data } = await supabase.from('runners').select('*').eq('event_id', selectedEventId);
        if (data) setRunners(data);
      } catch (e) {
        console.error(e);
        addToast('เกิดข้อผิดพลาดในการบันทึก', true);
      } finally {
        setSaving(false);
      }
    }
  };

  return (
    <div className="page active">
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
        <div>
          <span className="eyebrow">Tools</span>
          <h1 style={{ marginBottom: '4px' }}>Gen BIB Number</h1>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>สร้างและกำหนดหมายเลข BIB ใหม่ให้กับนักวิ่งตามกลุ่มที่ต้องการ</p>
        </div>
        <div style={{ display: 'flex', gap: '8px' }}>
          <button 
            className="btn" 
            style={{ background: 'var(--primary)', color: '#000', display: 'flex', alignItems: 'center', gap: '6px', fontWeight: 600, padding: '8px 16px' }} 
            onClick={handleSave}
            disabled={assignments.length === 0 || saving || loading}
          >
            {saving ? <Loader2 size={16} className="spin" /> : <Save size={16} />} 
            {saving ? 'Saving...' : 'Save & Assign New BIBs'}
          </button>
          <Link to="/auto-bib" style={{ textDecoration: 'none' }}>
            <button className="btn" style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-soft)', color: 'var(--ink)', padding: '8px 16px' }}>
              <Download size={16} /> ไปหน้า Auto BIB Generator
            </button>
          </Link>
        </div>
      </div>

      {/* ── Settings Toolbar ── */}
      <div className="card" style={{ padding: '12px 16px', marginBottom: '1.25rem' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
          
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--text)' }}>
            <Filter size={16} />
            <span style={{ fontSize: '0.85rem', fontWeight: 600 }}>Filters:</span>
          </div>

          <div style={{ flex: '1 1 150px', minWidth: '150px' }}>
            <select className="search" style={{ width: '100%', padding: '6px 10px', fontSize: '0.85rem', borderColor: 'var(--primary)' }} value={selectedEventId} onChange={e => setSelectedEventId(e.target.value)}>
              {events.length === 0 && <option value="">(ไม่มีงานวิ่ง)</option>}
              {events.map(ev => <option key={ev.id} value={ev.id}>{ev.name}</option>)}
            </select>
          </div>

          <div style={{ width: '1px', height: '24px', background: 'var(--border)' }}></div>

          <div style={{ flex: '1 1 120px', minWidth: '100px' }}>
            <select className="search" style={{ width: '100%', padding: '6px 10px', fontSize: '0.85rem' }} value={filterCat} onChange={e => setFilterCat(e.target.value)}>
              <option value="">Category (ทั้งหมด)</option>
              {availableCats.map(cat => <option key={cat} value={cat}>{cat}</option>)}
            </select>
          </div>
          
          <div style={{ flex: '1 1 100px', minWidth: '100px' }}>
            <select className="search" style={{ width: '100%', padding: '6px 10px', fontSize: '0.85rem' }} value={filterGender} onChange={e => setFilterGender(e.target.value)}>
              <option value="">Gender (ทั้งหมด)</option>
              <option value="M">Male (ชาย)</option>
              <option value="F">Female (หญิง)</option>
            </select>
          </div>

          <div style={{ flex: '1 1 120px', minWidth: '100px' }}>
            <select className="search" style={{ width: '100%', padding: '6px 10px', fontSize: '0.85rem' }} value={filterAge} onChange={e => setFilterAge(e.target.value)}>
              <option value="">Age Group (ทั้งหมด)</option>
              {availableAges.map(age => <option key={age} value={age}>{age}</option>)}
            </select>
          </div>

          <div style={{ width: '1px', height: '24px', background: 'var(--border)', margin: '0 8px' }}></div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink)' }}>Prefix Format:</label>
            <input 
              type="text" 
              className="search" 
              style={{ width: '130px', padding: '6px 10px', fontSize: '0.9rem', color: 'var(--ink)' }} 
              value={prefixFormat} 
              onChange={e => setPrefixFormat(e.target.value)} 
              placeholder="เช่น {GENDER}"
              title="สามารถใช้ตัวแปร {GENDER} หรือ {CAT} ได้"
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <label style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink)' }}>Start BIB:</label>
            <input 
              type="number" 
              className="search" 
              style={{ width: '100px', padding: '6px 10px', fontSize: '0.9rem', fontWeight: 600, color: 'var(--primary-dark)', textAlign: 'center' }} 
              value={startBib} 
              onChange={e => setStartBib(e.target.value)} 
              placeholder="e.g. 1001"
            />
          </div>

        </div>
      </div>

      {/* ── Preview Data Table ── */}
      <div className="card" style={{ flex: 1, display: 'flex', flexDirection: 'column', overflow: 'hidden', padding: 0 }}>
        <div style={{ padding: '1rem 1.5rem', borderBottom: '1px solid var(--border)', background: 'var(--bg-soft)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <h3 style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', margin: 0, fontSize: '1.1rem' }}>
              <RefreshCw size={18} /> Preview New BIB Assignments
            </h3>
            <p style={{ margin: '0.25rem 0 0 0', color: 'var(--muted)', fontSize: '0.85rem' }}>
              นักวิ่งจะถูกจัดเรียงตามลำดับตัวอักษรของชื่อ (A-Z, ก-ฮ) ก่อนแจกหมายเลขใหม่
            </p>
          </div>
          <div style={{ background: 'var(--bg)', padding: '4px 12px', borderRadius: '20px', border: '1px solid var(--border)', fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink)' }}>
            Found: {filteredRunners.length} runners
          </div>
        </div>
        
        <div style={{ flex: 1, overflowY: 'auto' }}>
          {loading ? (
            <div style={{ textAlign: 'center', padding: '4rem', color: 'var(--muted)' }}>
              <Loader2 size={24} className="spin" style={{ margin: '0 auto 10px auto' }} />
              กำลังโหลดข้อมูล...
            </div>
          ) : (
            <AdvancedTable 
              columns={columns} 
              data={assignments} 
              pageSize={100} 
              maxHeight="100%" 
            />
          )}
        </div>
      </div>
    </div>
  );
}
