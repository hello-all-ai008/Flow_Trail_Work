import { useState, useEffect } from 'react';
import { useRace } from '../context/RaceContext';
import { supabase } from '../lib/supabaseClient';

export default function EventManager() {
  const { addToast } = useRace();
  const [events, setEvents] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // Form State
  const [formData, setFormData] = useState({
    id: null,
    name: '',
    start_date: '',
    end_date: '',
    status: 'DRAFT'
  });

  // Fetch all events on mount
  useEffect(() => {
    fetchEvents();
  }, []);

  const fetchEvents = async () => {
    setIsLoading(true);
    try {
      const { data, error } = await supabase
        .from('events')
        .select('*')
        .order('start_date', { ascending: false });

      if (error) throw error;
      setEvents(data || []);
    } catch (err) {
      console.error('Fetch events error:', err);
      addToast(`ดึงข้อมูลไม่สำเร็จ: ${err.message}`, true);
    } finally {
      setIsLoading(false);
    }
  };

  const handleInputChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSelectEvent = (evt) => {
    setFormData({
      id: evt.id,
      name: evt.name,
      start_date: evt.start_date,
      end_date: evt.end_date,
      status: evt.status
    });
  };

  const handleClearForm = () => {
    setFormData({
      id: null,
      name: '',
      start_date: '',
      end_date: '',
      status: 'DRAFT'
    });
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!formData.name || !formData.start_date || !formData.end_date) {
      addToast('กรุณากรอกข้อมูลสำคัญให้ครบถ้วน (ชื่อ, วันเริ่มต้น, วันสิ้นสุด)', true);
      return;
    }

    setIsSaving(true);
    try {
      if (formData.id) {
        // Update existing event
        const { error } = await supabase
          .from('events')
          .update({
            name: formData.name,
            start_date: formData.start_date,
            end_date: formData.end_date,
            status: formData.status
          })
          .eq('id', formData.id);

        if (error) throw error;
        addToast('อัปเดตข้อมูลงานวิ่งสำเร็จ!', false);
      } else {
        // Insert new event
        const { error } = await supabase
          .from('events')
          .insert([{
            name: formData.name,
            start_date: formData.start_date,
            end_date: formData.end_date,
            status: formData.status
          }]);

        if (error) throw error;
        addToast('สร้างงานวิ่งใหม่สำเร็จ!', false);
      }

      handleClearForm();
      fetchEvents();
    } catch (err) {
      console.error('Save event error:', err);
      addToast(`บันทึกไม่สำเร็จ: ${err.message}`, true);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (id, name) => {
    if (!window.confirm(`คุณต้องการลบงานวิ่ง "${name}" ใช่หรือไม่?\nการลบจะทำให้ข้อมูลนักวิ่งและอื่นๆ ที่เกี่ยวข้องหายไปทั้งหมด!`)) {
      return;
    }

    try {
      const { error } = await supabase
        .from('events')
        .delete()
        .eq('id', id);

      if (error) throw error;
      addToast('ลบงานวิ่งสำเร็จ', false);
      if (formData.id === id) {
        handleClearForm();
      }
      fetchEvents();
    } catch (err) {
      console.error('Delete event error:', err);
      addToast(`ลบข้อมูลไม่สำเร็จ: ${err.message}`, true);
    }
  };

  return (
    <div className="page active" style={{ padding: '24px 32px' }}>
      <div className="page-head" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '1rem' }}>
        <div>
          <span className="eyebrow">System Config</span>
          <h1 style={{ marginBottom: '4px' }}>จัดการงานวิ่ง (Event Management)</h1>
          <p style={{ margin: 0, fontSize: '0.9rem' }}>เพิ่ม แก้ไข หรือลบ งานวิ่งในระบบ</p>
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr', gap: '24px', alignItems: 'start' }}>
        
        {/* LEFT COLUMN: Event Form */}
        <div className="card card-pad" style={{ background: 'var(--bg-soft)' }}>
          <h2 style={{ fontSize: '18px', margin: '0 0 16px 0' }}>
            {formData.id ? '✏️ แก้ไขงานวิ่ง' : '✨ สร้างงานวิ่งใหม่'}
          </h2>
          
          <form onSubmit={handleSave} style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600, color: 'var(--ink)' }}>
                ชื่องาน (Event Name) <span style={{color: 'var(--warn)'}}>*</span>
              </label>
              <input 
                type="text" 
                className="search" 
                name="name" 
                value={formData.name} 
                onChange={handleInputChange} 
                placeholder="เช่น Baanpong 2026" 
                required 
                style={{ width: '100%', padding: '10px' }} 
              />
            </div>
            
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '16px' }}>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600, color: 'var(--ink)' }}>
                  วันเริ่มต้น (Start Date) <span style={{color: 'var(--warn)'}}>*</span>
                </label>
                <input 
                  type="date" 
                  className="search" 
                  name="start_date" 
                  value={formData.start_date} 
                  onChange={handleInputChange} 
                  required 
                  style={{ width: '100%', padding: '10px' }} 
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600, color: 'var(--ink)' }}>
                  วันสิ้นสุด (End Date) <span style={{color: 'var(--warn)'}}>*</span>
                </label>
                <input 
                  type="date" 
                  className="search" 
                  name="end_date" 
                  value={formData.end_date} 
                  onChange={handleInputChange} 
                  required 
                  style={{ width: '100%', padding: '10px' }} 
                />
              </div>
            </div>

            <div>
              <label style={{ display: 'block', fontSize: '0.85rem', marginBottom: '4px', fontWeight: 600, color: 'var(--ink)' }}>
                สถานะ (Status) <span style={{color: 'var(--warn)'}}>*</span>
              </label>
              <select 
                className="search" 
                name="status" 
                value={formData.status} 
                onChange={handleInputChange} 
                required 
                style={{ width: '100%', padding: '10px' }}
              >
                <option value="DRAFT">DRAFT (ฉบับร่าง/ซ่อนอยู่)</option>
                <option value="PUBLISHED">PUBLISHED (กำลังเผยแพร่/ใช้งานจริง)</option>
                <option value="COMPLETED">COMPLETED (งานจบแล้ว)</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: '12px', marginTop: '16px' }}>
              <button 
                type="submit" 
                className="btn" 
                disabled={isSaving}
                style={{ background: 'var(--primary)', color: '#000', flex: 1, padding: '10px', fontSize: '1rem', fontWeight: 600, border: 'none', cursor: isSaving ? 'not-allowed' : 'pointer' }}
              >
                {isSaving ? 'กำลังบันทึก...' : (formData.id ? 'บันทึกการแก้ไข' : 'สร้างงานใหม่')}
              </button>
              
              {formData.id && (
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={() => handleDelete(formData.id, formData.name)}
                    style={{ background: '#fee2e2', color: '#b91c1c', padding: '10px', fontSize: '1rem', fontWeight: 600, border: 'none', cursor: 'pointer' }}
                  >
                    ลบงานวิ่ง
                  </button>
                  <button 
                    type="button" 
                    className="btn" 
                    onClick={handleClearForm}
                    style={{ background: 'var(--border)', color: 'var(--ink)', padding: '10px', fontSize: '1rem', fontWeight: 600, border: 'none', cursor: 'pointer' }}
                  >
                    ยกเลิก
                  </button>
                </div>
              )}
            </div>
          </form>
        </div>

        {/* RIGHT COLUMN: Event List */}
        <div className="card card-pad">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h2 style={{ fontSize: '18px', margin: 0 }}>รายชื่องานวิ่งทั้งหมด</h2>
            <button className="btn" onClick={fetchEvents} style={{ padding: '6px 12px', fontSize: '0.8rem', background: 'var(--line)', color: 'var(--ink)' }}>
              🔄 รีเฟรช
            </button>
          </div>

          {isLoading ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--ink-2)' }}>กำลังโหลดข้อมูล...</div>
          ) : events.length === 0 ? (
            <div style={{ textAlign: 'center', padding: '2rem', color: 'var(--ink-2)', border: '2px dashed var(--line)', borderRadius: '8px' }}>
              ไม่พบข้อมูลงานวิ่งในระบบ
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
              {events.map(evt => (
                <div 
                  key={evt.id} 
                  style={{ 
                    border: `1px solid ${formData.id === evt.id ? 'var(--primary)' : 'var(--line)'}`, 
                    borderRadius: '8px', 
                    padding: '16px',
                    background: formData.id === evt.id ? 'var(--bg-soft)' : 'transparent',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    transition: 'all 0.2s'
                  }}
                >
                  <div>
                    <h3 style={{ margin: '0 0 4px 0', fontSize: '16px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                      {evt.name}
                      <span style={{ 
                        fontSize: '11px', 
                        padding: '2px 8px', 
                        borderRadius: '12px', 
                        background: evt.status === 'PUBLISHED' ? '#dcfce7' : evt.status === 'COMPLETED' ? '#e2e8f0' : '#fef9c3',
                        color: evt.status === 'PUBLISHED' ? '#166534' : evt.status === 'COMPLETED' ? '#475569' : '#854d0e'
                      }}>
                        {evt.status}
                      </span>
                    </h3>
                    <div style={{ fontSize: '13px', color: 'var(--ink-2)' }}>
                      เริ่ม: {evt.start_date} | สิ้นสุด: {evt.end_date}
                    </div>
                  </div>
                  
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <button 
                      onClick={() => handleSelectEvent(evt)}
                      style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--border)', background: '#fff', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}
                    >
                      แก้ไข
                    </button>
                    <button 
                      onClick={() => handleDelete(evt.id, evt.name)}
                      style={{ padding: '6px 12px', borderRadius: '6px', border: '1px solid var(--border)', background: '#fee2e2', color: '#b91c1c', cursor: 'pointer', fontSize: '13px', fontWeight: 600 }}
                    >
                      ลบ
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

      </div>
    </div>
  );
}
