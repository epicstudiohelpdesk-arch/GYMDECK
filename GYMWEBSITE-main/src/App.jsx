import { useState } from 'react';
import { MotionConfig } from 'framer-motion';
import { StickyNavbar } from './components/StickyNavbar';
import { FieldSimulatorHero } from './components/FieldSimulatorHero';
import { MockupShowcase } from './components/MockupShowcase';
import { VisualFeaturePlaybook } from './components/VisualFeaturePlaybook';
import { EcosystemBento } from './components/EcosystemBento';
import { TopologySimulator } from './components/TopologySimulator';
import { PlatformFooter } from './components/PlatformFooter';
import { LaunchDialog } from './components/LaunchDialog';

export default function App() {
  const [dialogMode, setDialogMode] = useState(null);

  return (
    <MotionConfig reducedMotion="user">
      <div className="site-root">
        <a className="skip-link" href="#main-content">
          Skip to main content
        </a>

        <StickyNavbar onOpenDialog={setDialogMode} />

        <main id="main-content" tabIndex={-1}>
          <FieldSimulatorHero onOpenDialog={setDialogMode} />

          <div className="launch-feed">
            <MockupShowcase />
            <VisualFeaturePlaybook />
            <EcosystemBento />
            <TopologySimulator />
            <PlatformFooter onOpenDialog={setDialogMode} />
          </div>
        </main>

        <LaunchDialog mode={dialogMode} onOpenChange={setDialogMode} />
      </div>
    </MotionConfig>
  );
}
