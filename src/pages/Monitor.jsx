import { useMemo, useState, useEffect } from 'react';
import { useRace } from '../context/RaceContext';
import { Filter, Activity, Clock, MapPin, Search, LayoutGrid, ChevronLeft, ChevronRight } from 'lucide-react';

export default function Monitor() {
  const { scanLog, runners } = useRace();
  
  // Filters
  const [filterCat, setFilterCat] = useState('');
  const [filterAge, setFilterAge] = useState('');
  const [searchBib, setSearchBib] = useState('');
  const [layoutMode, setLayoutMode] = useState('auto'); // auto, 1x2, 2x2, 3x2, 3x3, 4x4
  const [page, setPage] = useState(0);

  // Get available options for filters
  const availableCats = useMemo(() => [...new Set(runners.map(r => r.cat).filter(Boolean))].sort(), [runners]);
  const availableAges = useMemo(() => [...new Set(runners.map(r => r.age).filter(Boolean))].sort(), [runners]);

  const groupedLogs = useMemo(() => {
    const runnerMap = new Map();
    runners.forEach(r => {
      runnerMap.set(r.bib, r);
    });

    const groups = {};
    
    scanLog.forEach(log => {
      const runner = runnerMap.get(log.bib);
      if (runner) {
        // Apply search filter if active
        if (searchBib && !log.bib.includes(searchBib) && !runner.name.toLowerCase().includes(searchBib.toLowerCase())) {
          return;
        }

        const groupKey = `${runner.cat} | ${runner.age}`;
        if (!groups[groupKey]) {
          groups[groupKey] = {
            cat: runner.cat,
            age: runner.age,
            logs: []
          };
        }
        groups[groupKey].logs.push({ ...log, runner });
      }
    });

    return Object.keys(groups)
      .sort()
      .map(key => ({
        key,
        cat: groups[key].cat,
        age: groups[key].age,
        // Keep the latest 20 logs per group for the live feed
        logs: groups[key].logs.slice(0, 20)
      }));
  }, [scanLog, runners, searchBib]);

  // Filter visible groups
  const allFilteredGroups = useMemo(() => {
    return groupedLogs.filter(g => {
      if (filterCat && g.cat !== filterCat) return false;
      if (filterAge && g.age !== filterAge) return false;
      return true;
    });
  }, [groupedLogs, filterCat, filterAge]);

  // Reset page when filters or layout change
  useEffect(() => {
    setPage(0);
  }, [filterCat, filterAge, searchBib, layoutMode]);

  // Pagination and Layout logic
  const { visibleGroups, totalPages, isFixedLayout, cols, rows } = useMemo(() => {
    if (layoutMode === 'auto') {
      return { visibleGroups: allFilteredGroups, totalPages: 1, isFixedLayout: false, cols: 0, rows: 0 };
    }
    
    const [c, r] = layoutMode.split('x').map(Number);
    const pageSize = c * r;
    const total = Math.ceil(allFilteredGroups.length / pageSize) || 1;
    const safePage = Math.min(page, total - 1);
    const start = safePage * pageSize;
    const end = start + pageSize;
    
    return {
      visibleGroups: allFilteredGroups.slice(start, end),
      totalPages: total,
      isFixedLayout: true,
      cols: c,
      rows: r
    };
  }, [allFilteredGroups, layoutMode, page]);

  const fmtTime = (ts) => {
    if (!ts) return '';
    const d = new Date(ts);
    return d.toTimeString().slice(0, 8);
  };

  const gridStyle = isFixedLayout 
    ? {
        display: 'grid',
        gridTemplateColumns: `repeat(${cols}, 1fr)`,
        gridTemplateRows: `repeat(${rows}, 1fr)`,
        gap: '12px',
        height: '100%',
      }
    : {
        display: 'grid', 
        gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', 
        gap: '20px'
      };

  return (
    <div className="page active" style={{ display: 'flex', flexDirection: 'column', height: '100vh', padding: '1.25rem', boxSizing: 'border-box', overflow: 'hidden' }}>
      {/* Header */}
      <div className="page-head" style={{ marginBottom: '1.25rem', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <span className="eyebrow" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Activity size={14} className="pulse-icon" style={{ color: 'var(--start)' }} /> Real-time Feed
          </span>
          <h1 style={{ marginBottom: '4px' }}>Category Monitor</h1>
          <p style={{ margin: 0, fontSize: '0.9rem', color: 'var(--ink-2)' }}>ติดตามความเคลื่อนไหวของนักวิ่งแบบ Real-time แยกตามรุ่นและช่วงอายุ</p>
        </div>
        
        {/* Quick Stats */}
        <div style={{ display: 'flex', gap: '16px', background: 'var(--bg-soft)', padding: '12px 20px', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase' }}>Active Groups</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--primary)' }}>{allFilteredGroups.length}</div>
          </div>
          <div style={{ width: '1px', background: 'var(--line)' }}></div>
          <div style={{ textAlign: 'center' }}>
            <div style={{ fontSize: '0.75rem', color: 'var(--ink-2)', fontWeight: 600, textTransform: 'uppercase' }}>Total Scans</div>
            <div style={{ fontSize: '1.5rem', fontWeight: 700 }}>{scanLog.length}</div>
          </div>
        </div>
      </div>

      {/* Top Filter Bar */}
      <div className="card" style={{ padding: '10px 16px', marginBottom: '1.25rem', display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: 'var(--ink-2)', fontWeight: 600, marginRight: '4px' }}>
          <Filter size={16} /> Filters:
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>Category:</label>
          <select className="search" style={{ padding: '6px 12px', minWidth: '120px', fontSize: '0.85rem' }} value={filterCat} onChange={e => setFilterCat(e.target.value)}>
            <option value="">ทั้งหมด (All)</option>
            {availableCats.map(c => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
          <label style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>Age Group:</label>
          <select className="search" style={{ padding: '6px 12px', minWidth: '120px', fontSize: '0.85rem' }} value={filterAge} onChange={e => setFilterAge(e.target.value)}>
            <option value="">ทั้งหมด (All)</option>
            {availableAges.map(a => <option key={a} value={a}>{a}</option>)}
          </select>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginLeft: '12px', paddingLeft: '12px', borderLeft: '1px solid var(--line)' }}>
          <LayoutGrid size={16} style={{ color: 'var(--ink-2)' }} />
          <label style={{ fontSize: '0.8rem', color: 'var(--ink-2)' }}>Layout:</label>
          <select className="search" style={{ padding: '6px 12px', fontSize: '0.85rem', fontWeight: 600, color: 'var(--primary)', borderColor: 'var(--primary)' }} value={layoutMode} onChange={e => setLayoutMode(e.target.value)}>
            <option value="auto">Auto Fit (Scroll)</option>
            <option value="1x2">1x2 (2 Panes)</option>
            <option value="2x2">2x2 (4 Panes)</option>
            <option value="3x2">3x2 (6 Panes)</option>
            <option value="3x3">3x3 (9 Panes)</option>
            <option value="4x4">4x4 (16 Panes)</option>
          </select>
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ display: 'flex', alignItems: 'center', position: 'relative' }}>
          <Search size={14} style={{ position: 'absolute', left: '10px', color: 'var(--ink-2)' }} />
          <input 
            type="text" 
            className="search" 
            placeholder="ค้นหา BIB หรือชื่อ..." 
            style={{ paddingLeft: '30px', width: '160px', fontSize: '0.85rem' }}
            value={searchBib}
            onChange={e => setSearchBib(e.target.value)}
          />
        </div>
      </div>

      {/* Grid Content */}
      <div style={{ flex: 1, overflowY: isFixedLayout ? 'hidden' : 'auto', paddingRight: '4px', minHeight: 0 }}>
        <div style={gridStyle}>
          {visibleGroups.map(group => (
            <div key={group.key} className="card" style={{ display: 'flex', flexDirection: 'column', overflow: 'hidden', border: '1px solid var(--border)', boxShadow: '0 4px 12px rgba(0,0,0,0.03)', height: '100%' }}>
              
              {/* Card Header */}
              <div style={{ background: 'linear-gradient(135deg, var(--bg-soft) 0%, var(--bg) 100%)', padding: isFixedLayout ? '10px 12px' : '16px', borderBottom: '1px solid var(--line)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexShrink: 0 }}>
                <div>
                  <div style={{ fontSize: isFixedLayout ? '0.65rem' : '0.75rem', fontWeight: 600, color: 'var(--ink-2)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>{group.cat}</div>
                  <h3 style={{ margin: '2px 0 0', fontSize: isFixedLayout ? '0.9rem' : '1.1rem', color: 'var(--ink)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{group.age}</h3>
                </div>
                <div style={{ background: 'var(--ink)', color: '#fff', fontSize: '0.7rem', fontWeight: 600, padding: '2px 8px', borderRadius: '12px', display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                  <Activity size={10} /> {group.logs.length}
                </div>
              </div>

              {/* Card Body - List View */}
              <div style={{ padding: '0', flex: 1, overflowY: 'auto', minHeight: 0 }}>
                {group.logs.length === 0 ? (
                  <div style={{ padding: '20px', textAlign: 'center', color: 'var(--ink-2)' }}>
                    <div style={{ marginBottom: '8px' }}><Clock size={20} style={{ opacity: 0.5 }} /></div>
                    <span style={{ fontSize: '0.8rem' }}>ยังไม่มีข้อมูล</span>
                  </div>
                ) : (
                  <ul style={{ listStyle: 'none', margin: 0, padding: 0 }}>
                    {group.logs.map((log, idx) => (
                      <li 
                        key={idx} 
                        style={{ 
                          padding: isFixedLayout ? '8px 12px' : '12px 16px', 
                          borderBottom: '1px solid var(--line)', 
                          display: 'flex', 
                          alignItems: 'center', 
                          gap: '10px',
                          background: log.ok ? 'transparent' : 'rgba(217, 65, 65, 0.05)',
                          transition: 'background 0.2s'
                        }}
                      >
                        {/* Status/Station Indicator */}
                        <div style={{ 
                          width: isFixedLayout ? '32px' : '40px', 
                          height: isFixedLayout ? '32px' : '40px', 
                          borderRadius: '8px', 
                          background: log.ok ? 'var(--bg-soft)' : 'var(--warn)',
                          color: log.ok ? 'var(--ink)' : '#fff',
                          display: 'flex', 
                          flexDirection: 'column',
                          alignItems: 'center', 
                          justifyContent: 'center',
                          flexShrink: 0
                        }}>
                          {log.ok ? <MapPin size={isFixedLayout ? 12 : 16} style={{ opacity: 0.7 }} /> : <span style={{ fontWeight: 700, fontSize: isFixedLayout ? '0.8rem' : '1rem' }}>!</span>}
                          <span style={{ fontSize: '0.55rem', fontWeight: 700, marginTop: '2px' }}>{log.station}</span>
                        </div>
                        
                        {/* Runner Info */}
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '2px' }}>
                            <span style={{ fontWeight: 700, fontSize: isFixedLayout ? '0.85rem' : '0.95rem' }}>{log.bib}</span>
                            <span style={{ fontSize: isFixedLayout ? '0.75rem' : '0.85rem', color: 'var(--ink-2)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{log.runner.name}</span>
                          </div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: isFixedLayout ? '0.65rem' : '0.75rem', color: 'var(--ink-2)', fontFamily: 'var(--mono)' }}>
                            <Clock size={10} /> {fmtTime(log.time)}
                          </div>
                        </div>

                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          ))}

          {allFilteredGroups.length === 0 && (
            <div style={{ gridColumn: '1 / -1', padding: '60px 20px', textAlign: 'center', color: 'var(--ink-2)', background: 'var(--bg-soft)', borderRadius: '16px', border: '2px dashed var(--line)' }}>
              <Filter size={32} style={{ opacity: 0.3, marginBottom: '12px' }} />
              <h3 style={{ margin: '0 0 4px', color: 'var(--ink)' }}>ไม่พบข้อมูล</h3>
              <p style={{ margin: 0, fontSize: '0.9rem' }}>ลองปรับฟิลเตอร์หรือรอรับข้อมูลสแกนเพิ่มเติม</p>
            </div>
          )}
        </div>
      </div>

      {/* Pagination (Only for fixed layouts) */}
      {isFixedLayout && totalPages > 1 && (
        <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', gap: '16px', marginTop: '16px', padding: '10px', background: 'var(--bg-soft)', borderRadius: '12px', border: '1px solid var(--border)' }}>
          <button 
            className="icon-btn" 
            disabled={page === 0} 
            onClick={() => setPage(p => p - 1)}
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '6px', borderRadius: '8px', cursor: page === 0 ? 'not-allowed' : 'pointer', opacity: page === 0 ? 0.5 : 1 }}
          >
            <ChevronLeft size={18} />
          </button>
          
          <div style={{ fontSize: '0.85rem', fontWeight: 600, color: 'var(--ink)' }}>
            Page {page + 1} of {totalPages}
          </div>

          <button 
            className="icon-btn" 
            disabled={page >= totalPages - 1} 
            onClick={() => setPage(p => p + 1)}
            style={{ background: 'var(--bg)', border: '1px solid var(--border)', padding: '6px', borderRadius: '8px', cursor: page >= totalPages - 1 ? 'not-allowed' : 'pointer', opacity: page >= totalPages - 1 ? 0.5 : 1 }}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}
    </div>
  );
}
