import React, { useState } from 'react';
import { Target, ShieldAlert, Cpu, Network, HelpCircle, Eye } from 'lucide-react';
import type { Target as TargetType } from './TargetManager';
import type { UsernameFinding } from './UsernameTracker';
import type { MetadataRecord } from './MetadataAnalyzer';

interface DashboardOverviewProps {
  targets: TargetType[];
  usernameFindings: Record<string, UsernameFinding[]>;
  metadataFindings: MetadataRecord[];
  setActiveTab: (tab: string) => void;
}

interface Node {
  id: string;
  label: string;
  type: string;
  x: number;
  y: number;
  color: string;
}

interface Link {
  source: string;
  target: string;
}

export const DashboardOverview: React.FC<DashboardOverviewProps> = ({
  targets,
  usernameFindings,
  metadataFindings,
  setActiveTab,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>('demo-1');

  // Real world traces states
  const [resolving, setResolving] = useState(false);
  const [dnsData, setDnsData] = useState<any>(null);
  const [geoData, setGeoData] = useState<any>(null);
  const [resolveError, setResolveError] = useState<string | null>(null);

  const handleResolve = async (domain: string) => {
    setResolving(true);
    setResolveError(null);
    setDnsData(null);
    setGeoData(null);

    try {
      const dnsRes = await fetch(`https://dns.google/resolve?name=${domain}&type=A`);
      if (!dnsRes.ok) throw new Error('DNS Query Failed');
      const dnsJson = await dnsRes.json();
      setDnsData(dnsJson);

      const ip = dnsJson.Answer?.find((ans: any) => ans.type === 1)?.data;
      if (ip) {
        const geoRes = await fetch(`https://ipapi.co/${ip}/json/`);
        if (geoRes.ok) {
          const geoJson = await geoRes.json();
          if (geoJson && !geoJson.error) {
            setGeoData(geoJson);
          }
        }
      }
    } catch (err: any) {
      setResolveError(err.message || 'Passive resolve failed.');
    } finally {
      setResolving(false);
    }
  };

  // Compute stats
  const targetCount = targets.length;
  
  const breachedProfilesCount = Object.values(usernameFindings)
    .flatMap(f => f)
    .filter(res => res.status === 'breached').length;

  const metadataLeaksCount = metadataFindings.flatMap(f => f.leaks).length;

  const threatRating = breachedProfilesCount > 0 || metadataLeaksCount > 2
    ? 'CRITICAL (HIGH)'
    : breachedProfilesCount > 0 || metadataLeaksCount > 0
    ? 'WARN (MEDIUM)'
    : targetCount > 0
    ? 'SECURE (LOW)'
    : 'NO TARGET';

  // Build nodes and links dynamically
  const width = 600;
  const height = 360;
  const centerX = width / 2;
  const centerY = height / 2;

  const nodes: Node[] = [];
  const links: Link[] = [];

  if (targets.length > 0) {
    // Add central core node
    nodes.push({
      id: 'core',
      label: 'AEGIS CONTEXT',
      type: 'core',
      x: centerX,
      y: centerY,
      color: 'var(--accent-cyan)',
    });

    // Arrange targets in a circle around the core
    targets.forEach((target, index) => {
      const angle = (index * 2 * Math.PI) / targets.length;
      const radius = 120;
      
      const x = centerX + radius * Math.cos(angle);
      const y = centerY + radius * Math.sin(angle);

      let color = 'var(--text-secondary)';
      if (target.type === 'domain') color = 'var(--accent-cyan)';
      else if (target.type === 'email') color = 'var(--accent-green)';
      else if (target.type === 'username') color = 'var(--accent-orange)';
      else if (target.type === 'name') color = '#a78bfa'; // violet

      nodes.push({
        id: target.id,
        label: target.value,
        type: target.type,
        x,
        y,
        color,
      });

      links.push({
        source: 'core',
        target: target.id,
      });
    });

    // Add extra leaf nodes for discovered leaks
    let extraIndex = 0;
    
    // Add nodes for breached profiles
    Object.entries(usernameFindings).forEach(([userHandle, profiles]) => {
      const parentNode = nodes.find(n => n.label === userHandle);
      if (!parentNode) return;

      profiles.forEach(p => {
        if (p.status === 'breached') {
          const angle = Math.random() * 2 * Math.PI;
          const leafX = parentNode.x + 50 * Math.cos(angle);
          const leafY = parentNode.y + 50 * Math.sin(angle);
          const leafId = `leak-${extraIndex++}`;

          nodes.push({
            id: leafId,
            label: `${p.platform} (Breached)`,
            type: 'leak',
            x: leafX,
            y: leafY,
            color: 'var(--accent-red)',
          });

          links.push({
            source: parentNode.id,
            target: leafId,
          });
        }
      });
    });
  }

  const selectedNode = selectedNodeId === 'core' 
    ? { value: 'AEGIS OSINT Workspace Core', type: 'Core Router', notes: 'Consolidated entity graph linking passive findings.', confidence: 'high' }
    : targets.find(t => t.id === selectedNodeId) || nodes.find(n => n.id === selectedNodeId);

  return (
    <div style={styles.container}>
      {/* Styles Injection for dash offset animation */}
      <style dangerouslySetInnerHTML={{__html: `
        @keyframes dash {
          to {
            stroke-dashoffset: -20;
          }
        }
        .animated-link {
          stroke-dasharray: 4, 4;
          animation: dash 1s linear infinite;
        }
        .node-hover {
          transition: transform 0.2s, filter 0.2s;
          cursor: pointer;
        }
        .node-hover:hover {
          transform: scale(1.15);
          filter: drop-shadow(0 0 8px var(--accent-cyan-glow));
        }
      `}} />

      <div>
        <h2 className="neon-glow-cyan" style={styles.title}>OSINT RECON OVERVIEW</h2>
        <p style={styles.subtitle}>
          Active intelligence profile monitoring threats, exposures, and operational footprints mapped from public registries.
        </p>
      </div>

      {/* Metrics Row */}
      <div className="grid-4" style={{ gap: '1.5rem' }}>
        <div className="cyber-panel">
          <div style={styles.metricHeader}>
            <Target size={20} color="var(--accent-cyan)" />
            <span style={styles.metricLabel}>ACTIVE TARGETS</span>
          </div>
          <span style={{ ...styles.metricValue, color: 'var(--accent-cyan)' }}>{targetCount}</span>
        </div>

        <div className="cyber-panel">
          <div style={styles.metricHeader}>
            <ShieldAlert size={20} color="var(--accent-red)" />
            <span style={styles.metricLabel}>BREACH EXPOSURES</span>
          </div>
          <span style={{ ...styles.metricValue, color: 'var(--accent-red)' }}>{breachedProfilesCount}</span>
        </div>

        <div className="cyber-panel">
          <div style={styles.metricHeader}>
            <Cpu size={20} color="var(--accent-orange)" />
            <span style={styles.metricLabel}>METADATA LEAKS</span>
          </div>
          <span style={{ ...styles.metricValue, color: 'var(--accent-orange)' }}>{metadataLeaksCount}</span>
        </div>

        <div className="cyber-panel">
          <div style={styles.metricHeader}>
            <Network size={20} color={threatRating.includes('CRITICAL') ? 'var(--accent-red)' : threatRating.includes('WARN') ? 'var(--accent-orange)' : 'var(--accent-green)'} />
            <span style={styles.metricLabel}>WORKSPACE THREAT LEVEL</span>
          </div>
          <span style={{ 
            ...styles.metricValue, 
            fontSize: '1.25rem', 
            marginTop: '1.5rem',
            color: threatRating.includes('CRITICAL') ? 'var(--accent-red)' : threatRating.includes('WARN') ? 'var(--accent-orange)' : 'var(--accent-green)'
          }}>
            {threatRating}
          </span>
        </div>
      </div>

      {/* Main Graph Panel */}
      <div className="grid-2" style={{ gridTemplateColumns: '2fr 1fr', alignItems: 'stretch' }}>
        <div className="cyber-panel scanline" style={{ display: 'flex', flexDirection: 'column', height: '100%', position: 'relative' }}>
          <h3 style={styles.panelTitle}>
            <Network size={18} color="var(--accent-cyan)" /> RELATIONSHIP INTEGRATION GRAPH
          </h3>

          {targets.length === 0 ? (
            <div style={styles.emptyState}>
              <p>Network graph unmapped. Please ingest targets in the Target Manager to compile relationships.</p>
              <button 
                onClick={() => setActiveTab('targets')} 
                className="cyber-btn cyber-btn-primary"
                style={{ marginTop: '1rem', fontSize: '0.75rem' }}
              >
                GO TO TARGET MANAGER
              </button>
            </div>
          ) : (
            <div style={styles.graphContainer}>
              <svg width="100%" height="100%" viewBox={`0 0 ${width} ${height}`} style={{ background: 'rgba(0,0,0,0.2)', borderRadius: '8px' }}>
                {/* Connections */}
                {links.map((link, idx) => {
                  const sourceNode = nodes.find(n => n.id === link.source);
                  const targetNode = nodes.find(n => n.id === link.target);
                  if (!sourceNode || !targetNode) return null;

                  return (
                    <line
                      key={idx}
                      x1={sourceNode.x}
                      y1={sourceNode.y}
                      x2={targetNode.x}
                      y2={targetNode.y}
                      stroke="rgba(0, 240, 255, 0.25)"
                      strokeWidth={1.5}
                      className="animated-link"
                    />
                  );
                })}

                {/* Nodes */}
                {nodes.map((node) => {
                  const isSelected = selectedNodeId === node.id;
                  const isCore = node.type === 'core';
                  const isLeak = node.type === 'leak';
                  const radius = isCore ? 14 : isLeak ? 7 : 10;

                  return (
                    <g 
                      key={node.id} 
                      transform={`translate(${node.x}, ${node.y})`}
                      onClick={() => {
                        setSelectedNodeId(node.id);
                        setDnsData(null);
                        setGeoData(null);
                        setResolveError(null);
                      }}
                      className="node-hover"
                    >
                      <circle
                        r={radius}
                        fill={isCore ? '#0a0c10' : node.color}
                        stroke={isCore ? 'var(--accent-cyan)' : 'transparent'}
                        strokeWidth={isCore ? 2 : 0}
                        style={{
                          filter: isSelected ? 'drop-shadow(0 0 10px var(--accent-cyan-glow))' : 'none'
                        }}
                      />
                      {isCore && (
                        <circle
                          r={radius - 5}
                          fill="var(--accent-cyan)"
                          style={{ opacity: 0.8 }}
                        />
                      )}
                      
                      {/* Node Text */}
                      {!isLeak && (
                        <text
                          y={24}
                          textAnchor="middle"
                          fill="var(--text-primary)"
                          style={{
                            fontSize: isCore ? '0.75rem' : '0.65rem',
                            fontFamily: 'JetBrains Mono, monospace',
                            fontWeight: isCore ? 'bold' : 'normal',
                            textShadow: '0 1px 4px rgba(0,0,0,0.8)'
                          }}
                        >
                          {node.label.length > 20 ? node.label.substring(0, 18) + '...' : node.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
              <div style={styles.graphLegend}>
                <span style={{ color: 'var(--accent-cyan)' }}>■ Domain</span>
                <span style={{ color: 'var(--accent-green)' }}>■ Email</span>
                <span style={{ color: 'var(--accent-orange)' }}>■ Handle</span>
                <span style={{ color: 'var(--accent-red)' }}>■ Leak</span>
              </div>
            </div>
          )}
        </div>

        {/* Selected target inspector */}
        <div className="cyber-panel" style={{ display: 'flex', flexDirection: 'column' }}>
          <h3 style={styles.panelTitle}>
            <Eye size={18} color="var(--accent-orange)" /> INDICATOR INSPECTOR
          </h3>

          {!selectedNode ? (
            <div style={styles.emptyInspector}>
              <HelpCircle size={32} color="var(--text-muted)" style={{ marginBottom: '0.75rem' }} />
              <p>Click any node in the graph map to review compiled data trails.</p>
            </div>
          ) : (
            <div style={styles.inspectorContent}>
              <div style={styles.inspectorHeader}>
                <span className="mono" style={{ fontSize: '0.7rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>
                  {/* @ts-ignore */}
                  INDICATOR TYPE: {selectedNode.type}
                </span>
                {/* @ts-ignore */}
                <h4 style={styles.inspectorValue}>{selectedNode.value || selectedNode.label}</h4>
              </div>

              <div style={styles.inspectorBody}>
                {/* @ts-ignore */}
                {selectedNode.confidence && (
                  <div style={styles.infoRow}>
                    <span style={styles.infoKey}>Confidence Level</span>
                    {/* @ts-ignore */}
                    <span className={`cyber-badge cyber-badge-${selectedNode.confidence === 'high' ? 'green' : selectedNode.confidence === 'medium' ? 'orange' : 'red'}`}>
                      {/* @ts-ignore */}
                      {selectedNode.confidence}
                    </span>
                  </div>
                )}
                
                <div style={{ marginTop: '0.75rem' }}>
                  <span style={styles.infoLabel}>Context Notes:</span>
                  {/* @ts-ignore */}
                  <p style={styles.infoDesc}>{selectedNode.notes || 'Associated entity discovered in passive crawler trace.'}</p>
                </div>

                {/* Real-World Tracer Trigger (only for domains) */}
                {/* @ts-ignore */}
                {selectedNode.type === 'domain' && (
                  <div style={{ marginTop: '1rem', borderTop: '1px solid rgba(255,255,255,0.08)', paddingTop: '1rem' }}>
                    <span style={styles.infoLabel}>REAL-WORLD PASSIVE RESOLVER</span>
                    <button
                      /* @ts-ignore */
                      onClick={() => handleResolve(selectedNode.value || selectedNode.label)}
                      disabled={resolving}
                      className="cyber-btn"
                      style={{ width: '100%', fontSize: '0.75rem', padding: '0.5rem', justifyContent: 'center', marginTop: '6px' }}
                    >
                      {resolving ? 'RESOLVING TRACES...' : 'QUERY LIVE DNS & GEO'}
                    </button>

                    {resolveError && (
                      <p style={{ color: 'var(--accent-red)', fontSize: '0.75rem', marginTop: '6px' }}>{resolveError}</p>
                    )}

                    {dnsData && (
                      <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={styles.infoLabel}>DNS Records (Google DoH):</span>
                        <div style={{ background: 'rgba(0,0,0,0.3)', padding: '6px', borderRadius: '4px', fontSize: '0.7rem' }} className="mono">
                          {dnsData.Answer ? (
                            dnsData.Answer.slice(0, 3).map((ans: any, i: number) => (
                              <div key={i} style={{ display: 'flex', justifyContent: 'space-between', gap: '8px' }}>
                                <span style={{ color: 'var(--accent-cyan)' }}>Type {ans.type === 1 ? 'A' : ans.type}</span>
                                <span style={{ color: 'var(--text-secondary)', marginLeft: 'auto' }}>{ans.data}</span>
                              </div>
                            ))
                          ) : (
                            <span style={{ color: 'var(--text-muted)' }}>No records returned.</span>
                          )}
                        </div>
                      </div>
                    )}

                    {geoData && (
                      <div style={{ marginTop: '0.75rem', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <span style={styles.infoLabel}>IP Geolocation ({geoData.ip}):</span>
                        <div style={{ background: 'rgba(0,0,0,0.3)', padding: '6px', borderRadius: '4px', fontSize: '0.7rem' }} className="mono">
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Region:</span>
                            <span style={{ color: 'var(--accent-green)' }}>{geoData.city}, {geoData.region}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>ISP:</span>
                            <span style={{ color: 'var(--accent-orange)' }}>{geoData.org}</span>
                          </div>
                          <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                            <span>Country:</span>
                            <span style={{ color: 'var(--text-primary)' }}>{geoData.country_name}</span>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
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
  metricHeader: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    color: 'var(--text-secondary)',
  },
  metricLabel: {
    fontSize: '0.75rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
  },
  metricValue: {
    display: 'block',
    fontSize: '2.5rem',
    fontWeight: 800,
    marginTop: '0.75rem',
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
  emptyState: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    padding: '3rem 1rem',
    color: 'var(--text-secondary)',
    textAlign: 'center' as const,
  },
  graphContainer: {
    position: 'relative' as const,
    width: '100%',
    height: '360px',
  },
  graphLegend: {
    position: 'absolute' as const,
    bottom: '10px',
    left: '10px',
    display: 'flex',
    gap: '10px',
    fontSize: '0.65rem',
    fontFamily: 'JetBrains Mono, monospace',
    background: 'rgba(10,12,16,0.8)',
    padding: '4px 8px',
    borderRadius: '4px',
    border: '1px solid rgba(255,255,255,0.05)',
  },
  emptyInspector: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
    justifyContent: 'center',
    flex: 1,
    color: 'var(--text-secondary)',
    textAlign: 'center' as const,
    padding: '2rem 1rem',
  },
  inspectorContent: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '1.25rem',
  },
  inspectorHeader: {
    borderBottom: '1px solid rgba(255,255,255,0.05)',
    paddingBottom: '0.75rem',
  },
  inspectorValue: {
    fontSize: '1.15rem',
    fontWeight: 700,
    color: 'var(--accent-cyan)',
    wordBreak: 'break-all' as const,
    marginTop: '4px',
  },
  inspectorBody: {
    background: 'rgba(10, 12, 16, 0.4)',
    border: '1px solid rgba(255, 255, 255, 0.03)',
    borderRadius: '6px',
    padding: '0.75rem',
  },
  infoRow: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid rgba(255,255,255,0.03)',
    paddingBottom: '6px',
  },
  infoKey: {
    fontSize: '0.8rem',
    color: 'var(--text-secondary)',
  },
  infoLabel: {
    display: 'block',
    fontSize: '0.75rem',
    fontWeight: 700,
    color: 'var(--text-muted)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
    marginBottom: '4px',
  },
  infoDesc: {
    fontSize: '0.85rem',
    color: 'var(--text-secondary)',
    lineHeight: '1.4',
  },
};
