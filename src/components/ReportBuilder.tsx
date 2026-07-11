import React, { useState, useEffect } from 'react';
import { Copy, Download, RefreshCw, Check } from 'lucide-react';
import type { Target } from './TargetManager';
import type { UsernameFinding } from './UsernameTracker';
import type { MetadataRecord } from './MetadataAnalyzer';

interface ReportBuilderProps {
  targets: Target[];
  usernameFindings: Record<string, UsernameFinding[]>;
  metadataFindings: MetadataRecord[];
}

export const ReportBuilder: React.FC<ReportBuilderProps> = ({
  targets,
  usernameFindings,
  metadataFindings,
}) => {
  const [markdown, setMarkdown] = useState('');
  const [isCopied, setIsCopied] = useState(false);

  // Compile report dynamically based on the current state of findings
  const compileReport = () => {
    const primaryDomain = targets.find(t => t.type === 'domain')?.value || '[Target Domain]';
    const primaryName = targets.find(t => t.type === 'name')?.value || '[Target CEO / Persona]';
    const dateStr = new Date().toLocaleDateString();

    let md = `# 🎯 OSINT Investigation Report: ${primaryDomain} & ${primaryName}\n\n`;
    md += `* **Analysis Date:** ${dateStr}\n`;
    md += `* **Investigation Level:** Passive Reconnaissance (Stealth Mode)\n`;
    md += `* **Scope:** Domain infrastructure, human digital exhaust, credential breaches, and file metadata leaks.\n\n`;

    md += `## 1. Executive Summary\n\n`;
    md += `A passive, non-intrusive digital footprint analysis was compiled for the target entities. `;
    if (targets.length === 0) {
      md += `No target indicators are currently active in the workspace. Please ingest indicators to populate findings.`;
    } else {
      md += `We correlated **${targets.length} active indicators** across multiple vectors. `;
      
      const breachedCount = Object.values(usernameFindings)
        .flatMap(f => f)
        .filter(res => res.status === 'breached').length;
        
      const leakCount = metadataFindings.flatMap(f => f.leaks).length;

      if (breachedCount > 0 || leakCount > 0) {
        md += `Critical exposures were detected including **${breachedCount} credential breach points** and **${leakCount} metadata file leaks**. `;
        md += `These vectors represent significant passive entry points for social engineering and infrastructure reconnaissance.`;
      } else {
        md += `No critical breach points or metadata leaks have been registered yet. Continued passive monitoring is recommended.`;
      }
    }
    md += `\n\n`;

    // Section 2: Ingested Targets
    md += `## 2. Ingested Target Indicators\n\n`;
    if (targets.length === 0) {
      md += `*No indicators ingested.*\n\n`;
    } else {
      md += `| Type | Indicator Value | Confidence | Notes / Discovery Path |\n`;
      md += `| :--- | :--- | :--- | :--- |\n`;
      targets.forEach(t => {
        md += `| ${t.type.toUpperCase()} | \`${t.value}\` | ${t.confidence.toUpperCase()} | ${t.notes} |\n`;
      });
      md += `\n`;
    }

    // Section 3: Username footprints
    md += `## 3. Passive Username Crawl Findings\n\n`;
    const activeUsernames = Object.keys(usernameFindings);
    if (activeUsernames.length === 0) {
      md += `*No username platform scans executed yet.*\n\n`;
    } else {
      activeUsernames.forEach(username => {
        md += `### Target Handle: @${username}\n\n`;
        md += `| Platform | Status | Profile Link | Details |\n`;
        md += `| :--- | :--- | :--- | :--- |\n`;
        usernameFindings[username].forEach(f => {
          if (f.status !== 'not_found') {
            md += `| ${f.platform} | **${f.status.toUpperCase()}** | [Link](${f.url}) | ${f.details} |\n`;
          }
        });
        md += `\n`;
      });
    }

    // Section 4: Document Metadata Leakages
    md += `## 4. Exposed File Metadata Leaks\n\n`;
    if (metadataFindings.length === 0) {
      md += `*No public target files scanned for metadata leaks.*\n\n`;
    } else {
      metadataFindings.forEach(f => {
        md += `### Specimen: ${f.fileName}\n`;
        md += `* **File Type:** ${f.fileType} | Size: ${f.fileSize}\n`;
        md += `* **Extracted Leaks:**\n`;
        f.leaks.forEach(l => {
          md += `  * ⚠️ ${l}\n`;
        });
        md += `* **Raw EXIF Headers:**\n`;
        md += `  \`\`\`json\n  ${JSON.stringify(f.metadata, null, 2).replace(/\n/g, '\n  ')}\n  \`\`\`\n\n`;
      });
    }

    // Section 5: Threat & OPSEC Advisories
    md += `## 5. Security & OPSEC Recommendations\n\n`;
    md += `> [!WARNING]\n`;
    md += `> **Direct Infrastructure Contact:** Do not engage in active port scanning or direct subdomain web queries. Direct interactions create log headers on the target's servers.\n\n`;
    md += `> [!IMPORTANT]\n`;
    md += `> **Credential Shielding:** Ensure that password rotations are forced across corporate structures to invalidate predicted password structures cracked from historical database leaks.\n\n`;
    md += `> [!NOTE]\n`;
    md += `> **Document Sanitization:** Implement metadata scrubbers (like EXIFTool-based pipelines) prior to hosting any PDFs, decks, or screenshot assets on public portals.\n`;

    setMarkdown(md);
  };

  useEffect(() => {
    compileReport();
  }, [targets, usernameFindings, metadataFindings]);

  const handleCopy = () => {
    navigator.clipboard.writeText(markdown);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2000);
  };

  const handleDownload = () => {
    const blob = new Blob([markdown], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `OSINT_Report_${targets[0]?.value || 'Intelligence'}.md`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Basic markdown-to-html preview renderer
  const renderMarkdown = (text: string) => {
    const lines = text.split('\n');
    let inTable = false;
    let inCodeBlock = false;
    let tableHeaders: string[] = [];

    return lines.map((line, idx) => {
      // Code blocks
      if (line.trim().startsWith('```')) {
        inCodeBlock = !inCodeBlock;
        return null;
      }
      if (inCodeBlock) {
        return (
          <pre key={idx} style={styles.previewCodeBlock}>
            <code>{line}</code>
          </pre>
        );
      }

      // Headers
      if (line.startsWith('# ')) {
        inTable = false;
        return <h1 key={idx} style={styles.pHash1}>{line.replace('# ', '')}</h1>;
      }
      if (line.startsWith('## ')) {
        inTable = false;
        return <h2 key={idx} style={styles.pHash2}>{line.replace('## ', '')}</h2>;
      }
      if (line.startsWith('### ')) {
        inTable = false;
        return <h3 key={idx} style={styles.pHash3}>{line.replace('### ', '')}</h3>;
      }

      // Blockquotes / Alerts
      if (line.startsWith('> ')) {
        inTable = false;
        const alertContent = line.replace(/^>\s*/, '');
        let color = 'var(--text-secondary)';
        let border = 'rgba(255,255,255,0.2)';
        let bg = 'rgba(255,255,255,0.02)';

        if (alertContent.includes('[WARNING]')) {
          color = 'var(--accent-orange)';
          border = 'rgba(255, 170, 0, 0.4)';
          bg = 'rgba(255, 170, 0, 0.02)';
        } else if (alertContent.includes('[IMPORTANT]')) {
          color = 'var(--accent-red)';
          border = 'rgba(255, 51, 102, 0.4)';
          bg = 'rgba(255, 51, 102, 0.02)';
        } else if (alertContent.includes('[NOTE]')) {
          color = 'var(--accent-cyan)';
          border = 'rgba(0, 240, 255, 0.4)';
          bg = 'rgba(0, 240, 255, 0.02)';
        }

        return (
          <blockquote key={idx} style={{ ...styles.previewQuote, borderLeftColor: border, background: bg, color }}>
            {alertContent.replace(/\[WARNING\]|\[IMPORTANT\]|\[NOTE\]/, '').trim()}
          </blockquote>
        );
      }

      // List items
      if (line.trim().startsWith('* ') || line.trim().startsWith('- ')) {
        inTable = false;
        return (
          <ul key={idx} style={styles.previewList}>
            <li style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
              {line.replace(/^[\*\-]\s*/, '')}
            </li>
          </ul>
        );
      }

      // Table formatting (extremely simple)
      if (line.trim().startsWith('|')) {
        const parts = line.split('|').map(p => p.trim()).filter(p => p !== '');
        
        // Skip separator line | :--- | :--- |
        if (parts.every(p => p.startsWith(':') || p.startsWith('-') || p.endsWith('-'))) {
          return null;
        }

        if (!inTable) {
          inTable = true;
          tableHeaders = parts;
          return (
            <table key={idx} style={styles.previewTable}>
              <thead>
                <tr>
                  {tableHeaders.map((h, i) => (
                    <th key={i} style={styles.previewTh}>{h}</th>
                  ))}
                </tr>
              </thead>
            </table>
          );
        } else {
          return (
            <table key={idx} style={styles.previewTable}>
              <tbody>
                <tr style={{ borderBottom: '1px solid rgba(255,255,255,0.05)' }}>
                  {parts.map((cell, i) => (
                    <td key={i} style={styles.previewTd}>{cell}</td>
                  ))}
                </tr>
              </tbody>
            </table>
          );
        }
      }

      inTable = false;

      // Plain paragraphs
      if (line.trim() === '') return <div key={idx} style={{ height: '0.75rem' }} />;
      return <p key={idx} style={styles.previewText}>{line}</p>;
    });
  };

  return (
    <div style={styles.container}>
      <div style={styles.header}>
        <div>
          <h2 className="neon-glow-cyan" style={styles.title}>INTELLIGENCE REPORT BUILDER</h2>
          <p style={styles.subtitle}>
            Compile, edit, and export your completed passive OSINT reconnaissance report. All targets, username matches, and document metadata exposures are automatically correlated.
          </p>
        </div>

        <div style={styles.actions}>
          <button 
            onClick={compileReport} 
            className="cyber-btn"
            style={{ borderColor: 'var(--accent-orange)', color: 'var(--accent-orange)' }}
          >
            <RefreshCw size={14} /> RECOMPILE
          </button>
          
          <button 
            onClick={handleCopy} 
            className="cyber-btn"
            style={{ color: isCopied ? 'var(--accent-green)' : 'var(--accent-cyan)' }}
          >
            {isCopied ? <Check size={14} /> : <Copy size={14} />}
            <span>{isCopied ? 'COPIED' : 'COPY'}</span>
          </button>

          <button onClick={handleDownload} className="cyber-btn cyber-btn-primary">
            <Download size={14} /> EXPORT (.MD)
          </button>
        </div>
      </div>

      <div className="grid-2" style={{ flex: 1, minHeight: '520px', alignItems: 'stretch' }}>
        {/* Editor column */}
        <div className="cyber-panel" style={styles.columnCard}>
          <div style={styles.columnHeader}>
            <span style={styles.columnTitle}>RAW MARKDOWN COMPILER</span>
          </div>
          <textarea
            value={markdown}
            onChange={(e) => setMarkdown(e.target.value)}
            style={styles.textarea}
            className="cyber-input mono"
          />
        </div>

        {/* Live Preview column */}
        <div className="cyber-panel" style={styles.columnCard}>
          <div style={styles.columnHeader}>
            <span style={styles.columnTitle}>RENDERED INTEL VIEW</span>
          </div>
          <div style={styles.previewArea}>
            {renderMarkdown(markdown)}
          </div>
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
    height: '100%',
  },
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    flexWrap: 'wrap' as const,
    gap: '16px',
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
  actions: {
    display: 'flex',
    gap: '10px',
  },
  columnCard: {
    display: 'flex',
    flexDirection: 'column' as const,
    padding: '1rem',
    height: '100%',
    alignSelf: 'stretch',
  },
  columnHeader: {
    borderBottom: '1px solid rgba(0, 240, 255, 0.1)',
    paddingBottom: '0.5rem',
    marginBottom: '1rem',
  },
  columnTitle: {
    fontSize: '0.8rem',
    fontWeight: 700,
    letterSpacing: '0.05em',
    color: 'var(--text-muted)',
  },
  textarea: {
    flex: 1,
    width: '100%',
    height: '420px',
    background: '#07090d',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    resize: 'none' as const,
    fontSize: '0.85rem',
    lineHeight: '1.6',
    padding: '1rem',
    color: 'var(--text-primary)',
  },
  previewArea: {
    flex: 1,
    background: '#07090d',
    border: '1px solid rgba(255, 255, 255, 0.03)',
    borderRadius: '6px',
    padding: '1.25rem',
    overflowY: 'auto' as const,
    maxHeight: '420px',
  },
  previewText: {
    fontSize: '0.9rem',
    color: 'var(--text-secondary)',
    lineHeight: '1.6',
    marginBottom: '0.75rem',
  },
  pHash1: {
    fontSize: '1.5rem',
    fontWeight: 800,
    color: 'var(--text-primary)',
    borderBottom: '1px solid rgba(255,255,255,0.1)',
    paddingBottom: '0.5rem',
    marginTop: '1.5rem',
    marginBottom: '1rem',
  },
  pHash2: {
    fontSize: '1.2rem',
    fontWeight: 700,
    color: 'var(--accent-cyan)',
    marginTop: '1.25rem',
    marginBottom: '0.75rem',
  },
  pHash3: {
    fontSize: '1.05rem',
    fontWeight: 600,
    color: 'var(--text-primary)',
    marginTop: '1rem',
    marginBottom: '0.5rem',
  },
  previewQuote: {
    borderLeft: '4px solid',
    padding: '0.75rem 1rem',
    margin: '1rem 0',
    borderRadius: '4px',
    fontSize: '0.85rem',
    lineHeight: '1.5',
  },
  previewList: {
    paddingLeft: '1.5rem',
    marginBottom: '0.75rem',
  },
  previewCodeBlock: {
    background: 'rgba(0,0,0,0.3)',
    padding: '0.2rem 0.5rem',
    borderRadius: '4px',
    overflowX: 'auto' as const,
    border: '1px solid rgba(255,255,255,0.03)',
    fontSize: '0.8rem',
    color: 'var(--accent-green)',
    fontFamily: 'JetBrains Mono, monospace',
  },
  previewTable: {
    width: '100%',
    borderCollapse: 'collapse' as const,
    fontSize: '0.85rem',
    marginBottom: '1rem',
  },
  previewTh: {
    background: 'rgba(0, 240, 255, 0.05)',
    color: 'var(--accent-cyan)',
    padding: '0.5rem',
    textAlign: 'left' as const,
    borderBottom: '2px solid rgba(0, 240, 255, 0.1)',
    fontWeight: 600,
  },
  previewTd: {
    padding: '0.6rem 0.5rem',
    color: 'var(--text-secondary)',
    borderBottom: '1px solid rgba(255,255,255,0.03)',
  },
};
