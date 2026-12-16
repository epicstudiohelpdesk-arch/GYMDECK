import React, { useState } from 'react';
import { AuthProvider, useCentralAuth } from './auth/AuthContext';
import { CENTRAL_NAV_ITEMS, CentralModuleId, getVisibleNavItems } from './auth/permissions';
import { CentralShell } from './layouts/CentralShell';
import { LoginPage } from './pages/LoginPage';
import { MfaChallengePage } from './pages/MfaChallengePage';
import { MfaOnboardingPage } from './pages/MfaOnboardingPage';
import { ExecutiveOverviewPage } from './pages/ExecutiveOverviewPage';
import { InstallationIntelligencePage } from './pages/InstallationIntelligencePage';
import { OwnerRegistryPage } from './pages/OwnerRegistryPage';
import { GymRegistryPage } from './pages/GymRegistryPage';
import { ConsentPrivacyPage } from './pages/ConsentPrivacyPage';
import { AdvertisementStudioPage } from './pages/AdvertisementStudioPage';
import { DistributionCentrePage } from './pages/DistributionCentrePage';
import { ContentManagementPage } from './pages/ContentManagementPage';
import { EngineeringHealthPage } from './pages/EngineeringHealthPage';
import { CompanyAdministrationPage } from './pages/CompanyAdministrationPage';
import { MarketplaceGovernancePage } from './pages/MarketplaceGovernancePage';
import { ShopManagementPage } from './pages/ShopManagementPage';
import { LogisticsControlPage } from './pages/LogisticsControlPage';
import { PlannedModulePage } from './pages/PlannedModulePage';

const CentralWorkspace: React.FC = () => {
  const { step, admin } = useCentralAuth();
  const [activeModule, setActiveModule] = useState<CentralModuleId>('overview');

  if (step === 'UNAUTHENTICATED') {
    return <LoginPage />;
  }

  if (step === 'MFA_CHALLENGE') {
    return <MfaChallengePage />;
  }

  if (step === 'MFA_ONBOARDING') {
    return <MfaOnboardingPage />;
  }

  const visibleItems = getVisibleNavItems(admin?.permissions ?? []);
  const currentItem =
    visibleItems.find((item) => item.id === activeModule) ??
    visibleItems[0] ??
    CENTRAL_NAV_ITEMS[0]!;

  return (
    <CentralShell
      activeModule={currentItem.id}
      onSelectModule={setActiveModule}
      pageTitle={currentItem.label}
      pageSubtitle={currentItem.summary}
    >
      {currentItem.id === 'overview' ? (
        <ExecutiveOverviewPage />
      ) : currentItem.id === 'installations' ? (
        <InstallationIntelligencePage />
      ) : currentItem.id === 'owners' ? (
        <OwnerRegistryPage />
      ) : currentItem.id === 'gyms' ? (
        <GymRegistryPage />
      ) : currentItem.id === 'consents' ? (
        <ConsentPrivacyPage />
      ) : currentItem.id === 'ad-studio' ? (
        <AdvertisementStudioPage />
      ) : currentItem.id === 'shop-studio' ? (
        <ShopManagementPage />
      ) : currentItem.id === 'logistics' ? (
        <LogisticsControlPage />
      ) : currentItem.id === 'marketplace' ? (
        <MarketplaceGovernancePage />
      ) : currentItem.id === 'distribution' ? (
        <DistributionCentrePage />
      ) : currentItem.id === 'content' ? (
        <ContentManagementPage />
      ) : currentItem.id === 'engineering' ? (
        <EngineeringHealthPage />
      ) : currentItem.id === 'administration' ? (
        <CompanyAdministrationPage />
      ) : (
        <PlannedModulePage item={currentItem} />
      )}
    </CentralShell>
  );
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <CentralWorkspace />
    </AuthProvider>
  );
};

export default App;
