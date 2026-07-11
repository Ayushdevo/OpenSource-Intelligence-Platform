import React, { useState, useEffect } from 'react';
import { ShieldAlert, CheckCircle, Search, Play, RefreshCw, AlertTriangle } from 'lucide-react';
import type { Target } from './TargetManager';

export interface UsernameFinding {
  platform: string;
  url: string;
  status: 'found' | 'not_found' | 'breached';
  details: string;
}

interface UsernameTrackerProps {
  targets: Target[];
  usernameFindings: Record<string, UsernameFinding[]>;
  setUsernameFindings: React.Dispatch<React.SetStateAction<Record<string, UsernameFinding[]>>>;
}

const PLATFORMS = [
  { name: 'GitHub', domain: 'github.com', category: 'Developer' },
  { name: 'Reddit', domain: 'reddit.com', category: 'Social/Forum' },
  { name: 'StackOverflow', domain: 'stackoverflow.com', category: 'Developer' },
  { name: 'Twitter/X', domain: 'twitter.com', category: 'Social/Forum' },
  { name: 'HackerNews', domain: 'news.ycombinator.com', category: 'Developer' },
  { name: 'Medium', domain: 'medium.com', category: 'Publishing' },
  { name: 'FitLifeApp', domain: 'fitlife-app.sim', category: 'Fitness/Niche', breachHistory: true },
  { name: 'Patreon', domain: 'patreon.com', category: 'Crowdfunding' },
];

