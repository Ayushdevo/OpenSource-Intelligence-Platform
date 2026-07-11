import React, { useState } from 'react';
import { Plus, Trash2, Shield, Info, AlertTriangle } from 'lucide-react';

export interface Target {
  id: string;
  type: 'domain' | 'email' | 'username' | 'name' | 'phone';
  value: string;
  notes: string;
  confidence: 'high' | 'medium' | 'low';
  addedAt: string;
}

interface TargetManagerProps {
  targets: Target[];
  setTargets: React.Dispatch<React.SetStateAction<Target[]>>;
}

export const TargetManager: React.FC<TargetManagerProps> = ({ targets, setTargets }) => {
  const [type, setType] = useState<Target['type']>('domain');
  const [value, setValue] = useState('');
  const [notes, setNotes] = useState('');
  const [confidence, setConfidence] = useState<Target['confidence']>('high');

  const handleAdd = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;

    const newTarget: Target = {
      id: Date.now().toString(),
      type,
      value: value.trim(),
      notes: notes.trim() || 'No notes provided.',
      confidence,
      addedAt: new Date().toLocaleDateString(),
    };

    setTargets([newTarget, ...targets]);
    setValue('');
    setNotes('');
  };

  const handleDelete = (id: string) => {
    setTargets(targets.filter(t => t.id !== id));
  };

  const handleResetDemo = () => {
    const demoTargets: Target[] = [
      {
        id: 'demo-1',
        type: 'domain',
        value: 'nebulasec-simulated.io',
        notes: 'Primary investigation domain. Found in domain registries.',
        confidence: 'high',
        addedAt: new Date().toLocaleDateString(),
      },
      {
        id: 'demo-2',
        type: 'name',
        value: 'Elias Thorne',
        notes: 'Target CEO. Profile active on LinkedIn.',
        confidence: 'high',
        addedAt: new Date().toLocaleDateString(),
      },
      {
        id: 'demo-3',
        type: 'email',
        value: 'e.thorne@nebulasec-simulated.io',
        notes: 'Confirmed corporate email address.',
        confidence: 'high',
        addedAt: new Date().toLocaleDateString(),
      },
      {
        id: 'demo-4',
        type: 'username',
        value: 'ethorne_88',
        notes: 'Frequently reused handle on Git platforms.',
        confidence: 'medium',
        addedAt: new Date().toLocaleDateString(),
      }
    ];
    setTargets(demoTargets);
  };

  return (
    <div style={styles.container}>
      <div>
        <h2 className="neon-glow-cyan" style={styles.title}>TARGET MANAGER</h2>
        <p style={styles.subtitle}>
          Ingest and organize your Seed Data and Indicators of Compromise (IoCs). These targets will automatically feed into the Relationship Graph, Dork Builder, and Report compile modules.
        </p>
      </div>

      <div className="grid-2">
        {/* Form Panel */}
        <div className="cyber-panel">
          <h3 style={styles.panelTitle}>
            <Plus size={18} color="var(--accent-cyan)" /> ADD NEW TARGET INDICATOR
          </h3>
          <form onSubmit={handleAdd} style={styles.form}>
            <div className="grid-2" style={{ gap: '1rem', marginBottom: '1rem' }}>
              <div>
                <label className="cyber-label">Indicator Type</label>
                <select 
                  value={type} 
                  onChange={(e) => setType(e.target.value as Target['type'])}
                  className="cyber-select"
                >
                  <option value="domain">Domain / URL</option>
                  <option value="email">Email Address</option>
                  <option value="username">Username / Handle</option>
                  <option value="name">Name / Entity</option>
                  <option value="phone">Phone Number</option>
                </select>
              </div>

              <div>
                <label className="cyber-label">Confidence level</label>
                <select 
                  value={confidence} 
                  onChange={(e) => setConfidence(e.target.value as Target['confidence'])}
                  className="cyber-select"
                >
                  <option value="high">High Confidence</option>
                  <option value="medium">Medium Confidence</option>
                  <option value="low">Low Confidence</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '1rem' }}>
              <label className="cyber-label">Value</label>
              <input
                type="text"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={
                  type === 'domain' ? 'example.com' :
                  type === 'email' ? 'target@domain.com' :
                  type === 'username' ? 'alias_88' :
                  type === 'name' ? 'Jane Doe' : '+1-555-0100'
                }
                className="cyber-input"
                required
              />
            </div>

            <div style={{ marginBottom: '1.5rem' }}>
              <label className="cyber-label">Notes / Source Evidence</label>
              <textarea
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Where was this discovered? Any relevant background details..."
                className="cyber-input"
                style={{ height: '80px', resize: 'vertical' }}
              />
            </div>

            <div style={{ display: 'flex', gap: '1rem' }}>
              <button type="submit" className="cyber-btn cyber-btn-primary" style={{ flex: 1 }}>
                INGEST TARGET
              </button>
              <button 
                type="button" 
                onClick={handleResetDemo} 
                className="cyber-btn"
                style={{ borderColor: 'var(--accent-orange)', color: 'var(--accent-orange)' }}
              >
                LOAD DEMO DATA
              </button>
            </div>
          </form>
        </div>

        {/* Info panel */}
        <div className="cyber-panel" style={styles.infoPanel}>
          <h3 style={styles.panelTitle}>
            <Info size={18} color="var(--accent-orange)" /> METHODOLOGY ADVISORY
          </h3>
          <div style={styles.infoContent}>
            <div style={styles.infoItem}>
              <Shield size={20} color="var(--accent-cyan)" />
              <div>
                <strong style={{ color: 'var(--accent-cyan)' }}>Passive Reconnaissance</strong>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  All analysis conducted through this interface uses cached data queries. Ensure you do not engage in active scanning (port queries, directory bruteforcing) directly on the target's live hosts.
                </p>
              </div>
            </div>
            <div style={styles.infoItem}>
              <AlertTriangle size={20} color="var(--accent-orange)" />
              <div>
                <strong style={{ color: 'var(--accent-orange)' }}>Target Correlation</strong>
                <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginTop: '4px' }}>
                  Linking high-confidence domains with lower-confidence usernames builds the pivot points needed to map the human digital exhaust (social sites, code commits).
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Target Table */}
      <div className="cyber-panel" style={{ marginTop: '1.5rem' }}>
        <div style={styles.tableHeader}>
          <h3 style={styles.panelTitle}>INGESTED ACTIVE INDICATORS ({targets.length})</h3>
          {targets.length > 0 && (
            <button 
              onClick={() => setTargets([])} 
              className="cyber-btn cyber-btn-danger"
              style={{ padding: '0.4rem 1rem', fontSize: '0.75rem' }}
            >
              CLEAR ALL
            </button>
          )}
        </div>

        {targets.length === 0 ? (
          <div style={styles.emptyState}>
            <p>No target indicators currently active in this workspace.</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '6px' }}>
              Click "LOAD DEMO DATA" above or enter a custom indicator to begin mapping the footprint.
            </p>
          </div>
        ) : (
          <div style={styles.tableContainer}>
            <table style={styles.table}>
              <thead>
                <tr>
                  <th style={styles.th}>Type</th>
                  <th style={styles.th}>Value</th>
                  <th style={styles.th}>Confidence</th>
                  <th style={styles.th}>Notes / Discovery Path</th>
                  <th style={styles.th}>Added</th>
                  <th style={styles.th}>Action</th>
                </tr>
              </thead>
              <tbody>
                {targets.map((target) => (
                  <tr key={target.id} style={styles.tr}>
                    <td style={styles.td}>
                      <span className="mono" style={{ textTransform: 'uppercase', color: 'var(--accent-cyan)' }}>
                        {target.type}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span className="mono" style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
                        {target.value}
                      </span>
                    </td>
                    <td style={styles.td}>
                      <span className={`cyber-badge cyber-badge-${
                        target.confidence === 'high' ? 'green' : 
                        target.confidence === 'medium' ? 'orange' : 'red'
                      }`}>
                        {target.confidence}
                      </span>
                    </td>
                    <td style={{ ...styles.td, color: 'var(--text-secondary)', fontSize: '0.85rem' }}>
                      {target.notes}
                    </td>
                    <td className="mono" style={{ ...styles.td, color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                      {target.addedAt}
                    </td>
                    <td style={styles.td}>
                      <button 
                        onClick={() => handleDelete(target.id)} 
                        style={styles.deleteBtn}
                        title="Remove Indicator"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

const styles = {
  container: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '1.5rem',
  },
  title: {
    fontSize: '2rem',
    fontWeight: 800,
    letterSpacing: '0.05em',
    marginBottom: '0.5rem',
  },
  subtitle: {
    color: 'var(--text-secondary)',
    lineHeight: '1.6',
    maxWidth: '900px',
  },
  panelTitle: {
    fontSize: '1rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    color: 'var(--text-primary)',
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '1.25rem',
  },
  form: {
    display: 'flex',
    flexDirection: 'column' as const,
  },
  infoPanel: {
    background: 'rgba(255, 170, 0, 0.02)',
    borderColor: 'rgba(255, 170, 0, 0.15)',
  },
  infoContent: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '1.5rem',
    marginTop: '0.5rem',
  },
  infoItem: {
    display: 'flex',
    gap: '12px',
    alignItems: 'flex-start',
  },
  tableHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
  },
  emptyState: {
    textAlign: 'center' as const,
    padding: '3rem 1rem',
    color: 'var(--text-secondary)',
  },
  tableContainer: {
    overflowX: 'auto' as const,
  },
  table: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    textAlign: 'left' as const,
  },
  th: {
    padding: '0.75rem 1rem',
    borderBottom: '2px solid rgba(0, 240, 255, 0.1)',
    color: 'var(--text-secondary)',
    fontSize: '0.8rem',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    fontWeight: 700,
  },
  tr: {
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    transition: 'background 0.2s',
    '&:hover': {
      background: 'rgba(255, 255, 255, 0.02)',
    }
  },
  td: {
    padding: '1rem',
    verticalAlign: 'middle',
  },
  deleteBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '4px',
    borderRadius: '4px',
    transition: 'all 0.2s',
  },
};
// Add CSS hover style for deleteBtn via simple styling in react code
styles.deleteBtn = {
  ...styles.deleteBtn,
  ':hover': {
    color: 'var(--accent-red)',
    background: 'rgba(255, 51, 102, 0.1)',
  }
} as any;
