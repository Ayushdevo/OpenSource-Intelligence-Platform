import React, { useState } from 'react';
import { Search, Copy, ExternalLink, ShieldCheck, Check } from 'lucide-react';
import type { Target } from './TargetManager';

interface DorkBuilderProps {
  targets: Target[];
}

interface DorkTemplate {
  name: string;
  description: string;
  queryTemplate: (domain: string) => string;
}

export const DorkBuilder: React.FC<DorkBuilderProps> = ({ targets }) => {
  const domains = targets.filter(t => t.type === 'domain');
  
  const [selectedDomain, setSelectedDomain] = useState(
    domains.length > 0 ? domains[0].value : 'example.com'
  );
  const [customDomain, setCustomDomain] = useState('');
  const [activeCategory, setActiveCategory] = useState<'config' | 'directory' | 'files' | 'portals' | 'databases'>('config');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Sync selected domain if active targets list changes
  React.useEffect(() => {
    if (domains.length > 0 && !domains.find(d => d.value === selectedDomain)) {
      setSelectedDomain(domains[0].value);
    }
  }, [targets]);

  const targetDomain = selectedDomain === 'custom' ? (customDomain || 'example.com') : selectedDomain;

  const dorkCategories: Record<string, DorkTemplate[]> = {
    config: [
      {
        name: 'Environment Configuration Files',
        description: 'Locate exposed environment variables, configurations, or logs that may contain API keys or secrets.',
        queryTemplate: (dom) => `site:${dom} ext:env OR ext:log OR ext:ini OR ext:conf OR ext:cfg`,
      },
      {
        name: 'Git Repository Disclosure',
        description: 'Checks for exposed .git folders or version control assets containing historical source code.',
        queryTemplate: (dom) => `site:${dom} inurl:".git" OR intitle:"index of /.git"`,
      },
      {
        name: 'Exposed Cloud Keys',
        description: 'Scans for hardcoded AWS keys, Google API tokens, or GitHub auth strings in public files.',
        queryTemplate: (dom) => `site:${dom} "AWS_ACCESS_KEY_ID" OR "API_KEY" OR "client_secret"`,
      },
    ],
    directory: [
      {
        name: 'Directory Listing Enabled',
        description: 'Finds servers exposing open directory trees containing unprotected files.',
        queryTemplate: (dom) => `site:${dom} intitle:"index of" "parent directory"`,
      },
      {
        name: 'Exposed Server Logs',
        description: 'Scans directory trees specifically for standard server log folders.',
        queryTemplate: (dom) => `site:${dom} intitle:"index of" "logs" OR "error_log" OR "access_log"`,
      },
      {
        name: 'Sensitive Path Indexing',
        description: 'Looks for indexing of /admin, /backup, or /config endpoints.',
        queryTemplate: (dom) => `site:${dom} intitle:"index of" /admin OR /backup OR /conf OR /secret`,
      },
    ],
    files: [
      {
        name: 'Exposed Public Documents',
        description: 'Retrieves standard document file extensions that might contain internal employee listings or metadata.',
        queryTemplate: (dom) => `site:${dom} ext:pdf OR ext:docx OR ext:xlsx OR ext:pptx`,
      },
      {
        name: 'Backup / Zip Archives',
        description: 'Locates older backups or zip deployments forgotten on the web server.',
        queryTemplate: (dom) => `site:${dom} ext:zip OR ext:tar.gz OR ext:rar OR ext:bak OR ext:old`,
      },
      {
        name: 'Text & Markdown Leaks',
        description: 'Finds text files, readme logs, or markdown manuals containing configuration steps.',
        queryTemplate: (dom) => `site:${dom} ext:txt OR ext:md OR ext:json OR ext:xml`,
      },
    ],
    portals: [
      {
        name: 'Subdomains & Login Pages',
        description: 'Excludes the main www site to map alternative subdomains hosting portal logins.',
        queryTemplate: (dom) => `site:*.${dom} -www intitle:login OR intitle:signin OR inurl:auth`,
      },
      {
        name: 'Dev / Staging Environments',
        description: 'Identifies subdomains related to development, staging, testing, or API builds.',
        queryTemplate: (dom) => `site:*.${dom} inurl:dev OR inurl:stage OR inurl:test OR inurl:api`,
      },
      {
        name: 'Panels & Admin Consoles',
        description: 'Finds admin dashboards, panel interfaces, or legacy control consoles.',
        queryTemplate: (dom) => `site:${dom} inurl:admin OR inurl:panel OR intitle:"admin dashboard"`,
      },
    ],
    databases: [
      {
        name: 'SQL Database Dumps',
        description: 'Checks for raw database dumps, schema definitions, or backups exposed as SQL queries.',
        queryTemplate: (dom) => `site:${dom} ext:sql OR ext:db OR ext:sqlite OR ext:dump`,
      },
      {
        name: 'Database Connection Errors',
        description: 'Scans for indexed server warning logs revealing SQL connection strings or database engines.',
        queryTemplate: (dom) => `site:${dom} "SQL syntax error" OR "database connection failed" OR "Warning: mysqli_connect"`,
      },
    ],
  };

  const handleCopy = (query: string, indexName: string) => {
    navigator.clipboard.writeText(query);
    setCopiedId(indexName);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSearch = (query: string) => {
    const encoded = encodeURIComponent(query);
    window.open(`https://www.google.com/search?q=${encoded}`, '_blank');
  };

  return (
    <div style={styles.container}>
      <div>
        <h2 className="neon-glow-cyan" style={styles.title}>GOOGLE DORK BUILDER</h2>
        <p style={styles.subtitle}>
          Generate advanced search engine queries (Google Dorks) targets to discover sensitive files, configuration leaks, open directories, and forgotten subdomains.
        </p>
      </div>

      <div className="cyber-panel">
        <h3 style={styles.panelTitle}>
          <Search size={18} color="var(--accent-cyan)" /> DORK COMPILER PARAMETERS
        </h3>
        
        <div style={styles.selectorRow}>
          <div style={{ flex: 1 }}>
            <label className="cyber-label">Select Target Domain</label>
            <select
              value={selectedDomain}
              onChange={(e) => setSelectedDomain(e.target.value)}
              className="cyber-select"
            >
              {domains.map((dom) => (
                <option key={dom.id} value={dom.value}>
                  {dom.value}
                </option>
              ))}
              <option value="custom">-- Custom Domain Input --</option>
            </select>
          </div>

          {selectedDomain === 'custom' && (
            <div style={{ flex: 1 }}>
              <label className="cyber-label">Custom Domain Value</label>
              <input
                type="text"
                value={customDomain}
                onChange={(e) => setCustomDomain(e.target.value)}
                placeholder="target-domain.com"
                className="cyber-input"
              />
            </div>
          )}
        </div>
      </div>

      {/* Tabs */}
      <div style={styles.tabsContainer}>
        {(Object.keys(dorkCategories) as Array<keyof typeof dorkCategories>).map((cat) => (
          <button
            key={cat}
            onClick={() => setActiveCategory(cat as any)}
            style={{
              ...styles.tabBtn,
              ...(activeCategory === cat ? styles.tabBtnActive : {}),
            }}
          >
            {cat.toUpperCase()}
          </button>
        ))}
      </div>

      {/* Dork Query Grid */}
      <div style={styles.queriesContainer}>
        {dorkCategories[activeCategory].map((dork) => {
          const compiledQuery = dork.queryTemplate(targetDomain);
          const isCopied = copiedId === dork.name;

          return (
            <div key={dork.name} className="cyber-panel" style={styles.queryCard}>
              <div style={styles.cardHeader}>
                <h4 style={styles.cardTitle}>{dork.name}</h4>
                <div style={styles.actions}>
                  <button
                    onClick={() => handleCopy(compiledQuery, dork.name)}
                    style={{
                      ...styles.actionBtn,
                      color: isCopied ? 'var(--accent-green)' : 'var(--accent-cyan)',
                      borderColor: isCopied ? 'rgba(0, 255, 136, 0.3)' : 'rgba(0, 240, 255, 0.2)',
                    }}
                    title="Copy query to clipboard"
                  >
                    {isCopied ? <Check size={14} /> : <Copy size={14} />}
                    <span>{isCopied ? 'COPIED' : 'COPY'}</span>
                  </button>
                  <button
                    onClick={() => handleSearch(compiledQuery)}
                    style={{
                      ...styles.actionBtn,
                      color: 'var(--accent-green)',
                      borderColor: 'rgba(0, 255, 136, 0.2)',
                    }}
                    title="Launch search query in a new window"
                  >
                    <ExternalLink size={14} />
                    <span>LAUNCH</span>
                  </button>
                </div>
              </div>
              
              <p style={styles.cardDesc}>{dork.description}</p>
              
              <div style={styles.queryBox}>
                <code className="mono">{compiledQuery}</code>
              </div>

              <div style={styles.opsecNote}>
                <ShieldCheck size={14} color="var(--accent-green)" />
                <span>Safe to execute: passive query. Do not click compromised results without sandboxing.</span>
              </div>
            </div>
          );
        })}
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
  selectorRow: {
    display: 'flex',
    gap: '1.5rem',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
  },
  tabsContainer: {
    display: 'flex',
    borderBottom: '1px solid rgba(0, 240, 255, 0.1)',
    gap: '8px',
    paddingBottom: '2px',
    overflowX: 'auto' as const,
  },
  tabBtn: {
    background: 'transparent',
    border: 'none',
    borderBottom: '2px solid transparent',
    color: 'var(--text-secondary)',
    padding: '0.75rem 1.25rem',
    cursor: 'pointer',
    fontFamily: 'Outfit, sans-serif',
    fontWeight: 600,
    fontSize: '0.85rem',
    letterSpacing: '0.05em',
    transition: 'all 0.2s',
  },
  tabBtnActive: {
    color: 'var(--accent-cyan)',
    borderBottomColor: 'var(--accent-cyan)',
    textShadow: '0 0 8px var(--accent-cyan-glow)',
  },
  queriesContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '1.5rem',
  },
  queryCard: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.75rem',
  },
  cardHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    flexWrap: 'wrap' as const,
    gap: '12px',
  },
  cardTitle: {
    fontSize: '1.1rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
  actions: {
    display: 'flex',
    gap: '8px',
  },
  actionBtn: {
    background: 'rgba(18, 22, 32, 0.6)',
    border: '1px solid',
    borderRadius: '4px',
    padding: '0.4rem 0.8rem',
    display: 'flex',
    alignItems: 'center',
    gap: '6px',
    cursor: 'pointer',
    fontSize: '0.75rem',
    fontWeight: 600,
    transition: 'all 0.2s',
  },
  cardDesc: {
    color: 'var(--text-secondary)',
    fontSize: '0.9rem',
    lineHeight: '1.5',
  },
  queryBox: {
    background: 'rgba(10, 12, 16, 0.9)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '6px',
    padding: '0.75rem 1rem',
    overflowX: 'auto' as const,
    wordBreak: 'break-all' as const,
  },
  opsecNote: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    marginTop: '4px',
  },
};