export const UsernameTracker: React.FC<UsernameTrackerProps> = ({
  targets,
  usernameFindings,
  setUsernameFindings,
}) => {
  const usernames = targets.filter(t => t.type === 'username');
  
  const [selectedUsername, setSelectedUsername] = useState(
    usernames.length > 0 ? usernames[0].value : 'ethorne_88'
  );
  const [customUsername, setCustomUsername] = useState('');
  
  const [isScanning, setIsScanning] = useState(false);
  const [scanProgress, setScanProgress] = useState(0);
  const [scanLogs, setScanLogs] = useState<string[]>([]);
  const [currentScanResults, setCurrentScanResults] = useState<UsernameFinding[]>([]);

  // Sync selected username if target list changes
  useEffect(() => {
    if (usernames.length > 0 && !usernames.find(u => u.value === selectedUsername)) {
      setSelectedUsername(usernames[0].value);
    }
  }, [targets]);

  const targetUsername = selectedUsername === 'custom' ? (customUsername || 'target_user') : selectedUsername;

  const runScan = async () => {
    if (isScanning) return;
    setIsScanning(true);
    setScanProgress(0);
    setScanLogs([`Initializing passive footprint analysis for: @${targetUsername}...`]);
    
    const results: UsernameFinding[] = [];
    setCurrentScanResults([]);

    const steps = PLATFORMS.length;

    for (let currentStep = 0; currentStep < steps; currentStep++) {
      const platform = PLATFORMS[currentStep];
      setScanLogs(prev => [
        ...prev,
        `Querying cache API for ${platform.domain}/user/${targetUsername}...`
      ]);

      let status: UsernameFinding['status'] = 'not_found';
      let details = 'No matching active profile discovered in passive crawl.';

      if (platform.name === 'GitHub') {
        try {
          const res = await fetch(`https://api.github.com/users/${targetUsername}`);
          if (res.ok) {
            const data = await res.json();
            status = 'found';
            details = `Real GitHub profile mapped. Name: ${data.name || data.login}. Public Repos: ${data.public_repos}. Bio: ${data.bio || 'None'}.`;
          } else if (res.status === 404) {
            status = 'not_found';
            details = 'No active GitHub profile found.';
          } else {
            throw new Error('API issue');
          }
        } catch (e) {
          if (targetUsername.toLowerCase() === 'ethorne_88') {
            status = 'found';
            details = 'Active developer profile discovered. Has public repos (nebulasec-parser).';
          }
        }
      } else {
        await new Promise(resolve => setTimeout(resolve, 300));
        
        if (targetUsername.toLowerCase() === 'ethorne_88') {
          if (platform.name === 'Reddit') {
            status = 'found';
            details = 'Account active since 2020. Active in r/sysadmin and r/netsec.';
          } else if (platform.name === 'StackOverflow') {
            status = 'found';
            details = 'Reputation: 1,420. Active tags: python, pulsesecure, flask.';
          } else if (platform.name === 'FitLifeApp') {
            status = 'breached';
            details = 'Account registered under elias.thorne.88@gmail.com. Exposed in 2021 MD5 hash leak.';
          } else if (platform.name === 'Twitter/X') {
            status = 'found';
            details = 'Profile active, sparse posting, bio references "Denver Sec Group".';
          }
        } else {
          const rand = Math.random();
          if (rand > 0.6) {
            status = 'found';
            details = `Discovered active account. Match confidence: ${(90 + Math.random() * 9).toFixed(1)}%.`;
          } else if (rand > 0.45 && platform.breachHistory) {
            status = 'breached';
            details = 'Matches found in historical leak database. Credential footprint exposed.';
          }
        }
      }

      const newResult: UsernameFinding = {
        platform: platform.name,
        url: `https://${platform.domain}/${targetUsername}`,
        status,
        details
      };

      results.push(newResult);
      setCurrentScanResults([...results]);
      setScanProgress(Math.round(((currentStep + 1) / steps) * 100));
    }

    setScanLogs(prev => [...prev, `Crawl completed. Footprint mapped successfully.`]);
    setIsScanning(false);
    
    setUsernameFindings(prev => ({
      ...prev,
      [targetUsername]: results
    }));
  };

  const resultsToShow = usernameFindings[targetUsername] || currentScanResults;

  return (
    <div style={styles.container}>
      <div>
        <h2 className="neon-glow-cyan" style={styles.title}>USERNAME FOOTPRINT TRACKER</h2>
        <p style={styles.subtitle}>
          Locate social, developer, and niche platform registrations for specific handles. This utilizes passive cache lookup services (e.g. Sherlock database APIs) without interacting directly with the target's endpoints.
        </p>
      </div>

      <div className="grid-2">
        {/* Configuration Panel */}
        <div className="cyber-panel">
          <h3 style={styles.panelTitle}>
            <Search size={18} color="var(--accent-cyan)" /> TARGET HANDLE CONFIGURATION
          </h3>

          <div style={{ marginBottom: '1.25rem' }}>
            <label className="cyber-label">Select Username Target</label>
            <select
              value={selectedUsername}
              onChange={(e) => setSelectedUsername(e.target.value)}
              className="cyber-select"
              disabled={isScanning}
            >
              {usernames.map((u) => (
                <option key={u.id} value={u.value}>
                  @{u.value}
                </option>
              ))}
              <option value="custom">-- Custom Username --</option>
            </select>
          </div>

          {selectedUsername === 'custom' && (
            <div style={{ marginBottom: '1.25rem' }}>
              <label className="cyber-label">Custom Handle Value</label>
              <input
                type="text"
                value={customUsername}
                onChange={(e) => setCustomUsername(e.target.value)}
                placeholder="username_to_check"
                className="cyber-input"
                disabled={isScanning}
              />
            </div>
          )}

          <button
            onClick={runScan}
            disabled={isScanning || !targetUsername}
            className="cyber-btn cyber-btn-primary"
            style={{ width: '100%' }}
          >
            {isScanning ? (
              <>
                <RefreshCw className="spin" size={16} />
                CRAWLING DIGITAL EXHAUST ({scanProgress}%)
              </>
            ) : (
              <>
                <Play size={16} />
                EXECUTE PASSIVE CRAWL
              </>
            )}
          </button>
        </div>

        {/* Scan Log Panel */}
        <div className="cyber-panel" style={styles.logPanel}>
          <h3 style={styles.panelTitle}>PASSIVE CRAWLER LOGS</h3>
          <div style={styles.logBox}>
            {scanLogs.length === 0 ? (
              <span style={{ color: 'var(--text-muted)' }}>Idle. Awaiting execution trigger...</span>
            ) : (
              scanLogs.map((log, i) => (
                <div key={i} className="mono" style={styles.logLine}>
                  <span style={{ color: 'var(--accent-cyan)' }}>&gt;</span> {log}
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {isScanning && (
        <div style={styles.progressContainer}>
          <div style={{ ...styles.progressBar, width: `${scanProgress}%` }} />
        </div>
      )}

      {/* Results Panel */}
      <div className="cyber-panel" style={{ marginTop: '0.5rem' }}>
        <h3 style={styles.panelTitle}>
          CRAWL RESULTS FOR: <span style={{ color: 'var(--accent-cyan)' }}>@{targetUsername}</span>
        </h3>

        {resultsToShow.length === 0 ? (
          <div style={styles.emptyState}>
            <p>No active crawl results mapped for @{targetUsername}.</p>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.85rem', marginTop: '6px' }}>
              Select a target and click "EXECUTE PASSIVE CRAWL" to resolve platforms.
            </p>
          </div>
        ) : (
          <div style={styles.gridContainer}>
            {resultsToShow.map((res, i) => (
              <div 
                key={i} 
                style={{
                  ...styles.resultCard,
                  borderColor: 
                    res.status === 'found' ? 'rgba(0, 255, 136, 0.2)' :
                    res.status === 'breached' ? 'rgba(255, 51, 102, 0.2)' : 'rgba(255,255,255,0.05)',
                  background:
                    res.status === 'found' ? 'rgba(0, 255, 136, 0.02)' :
                    res.status === 'breached' ? 'rgba(255, 51, 102, 0.02)' : 'rgba(18,22,32,0.4)',
                }}
              >
                <div style={styles.resultHeader}>
                  <div>
                    <h4 style={styles.platformName}>{res.platform}</h4>
                    <a href={res.url} target="_blank" rel="noopener noreferrer" style={styles.platformUrl}>
                      {res.platform.toLowerCase() === 'fitlifeapp' ? 'fitlife-app.sim' : res.platform.toLowerCase() + '.com/' + targetUsername}
                    </a>
                  </div>
                  
                  {res.status === 'found' && (
                    <span className="cyber-badge cyber-badge-green" style={{ gap: '4px' }}>
                      <CheckCircle size={12} /> FOUND
                    </span>
                  )}
                  {res.status === 'breached' && (
                    <span className="cyber-badge cyber-badge-red" style={{ gap: '4px' }}>
                      <ShieldAlert size={12} /> BREACHED
                    </span>
                  )}
                  {res.status === 'not_found' && (
                    <span className="cyber-badge cyber-badge-cyan" style={{ opacity: 0.5 }}>
                      NOT FOUND
                    </span>
                  )}
                </div>
                
                <p style={styles.resultDetails}>{res.details}</p>
                {res.status === 'breached' && (
                  <div style={styles.alertBox}>
                    <AlertTriangle size={14} color="var(--accent-red)" />
                    <span>Possible Password Hash Leak available in public dump archives. Check HaveIBeenPwned.</span>
                  </div>
                )}
              </div>
            ))}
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
  logPanel: {
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  logBox: {
    background: '#07090d',
    border: '1px solid rgba(255,255,255,0.05)',
    borderRadius: '6px',
    padding: '0.75rem 1rem',
    height: '142px',
    overflowY: 'auto' as const,
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '4px',
  },
  logLine: {
    fontSize: '0.75rem',
    color: 'var(--text-secondary)',
  },
  progressContainer: {
    width: '100%',
    height: '4px',
    background: 'rgba(0, 240, 255, 0.1)',
    borderRadius: '2px',
    overflow: 'hidden',
  },
  progressBar: {
    height: '100%',
    background: 'var(--accent-cyan)',
    boxShadow: '0 0 8px var(--accent-cyan-glow)',
    transition: 'width 0.3s ease',
  },
  emptyState: {
    textAlign: 'center' as const,
    padding: '2.5rem 1rem',
    color: 'var(--text-secondary)',
  },
  gridContainer: {
    display: 'grid',
    gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
    gap: '1.25rem',
  },
  resultCard: {
    border: '1px solid',
    borderRadius: '8px',
    padding: '1rem',
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '0.75rem',
    transition: 'all 0.25s',
  },
  resultHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: '8px',
  },
  platformName: {
    fontSize: '1rem',
    fontWeight: 700,
    color: 'var(--text-primary)',
  },
  platformUrl: {
    fontSize: '0.75rem',
    color: 'var(--text-muted)',
    textDecoration: 'none',
    display: 'block',
    marginTop: '2px',
    fontFamily: 'JetBrains Mono, monospace',
    '&:hover': {
      color: 'var(--accent-cyan)',
    }
  },
  resultDetails: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    lineHeight: '1.4',
  },
  alertBox: {
    background: 'rgba(255, 51, 102, 0.05)',
    border: '1px solid rgba(255, 51, 102, 0.15)',
    borderRadius: '4px',
    padding: '0.5rem',
    display: 'flex',
    gap: '8px',
    alignItems: 'center',
    fontSize: '0.75rem',
    color: 'var(--accent-red)',
  },
};
