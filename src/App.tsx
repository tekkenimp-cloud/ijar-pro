import { useState } from 'react';
import { Building2 } from 'lucide-react';
import { Layout } from './components/Layout';
import { PinScreen } from './components/PinScreen';
import { QuickCollectModal } from './components/QuickCollectModal';
import { ReceiptVoucherModal } from './components/ReceiptVoucherModal';
import { SettlementVoucherModal } from './components/SettlementVoucherModal';
import { TenantDrawer } from './components/TenantDrawer';
import { ToastContainer } from './components/ToastContainer';
import { UpdateModal } from './components/UpdateModal';
import { useApp } from './context/AppContext';
import { DashboardPage } from './pages/DashboardPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { UnitsTenantsPage } from './pages/UnitsTenantsPage';
import { VouchersPage } from './pages/VouchersPage';

export default function App() {
  const { loading, isUnlocked, activeTab, setActiveTab } = useApp();
  const [pendingAssignUnitId, setPendingAssignUnitId] = useState<string | null>(null);

  if (loading) {
    return (
      <div className="min-h-screen bg-surface-950 text-white flex flex-col items-center justify-center gap-3">
        <div className="w-16 h-16 rounded-3xl bg-emerald-500/20 border border-emerald-500/30 flex items-center justify-center animate-pulse">
          <Building2 className="w-8 h-8 text-emerald-400" />
        </div>
        <p className="text-sm font-black text-slate-300">جاري تحميل منظومة إيجار برو...</p>
      </div>
    );
  }

  if (!isUnlocked) {
    return (
      <>
        <PinScreen />
        <ToastContainer />
      </>
    );
  }

  return (
    <Layout>
      {activeTab === 'dashboard' && (
        <DashboardPage
          onAssignTenantToUnit={(unitId) => {
            setPendingAssignUnitId(unitId);
            setActiveTab('units');
          }}
        />
      )}
      {activeTab === 'units' && (
        <UnitsTenantsPage
          pendingAssignUnitId={pendingAssignUnitId}
          clearPendingAssignUnit={() => setPendingAssignUnitId(null)}
        />
      )}
      {activeTab === 'vouchers' && <VouchersPage />}
      {activeTab === 'reports' && <ReportsPage />}
      {activeTab === 'settings' && <SettingsPage />}

      {/* Global Overlays */}
      <QuickCollectModal />
      <ReceiptVoucherModal />
      <SettlementVoucherModal />
      <TenantDrawer />
      <UpdateModal />
      <ToastContainer />
    </Layout>
  );
}
