import React from 'react';
import { LayoutDashboard, Target, Search, User, FileDigit, FileText, ShieldAlert } from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  targetCount: number;
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, targetCount }) => {
  const menuItems = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
    { id: 'targets', label: 'Target Manager', icon: Target, badge: targetCount > 0 ? targetCount : undefined },
    { id: 'dorks', label: 'Google Dork Builder', icon: Search },
    { id: 'usernames', label: 'Username Tracker', icon: User },
    { id: 'metadata', label: 'Metadata Analyzer', icon: FileDigit },
    { id: 'report', label: 'Report Builder', icon: FileText },
  ];

  return (
    <aside style={styles.sidebar}>
      <div style={styles.brand}>
        <ShieldAlert size={28} color="#00f0ff" style={styles.brandIcon} />
        <div>
          <h1 style={styles.brandName}>AEGIS</h1>
          <span style={styles.brandSub}>OSINT RECON SUITE</span>
        </div>
      </div>

      <div style={styles.statusPanel}>
        <div style={styles.pulseContainer}>
          <span className="pulse-indicator"></span>
          <span style={styles.statusText}>PASSIVE RECON ACTIVE</span>
        </div>
        <div style={styles.opsecMode}>
          <span>OPSEC LEVEL:</span>
          <span style={{ color: '#00ff88', fontWeight: 'bold' }}>MAX (STEALTH)</span>
        </div>
      </div>

      <nav style={styles.nav}>
        {menuItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              style={{
                ...styles.navItem,
                ...(isActive ? styles.navItemActive : {}),
              }}
              className="nav-btn-hover"
            >
              <Icon 
                size={20} 
                color={isActive ? '#00f0ff' : '#94a3b8'} 
                style={{ marginRight: '12px' }}
              />
              <span style={isActive ? { color: '#f1f5f9', fontWeight: 600 } : { color: '#94a3b8' }}>
                {item.label}
              </span>
              {item.badge !== undefined && (
                <span style={styles.badge}>{item.badge}</span>
              )}
            </button>
          );
        })}
      </nav>

      <div style={styles.footer}>
        <div style={styles.systemInfo}>
          <div>WORKSPACE: DEFAULT_SCRATCH</div>
          <div>LOC_TIME: 2026-07-12</div>
        </div>
      </div>
    </aside>
  );
};

const styles = {
  sidebar: {
    width: 'var(--sidebar-width)',
    height: '100vh',
    position: 'fixed' as const,
    top: 0,
    left: 0,
    background: 'rgba(10, 12, 16, 0.95)',
    borderRight: '1px solid var(--border-color)',
    display: 'flex',
    flexDirection: 'column' as const,
    padding: '1.5rem 1rem',
    zIndex: 10,
    backdropFilter: 'blur(20px)',
  },
  brand: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    marginBottom: '2rem',
    padding: '0.5rem',
  },
  brandIcon: {
    filter: 'drop-shadow(0 0 8px var(--accent-cyan-glow))',
  },
  brandName: {
    fontSize: '1.5rem',
    fontWeight: 800,
    letterSpacing: '0.1em',
    background: 'linear-gradient(90deg, #f1f5f9, var(--accent-cyan))',
    WebkitBackgroundClip: 'text',
    WebkitTextFillColor: 'transparent',
  },
  brandSub: {
    fontSize: '0.65rem',
    letterSpacing: '0.15em',
    color: 'var(--text-muted)',
    fontWeight: 600,
    display: 'block',
  },
  statusPanel: {
    background: 'rgba(18, 22, 32, 0.6)',
    border: '1px solid rgba(0, 240, 255, 0.1)',
    borderRadius: '8px',
    padding: '0.75rem',
    marginBottom: '2rem',
    fontSize: '0.75rem',
  },
  pulseContainer: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginBottom: '6px',
  },
  statusText: {
    color: 'var(--text-secondary)',
    fontWeight: 500,
    letterSpacing: '0.05em',
  },
  opsecMode: {
    display: 'flex',
    justifyContent: 'space-between',
    color: 'var(--text-muted)',
  },
  nav: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
    flex: 1,
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    width: '100%',
    padding: '0.75rem 1rem',
    background: 'transparent',
    border: '1px solid transparent',
    borderRadius: '8px',
    cursor: 'pointer',
    textAlign: 'left' as const,
    transition: 'all 0.2s',
  },
  navItemActive: {
    background: 'rgba(0, 240, 255, 0.06)',
    borderColor: 'rgba(0, 240, 255, 0.2)',
    boxShadow: 'inset 0 0 10px rgba(0, 240, 255, 0.05)',
  },
  badge: {
    marginLeft: 'auto',
    background: 'var(--accent-cyan)',
    color: 'var(--text-dark)',
    fontSize: '0.7rem',
    fontWeight: 700,
    padding: '2px 6px',
    borderRadius: '10px',
  },
  footer: {
    marginTop: 'auto',
    borderTop: '1px solid rgba(255, 255, 255, 0.05)',
    paddingTop: '1rem',
  },
  systemInfo: {
    fontSize: '0.65rem',
    fontFamily: 'JetBrains Mono, monospace',
    color: 'var(--text-muted)',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
  },
};
