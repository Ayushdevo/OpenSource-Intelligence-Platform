import React, { useState } from 'react';
import { FileDigit, Upload, ShieldAlert, FileText, Trash2, List } from 'lucide-react';

export interface MetadataRecord {
  id: string;
  fileName: string;
  fileSize: string;
  fileType: string;
  metadata: Record<string, string>;
  leaks: string[];
}

interface MetadataAnalyzerProps {
  metadataFindings: MetadataRecord[];
  setMetadataFindings: React.Dispatch<React.SetStateAction<MetadataRecord[]>>;
}

const SAMPLE_FILES: Array<{
  id: string;
  fileName: string;
  fileSize: string;
  fileType: string;
  metadata: Record<string, string>;
  leaks: string[];
}> = [
  {
    id: 'sample-pdf',
    fileName: 'nebula_investor_deck_v2.pdf',
    fileSize: '4.2 MB',
    fileType: 'application/pdf',
    metadata: {
      'Author / Creator': 'Elias Thorne',
      'Producer': 'Microsoft Word for Mac (v16.78)',
      'Creation Date': '2023-11-04 14:22:10 UTC',
      'Modification Date': '2023-11-04 14:35:45 UTC',
      'Local Template Path': '/Users/ethorne/Library/Templates/NebulaSec_Deck.dotx',
      'OS Platform': 'macOS (Darwin 22.6.0)',
    },
    leaks: [
      'Disclosed target CEO name (Elias Thorne) as document creator.',
      'Exposed corporate document template directory path (/Users/ethorne/...).',
      'Revealed macOS operating system usage.'
    ]
  },
  {
    id: 'sample-png',
    fileName: 'server_deployment_architecture.png',
    fileSize: '1.8 MB',
    fileType: 'image/png',
    metadata: {
      'Software': 'Adobe Photoshop 24.5 (Windows)',
      'Creation Date': '2024-02-18 09:12:03 MST',
      'Source File Path': 'D:\\Projects\\NebulaSec\\Infrastructure\\VPN-PulseSecure-8443.psd',
      'Layer Names': 'Background, PulseSecure VPN Gateway, Staging API Config, Overlay',
    },
    leaks: [
      'Exposed internal source file path referencing the specific VPN appliance (VPN-PulseSecure-8443).',
      'Revealed windows directory structure (D:\\Projects\\...).',
      'Confirmed staging configurations in visual layers.'
    ]
  },
  {
    id: 'sample-jpg',
    fileName: 'office_keycard_reader.jpg',
    fileSize: '820 KB',
    fileType: 'image/jpeg',
    metadata: {
      'Camera Model': 'Apple iPhone 13 Pro',
      'Lens Model': 'iPhone 13 Pro back triple camera 5.7mm f/1.5',
      'Date/Time Original': '2024-05-12 11:42:01',
      'GPS Latitude': '39 deg 44\' 50.10" N',
      'GPS Longitude': '104 deg 59\' 34.80" W',
      'GPS Altitude': '1609.3 m (Above Sea Level)',
      'GPS Map Reference': '39.747250, -104.993000 (Denver, CO)',
    },
    leaks: [
      'Exposed precise GPS Geolocation mapping to physical corporate headquarters in Denver, Colorado.',
      'Leaked camera hardware data indicating employee-owned mobile device usage (iPhone 13 Pro).'
    ]
  }
];

