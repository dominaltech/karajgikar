/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - APP ROOT (App.jsx)
   ========================================================================== */

import React, { useState } from 'react';
import { useCRM } from './context/CRMContext.jsx';
import Sidebar from './components/Layout/Sidebar.jsx';
import Header from './components/Layout/Header.jsx';
import ToastContainer from './components/Layout/ToastContainer.jsx';
import ConfirmModal from './components/Layout/ConfirmModal.jsx';
import LoginModal from './components/Auth/LoginModal.jsx';

// Main Views
import DashboardView from './components/Dashboard/DashboardView.jsx';
import CustomerDirectory from './components/Customers/CustomerDirectory.jsx';
import CustomerProfilePage from './components/Customers/CustomerProfilePage.jsx';
import PurchasesList from './components/Purchases/PurchasesList.jsx';
import PurchaseDetailPage from './components/Purchases/PurchaseDetailPage.jsx';
import AddPurchaseModal from './components/Purchases/AddPurchaseModal.jsx';
import BirthdaysView from './components/Birthdays/BirthdaysView.jsx';
import FestivalsView from './components/Festivals/FestivalsView.jsx';
import InactiveCustomersView from './components/Inactive/InactiveCustomersView.jsx';
import MessageQueueView from './components/Messages/MessageQueueView.jsx';
import LogsView from './components/Logs/LogsView.jsx';
import SettingsView from './components/Settings/SettingsView.jsx';

export default function App() {
  const {
    activeView,
    sidebarCollapsed,
    isUnlocked,
    quickAddPurchaseOpen,
    purchaseModalCustomerId,
    closeRecordPurchaseModal,
    activeCustomerProfileId,
    setActiveCustomerProfileId,
    activeInvoicePurchase,
    setActiveInvoicePurchase
  } = useCRM();

  // Check if opened as standalone different page via /?bill=123 or ?invoice=123
  const [standaloneBill, setStandaloneBill] = useState(null);
  const [loadingStandalone, setLoadingStandalone] = useState(() => {
    if (typeof window !== 'undefined' && window.location) {
      const params = new URLSearchParams(window.location.search);
      return !!(params.get('bill') || params.get('invoice'));
    }
    return false;
  });

  React.useEffect(() => {
    if (typeof window === 'undefined' || !window.location) return;
    const params = new URLSearchParams(window.location.search);
    const billId = params.get('bill') || params.get('invoice');
    if (billId) {
      import('./services/purchaseService.js').then(({ getAllPurchases }) => {
        getAllPurchases().then(list => {
          const found = list.find(p => String(p.invoiceNo || p.id).toLowerCase() === String(billId).toLowerCase())
            || list.find(p => String(p.id).toLowerCase() === String(billId).toLowerCase());
          if (found) {
            setStandaloneBill(found);
          }
          setLoadingStandalone(false);
        }).catch(() => setLoadingStandalone(false));
      }).catch(() => setLoadingStandalone(false));
    }
  }, []);

  if (loadingStandalone) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-main)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-gold)' }}>
        <div style={{ textAlign: 'center' }}>
          <div style={{ fontSize: '1.2rem', fontWeight: 600, marginBottom: '8px' }}>Loading Bill Details...</div>
          <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>Opening bill in dedicated page</div>
        </div>
      </div>
    );
  }

  if (standaloneBill) {
    return (
      <div style={{ minHeight: '100vh', background: 'var(--bg-main)', padding: '24px' }}>
        <PurchaseDetailPage
          purchase={standaloneBill}
          isStandalonePage={true}
          onBack={() => {
            if (window.opener) {
              window.close();
            } else {
              window.location.href = window.location.pathname;
            }
          }}
        />
        <ToastContainer />
      </div>
    );
  }

  // Global ESC key to close active detail view (Customer Profile or Invoice Page)
  React.useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (activeInvoicePurchase) {
          e.preventDefault();
          setActiveInvoicePurchase(null);
        } else if (activeCustomerProfileId) {
          e.preventDefault();
          setActiveCustomerProfileId(null);
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [activeInvoicePurchase, activeCustomerProfileId, setActiveInvoicePurchase, setActiveCustomerProfileId]);

  // If locked with PIN
  if (!isUnlocked) {
    return <LoginModal />;
  }

  const isDetailView = Boolean(activeCustomerProfileId || activeInvoicePurchase);

  return (
    <div className={`app-container ${isDetailView ? 'detail-fullscreen-active' : ''}`}>
      {/* Hide Sidebar in detail view for full-width immersion */}
      {!isDetailView && <Sidebar />}

      {/* Main Content Area */}
      <div className={`main-wrapper ${isDetailView ? 'fullscreen-mode' : (sidebarCollapsed ? 'sidebar-collapsed' : '')}`}>
        {/* Hide Header in detail view */}
        {!isDetailView && <Header />}

        <main className={`main-content ${isDetailView ? 'fullscreen-content' : ''}`}>
          {activeInvoicePurchase ? (
            <PurchaseDetailPage
              purchase={activeInvoicePurchase}
              onBack={() => setActiveInvoicePurchase(null)}
            />
          ) : activeCustomerProfileId ? (
            <CustomerProfilePage
              customerId={activeCustomerProfileId}
              onBack={() => setActiveCustomerProfileId(null)}
            />
          ) : (
            <>
              {activeView === 'dashboard' && <DashboardView />}
              {activeView === 'customers' && <CustomerDirectory />}
              {activeView === 'purchases' && <PurchasesList />}
              {activeView === 'birthdays' && <BirthdaysView />}
              {activeView === 'festivals' && <FestivalsView />}
              {activeView === 'inactive' && <InactiveCustomersView />}
              {activeView === 'messages' && <MessageQueueView />}
              {activeView === 'logs' && <LogsView />}
              {activeView === 'settings' && <SettingsView />}
            </>
          )}
        </main>
      </div>

      {/* Global Modals */}
      <AddPurchaseModal
        isOpen={quickAddPurchaseOpen}
        defaultCustomerId={purchaseModalCustomerId}
        onClose={closeRecordPurchaseModal}
      />

      <ToastContainer />
      <ConfirmModal />
    </div>
  );
}
