import { useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { DashboardOverview } from './components/DashboardOverview';
import { TargetManager } from './components/TargetManager';
import type { Target } from './components/TargetManager';
import { DorkBuilder } from './components/DorkBuilder';
import { UsernameTracker } from './components/UsernameTracker';
import type { UsernameFinding } from './components/UsernameTracker';
import { MetadataAnalyzer } from './components/MetadataAnalyzer';
import type { MetadataRecord } from './components/MetadataAnalyzer';
import { ReportBuilder } from './components/ReportBuilder';

function App() {
  const [activeTab, setActiveTab] = useState('dashboard');
  
  // Pre-load demo targets so the app is instantly interactive and visually complete
  const [targets, setTargets] = useState<Target[]>([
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
  ]);

  const [usernameFindings, setUsernameFindings] = useState<Record<string, UsernameFinding[]>>({});
  const [metadataFindings, setMetadataFindings] = useState<MetadataRecord[]>([]);

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard':
        return (
          <DashboardOverview
            targets={targets}
            usernameFindings={usernameFindings}
            metadataFindings={metadataFindings}
            setActiveTab={setActiveTab}
          />
        );
      case 'targets':
        return (
          <TargetManager
            targets={targets}
            setTargets={setTargets}
          />
        );
      case 'dorks':
        return (
          <DorkBuilder
            targets={targets}
          />
        );
      case 'usernames':
        return (
          <UsernameTracker
            targets={targets}
            usernameFindings={usernameFindings}
            setUsernameFindings={setUsernameFindings}
          />
        );
      case 'metadata':
        return (
          <MetadataAnalyzer
            metadataFindings={metadataFindings}
            setMetadataFindings={setMetadataFindings}
          />
        );
      case 'report':
        return (
          <ReportBuilder
            targets={targets}
            usernameFindings={usernameFindings}
            metadataFindings={metadataFindings}
          />
        );
      default:
        return (
          <DashboardOverview
            targets={targets}
            usernameFindings={usernameFindings}
            metadataFindings={metadataFindings}
            setActiveTab={setActiveTab}
          />
        );
    }
  };

  return (
    <div className="app-container">
      <Sidebar 
        activeTab={activeTab} 
        setActiveTab={setActiveTab} 
        targetCount={targets.length} 
      />
      <main className="main-content">
        {renderContent()}
      </main>
    </div>
  );
}

export default App;