export const MetadataAnalyzer: React.FC<MetadataAnalyzerProps> = ({
  metadataFindings,
  setMetadataFindings,
}) => {
  const [dragActive, setDragActive] = useState(false);
  const [analyzingFile, setAnalyzingFile] = useState<string | null>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const processFile = (fileName: string, fileSizeStr: string, fileType: string) => {
    setAnalyzingFile(fileName);

    setTimeout(() => {
      // Create mock metadata for custom files
      const newFinding: MetadataRecord = {
        id: Date.now().toString(),
        fileName,
        fileSize: fileSizeStr,
        fileType,
        metadata: {
          'Author / Creator': 'Unknown User',
          'Software / Tool': 'WebExport Library (v1.2)',
          'Creation Date': new Date().toISOString(),
          'Document ID': `uuid-${Math.random().toString(36).substr(2, 9)}`,
          'Warning': 'Passive simulation did not locate standard creator headers in custom upload.'
        },
        leaks: ['No critical PII or system paths detected in EXIF tags.']
      };

      setMetadataFindings(prev => [newFinding, ...prev]);
      setAnalyzingFile(null);
    }, 1200);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragActive(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      const file = e.dataTransfer.files[0];
      const sizeKB = (file.size / 1024).toFixed(1);
      const sizeStr = parseFloat(sizeKB) > 1024 ? `${(parseFloat(sizeKB) / 1024).toFixed(1)} MB` : `${sizeKB} KB`;
      processFile(file.name, sizeStr, file.type);
    }
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      const sizeKB = (file.size / 1024).toFixed(1);
      const sizeStr = parseFloat(sizeKB) > 1024 ? `${(parseFloat(sizeKB) / 1024).toFixed(1)} MB` : `${sizeKB} KB`;
      processFile(file.name, sizeStr, file.type);
    }
  };

  const loadSample = (sampleId: string) => {
    const sample = SAMPLE_FILES.find(s => s.id === sampleId);
    if (!sample) return;

    setAnalyzingFile(sample.fileName);

    setTimeout(() => {
      const newFinding: MetadataRecord = {
        id: sample.id + '-' + Date.now(),
        fileName: sample.fileName,
        fileSize: sample.fileSize,
        fileType: sample.fileType,
        metadata: sample.metadata,
        leaks: sample.leaks,
      };

      setMetadataFindings(prev => {
        // Prevent duplicate samples
        if (prev.find(p => p.fileName === sample.fileName)) return prev;
        return [newFinding, ...prev];
      });
      setAnalyzingFile(null);
    }, 1000);
  };

  const handleDelete = (id: string) => {
    setMetadataFindings(metadataFindings.filter(f => f.id !== id));
  };

  return (
    <div style={styles.container}>
      <div>
        <h2 className="neon-glow-cyan" style={styles.title}>METADATA ANALYZER (EXIF RECON)</h2>
        <p style={styles.subtitle}>
          Analyze public documents, PDFs, and images published by the target. Metadata extraction frequently leaks employee OS usernames, software suites, internal deployment file paths, and exact GPS capture coordinates.
        </p>
      </div>

      <div className="grid-2">
        {/* Drop zone / Upload */}
        <div 
          className="cyber-panel" 
          style={{
            ...styles.dropZone,
            borderColor: dragActive ? 'var(--accent-cyan)' : 'var(--border-color)',
            background: dragActive ? 'rgba(0, 240, 255, 0.04)' : 'var(--bg-card)'
          }}
          onDragEnter={handleDrag}
          onDragOver={handleDrag}
          onDragLeave={handleDrag}
          onDrop={handleDrop}
        >
          {analyzingFile ? (
            <div style={styles.loadingContainer}>
              <div className="spin" style={styles.spinner} />
              <p style={{ marginTop: '1rem', color: 'var(--accent-cyan)', fontWeight: 600 }}>
                READING METADATA DICTIONARY: {analyzingFile}
              </p>
            </div>
          ) : (
            <div style={styles.dropInner}>
              <Upload size={40} color="var(--accent-cyan)" style={{ marginBottom: '1rem' }} />
              <h4 style={{ fontSize: '1.1rem', marginBottom: '0.5rem' }}>DRAG AND DROP TARGET FILE</h4>
              <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.25rem' }}>
                Supports PDF, PNG, JPG, DOCX up to 10MB
              </p>
              
              <div style={styles.fileInputWrapper}>
                <input 
                  type="file" 
                  id="metadata-file-upload" 
                  onChange={handleFileSelect} 
                  style={{ display: 'none' }}
                />
                <button 
                  onClick={() => document.getElementById('metadata-file-upload')?.click()}
                  className="cyber-btn"
                  style={{ fontSize: '0.75rem' }}
                >
                  BROWSE LOCAL FILE
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Load samples panel */}
        <div className="cyber-panel" style={styles.samplePanel}>
          <h3 style={styles.panelTitle}>
            <List size={18} color="var(--accent-orange)" /> LOAD MOCK OSINT SPECIMENS
          </h3>
          <p style={{ color: 'var(--text-secondary)', fontSize: '0.85rem', marginBottom: '1.5rem', lineHeight: '1.5' }}>
            Don't have a specimen file ready? Select one of our pre-configured mock target files showing common executive OPSEC slipups:
          </p>

          <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '0.75rem' }}>
            <button 
              onClick={() => loadSample('sample-pdf')} 
              style={styles.sampleBtn}
              disabled={!!analyzingFile}
            >
              <FileText size={16} color="var(--accent-cyan)" />
              <div style={{ textAlign: 'left' }}>
                <strong style={{ display: 'block', fontSize: '0.85rem' }}>nebula_investor_deck_v2.pdf</strong>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>PDF Document - Corporate Expose</span>
              </div>
            </button>

            <button 
              onClick={() => loadSample('sample-png')} 
              style={styles.sampleBtn}
              disabled={!!analyzingFile}
            >
              <FileText size={16} color="var(--accent-green)" />
              <div style={{ textAlign: 'left' }}>
                <strong style={{ display: 'block', fontSize: '0.85rem' }}>server_deployment_architecture.png</strong>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Image - Infrastructure Layer Exposure</span>
              </div>
            </button>

            <button 
              onClick={() => loadSample('sample-jpg')} 
              style={styles.sampleBtn}
              disabled={!!analyzingFile}
            >
              <FileText size={16} color="var(--accent-orange)" />
              <div style={{ textAlign: 'left' }}>
                <strong style={{ display: 'block', fontSize: '0.85rem' }}>office_keycard_reader.jpg</strong>
                <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>Image - GPS Geolocation coordinates</span>
              </div>
            </button>
          </div>
        </div>
      </div>

      {/* Extracted findings listing */}
      {metadataFindings.length > 0 && (
        <div style={{ display: 'flex', flexDirection: 'column' as const, gap: '1.5rem', marginTop: '0.5rem' }}>
          <h3 style={styles.panelTitle}>ANALYZED SPECIMEN ARTIFACTS ({metadataFindings.length})</h3>

          {metadataFindings.map((finding) => (
            <div key={finding.id} className="cyber-panel" style={styles.findingCard}>
              <div style={styles.findingHeader}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <FileDigit size={24} color="var(--accent-cyan)" />
                  <div>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 700 }}>{finding.fileName}</h4>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }} className="mono">
                      {finding.fileType} | Size: {finding.fileSize}
                    </span>
                  </div>
                </div>

                <button 
                  onClick={() => handleDelete(finding.id)}
                  style={styles.deleteBtn}
                  title="Remove findings"
                >
                  <Trash2 size={16} />
                </button>
              </div>

              <div className="grid-2" style={{ gap: '1.5rem', marginTop: '0.5rem' }}>
                {/* Meta details */}
                <div>
                  <h5 style={styles.subHeader}>EXTRACTED EXIF METADATA</h5>
                  <div style={styles.metaTable}>
                    {Object.entries(finding.metadata).map(([key, val]) => (
                      <div key={key} style={styles.metaRow}>
                        <span style={styles.metaKey}>{key}</span>
                        <span style={styles.metaVal} className="mono">{val}</span>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Leak flags */}
                <div>
                  <h5 style={styles.subHeader}>INTELLIGENCE LEAKS / EXPOSURES</h5>
                  <div style={styles.leakList}>
                    {finding.leaks.map((leak, idx) => (
                      <div key={idx} style={styles.leakItem}>
                        <ShieldAlert size={16} color="var(--accent-red)" style={{ flexShrink: 0 }} />
                        <span style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>{leak}</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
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
  dropZone: {
    display: 'flex',
    justifyContent: 'center',
    alignItems: 'center',
    height: '240px',
    border: '2px dashed var(--border-color)',
    borderRadius: '12px',
    cursor: 'pointer',
    textAlign: 'center' as const,
    transition: 'all 0.25s',
  },
  dropInner: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
  },
  loadingContainer: {
    display: 'flex',
    flexDirection: 'column' as const,
    alignItems: 'center',
  },
  spinner: {
    width: '32px',
    height: '32px',
    border: '3px solid rgba(0, 240, 255, 0.1)',
    borderTopColor: 'var(--accent-cyan)',
    borderRadius: '50%',
  },
  fileInputWrapper: {
    display: 'inline-block',
  },
  samplePanel: {
    borderColor: 'rgba(255, 255, 255, 0.05)',
  },
  sampleBtn: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
    width: '100%',
    padding: '0.75rem 1rem',
    background: 'rgba(18, 22, 32, 0.5)',
    border: '1px solid rgba(255, 255, 255, 0.05)',
    borderRadius: '8px',
    cursor: 'pointer',
    color: 'var(--text-primary)',
    transition: 'all 0.2s',
    '&:hover': {
      borderColor: 'var(--accent-cyan)',
      background: 'rgba(0, 240, 255, 0.04)',
    }
  },
  findingCard: {
    borderColor: 'rgba(0, 240, 255, 0.15)',
  },
  findingHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    borderBottom: '1px solid rgba(255, 255, 255, 0.05)',
    paddingBottom: '0.75rem',
    marginBottom: '1rem',
  },
  deleteBtn: {
    background: 'transparent',
    border: 'none',
    color: 'var(--text-muted)',
    cursor: 'pointer',
    padding: '6px',
    borderRadius: '4px',
    transition: 'all 0.2s',
  },
  subHeader: {
    fontSize: '0.8rem',
    fontWeight: 700,
    color: 'var(--text-muted)',
    letterSpacing: '0.05em',
    marginBottom: '0.75rem',
    textTransform: 'uppercase' as const,
  },
  metaTable: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '6px',
    background: 'rgba(10, 12, 16, 0.5)',
    padding: '0.75rem',
    borderRadius: '6px',
    border: '1px solid rgba(255, 255, 255, 0.03)',
  },
  metaRow: {
    display: 'flex',
    justifyContent: 'space-between',
    fontSize: '0.8rem',
    borderBottom: '1px solid rgba(255, 255, 255, 0.03)',
    paddingBottom: '4px',
    gap: '12px',
  },
  metaKey: {
    color: 'var(--text-secondary)',
    fontWeight: 500,
  },
  metaVal: {
    color: 'var(--accent-cyan)',
    textAlign: 'right' as const,
    wordBreak: 'break-all' as const,
  },
  leakList: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: '8px',
  },
  leakItem: {
    display: 'flex',
    gap: '10px',
    alignItems: 'center',
    background: 'rgba(255, 51, 102, 0.02)',
    border: '1px solid rgba(255, 51, 102, 0.1)',
    borderRadius: '6px',
    padding: '0.75rem',
  },
};

// Simple hover behavior
styles.sampleBtn = {
  ...styles.sampleBtn,
  ':hover': {
    borderColor: 'var(--accent-cyan)',
    background: 'rgba(0, 240, 255, 0.04)',
  }
} as any;
styles.deleteBtn = {
  ...styles.deleteBtn,
  ':hover': {
    color: 'var(--accent-red)',
    background: 'rgba(255, 51, 102, 0.1)',
  }
} as any;
