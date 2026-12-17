/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - GLOBAL CRM CONTEXT (CRMContext.jsx)
   ========================================================================== */

import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { translations, getTranslation } from '../services/i18nService.js';
import { getMetalRates, saveMetalRates } from '../services/goldRateService.js';
import { getRecord, putRecord } from '../db/database.js';
import { getAllCustomers, syncLedgersFromTally, pruneLegacyData } from '../services/customerService.js';
import { autoQueueTodaysCelebrationWishes, autoScheduleUpcomingCelebrations } from '../services/autoWishService.js';
import { startTallyLiveStream, checkTallyHealth, triggerTallySyncNow, syncTallyConfigToServer } from '../services/tallySyncService.js';

const CRMContext = createContext(null);

export function CRMProvider({ children }) {
  const [activeView, setActiveView] = useState('dashboard');
  const [theme, setTheme] = useState(() => localStorage.getItem('karajgikar_theme') || 'dark');
  const [language, setLanguage] = useState(() => localStorage.getItem('karajgikar_lang') || 'en');
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [metalRates, setMetalRates] = useState({ gold22k: 6850, gold24k: 7450, gold18k: 5600, silver: 88, updatedAt: '' });
  const [toasts, setToasts] = useState([]);
  const [refreshKey, setRefreshKey] = useState(0);

  // Security Lock
  const [isUnlocked, setIsUnlocked] = useState(true);
  const [pinProtectionEnabled, setPinProtectionEnabled] = useState(false);

  // Tally Prime Live Sync Status
  const [tallyStatus, setTallyStatus] = useState({ agentOnline: false, tallyOnline: false, activeCompany: '', openCompanies: [], lastError: '', lastErrorCode: '', errorLogCount: 0, warnLogCount: 0, lastSync: null });

  // Global Modals / Drawers State
  const [quickAddCustomerOpen, setQuickAddCustomerOpen] = useState(false);
  const [quickAddPurchaseOpen, setQuickAddPurchaseOpen] = useState(false);
  const [purchaseModalCustomerId, setPurchaseModalCustomerId] = useState(null);
  const [activeCustomerProfileId, setActiveCustomerProfileId] = useState(null);
  const [activeInvoicePurchase, setActiveInvoicePurchase] = useState(null);
  const [confirmDialogState, setConfirmDialogState] = useState({ isOpen: false, title: '', message: '', onConfirm: null });

  const openRecordPurchaseModal = (targetCustId = null) => {
    setPurchaseModalCustomerId(targetCustId);
    setQuickAddPurchaseOpen(true);
  };

  const closeRecordPurchaseModal = () => {
    setQuickAddPurchaseOpen(false);
    setPurchaseModalCustomerId(null);
  };

  // Apply Theme to Document root
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('karajgikar_theme', theme);
  }, [theme]);

  // Load Metal Rates & Security Settings & Run Automated Daily Wishes Scan on mount
  useEffect(() => {
    async function init() {
      try {
        const rates = await getMetalRates();
        setMetalRates(rates);

        const pinSetting = await getRecord('settings', 'pin_security');
        if (pinSetting && pinSetting.enabled) {
          setPinProtectionEnabled(true);
          setIsUnlocked(false);
        }

        // 1. Hydrate instant saved data from device disk & cached server vouchers immediately (< 20ms, zero Tally blocking!)
        try {
          const { getAllRecords, ensureStorageHydrated } = await import('../db/database.js');
          await ensureStorageHydrated();
          const existingPurch = await getAllRecords('purchases');
          if (!existingPurch || existingPurch.length === 0) {
            const origin = window.location.origin.startsWith('http') ? window.location.origin : 'http://localhost:5173';
            const cacheRes = await fetch(`${origin}/api/all-vouchers`).catch(() => null);
            if (cacheRes && cacheRes.ok) {
              const cacheData = await cacheRes.json();
              if (cacheData && Array.isArray(cacheData.vouchers) && cacheData.vouchers.length > 0) {
                const { ingestTallyVouchersBatch } = await import('../services/tallySyncService.js');
                if (typeof ingestTallyVouchersBatch === 'function') {
                  await ingestTallyVouchersBatch(cacheData.vouchers, { isColdStart: true });
                }
              }
            }
          }
          triggerRefresh();
        } catch (e) { }

        // 2. Non-blocking Tally config sync & background live reconciliation (never stalls app startup)
        try {
          await syncTallyConfigToServer(null, { syncNow: false });
          const health = await checkTallyHealth();
          setTallyStatus(prev => ({ ...prev, ...health, lastSync: new Date().toISOString() }));
          await pruneLegacyData();
          const [ledgerOutcome, syncOutcome] = await Promise.all([
            syncLedgersFromTally({ enrichOnly: true }).catch(() => null),
            triggerTallySyncNow({ incremental: true }).catch(() => null)
          ]);
          if (syncOutcome) {
            setTallyStatus(prev => ({
              ...prev,
              tallyOnline: syncOutcome.tallyConnected !== undefined ? !!syncOutcome.tallyConnected : prev.tallyOnline,
              activeCompany: syncOutcome.activeCompany || prev.activeCompany,
              openCompanies: (Array.isArray(syncOutcome.openCompanies) && syncOutcome.openCompanies.length > 0) ? syncOutcome.openCompanies : prev.openCompanies,
              lastError: syncOutcome.lastError !== undefined ? syncOutcome.lastError : prev.lastError,
              lastErrorCode: syncOutcome.lastErrorCode !== undefined ? syncOutcome.lastErrorCode : prev.lastErrorCode,
              lastSync: new Date().toISOString()
            }));
          }
          if ((syncOutcome && syncOutcome.newBillsCount > 0) || (ledgerOutcome && ledgerOutcome.count > 0)) {
            triggerRefresh();
          }
        } catch (e) {
          // quiet offline fallback
        }

        // Automated daily celebration wish queueing for SMS gateway
        const customers = await getAllCustomers();
        const autoWishRes = await autoQueueTodaysCelebrationWishes(customers);
        if (autoWishRes && autoWishRes.queuedCount > 0) {
          showToast(`Automated SMS Queue: Queued ${autoWishRes.queuedCount} celebration wishes for SMS gateway!`, 'info');
        }

        // Automated Fast2SMS cloud scheduling for all upcoming celebrations as entered in CRM
        const autoSchedRes = await autoScheduleUpcomingCelebrations(customers, 30);
        if (autoSchedRes && autoSchedRes.scheduledCount > 0) {
          showToast(`⏰ Fast2SMS Cloud: Automatically scheduled ${autoSchedRes.scheduledCount} upcoming greeting(s) for 10:00 AM!`, 'success');
        }
      } catch (e) {
        console.error('Initialization error:', e);
      }
    }
    init();

    // Listen for Electron refresh event (when restored from background or second instance opened)
    if (typeof window !== 'undefined' && window.electronAPI && window.electronAPI.onRefreshData) {
      window.electronAPI.onRefreshData(() => {
        console.log('[ELECTRON] Re-opened from background: refreshing all CRM data');
        syncLedgersFromTally({ enrichOnly: true })
          .catch(() => { })
          .then(() => triggerTallySyncNow({ incremental: true }))
          .catch(() => { })
          .finally(() => triggerRefresh());
      });
    }

    // Instant refresh when user switches back to the application window
    let lastFocusSync = 0;
    const handleFocus = () => {
      const now = Date.now();
      if (now - lastFocusSync > 8000) {
        lastFocusSync = now;
        triggerTallySyncNow({ incremental: true })
          .then(res => {
            if (res && res.newBillsCount > 0) triggerRefresh();
          })
          .catch(() => { });
        syncLedgersFromTally({ enrichOnly: true })
          .then(res => {
            if (res && res.count > 0) triggerRefresh();
          })
          .catch(() => { });
      }
    };
    window.addEventListener('focus', handleFocus);
    return () => {
      window.removeEventListener('focus', handleFocus);
    };
  }, []);

  // Periodic Background Reconciliation (server.js handles 8s Tally polling & pushes instant SSE;
  // frontend reconciles every 20s so we never double-hammer large 184MB Tally databases)
  useEffect(() => {
    let isPolling = false;
    const autoSyncTimer = setInterval(async () => {
      if (isPolling) return;
      isPolling = true;
      try {
        const res = await triggerTallySyncNow({ incremental: true });
        if (res) {
          setTallyStatus(prev => ({
            ...prev,
            agentOnline: true,
            tallyOnline: res.tallyConnected !== undefined ? !!res.tallyConnected : prev.tallyOnline,
            activeCompany: res.activeCompany || prev.activeCompany,
            openCompanies: (Array.isArray(res.openCompanies) && res.openCompanies.length > 0) ? res.openCompanies : prev.openCompanies,
            lastError: res.lastError !== undefined ? res.lastError : prev.lastError,
            lastErrorCode: res.lastErrorCode !== undefined ? res.lastErrorCode : prev.lastErrorCode,
            lastSync: new Date().toISOString()
          }));
          if (res.newBillsCount > 0) {
            triggerRefresh();
          }
        }
      } catch (e) {
      } finally {
        isPolling = false;
      }
    }, 12000);

    return () => clearInterval(autoSyncTimer);
  }, []);

  // Connect to Tally Prime Live Sync Stream (Real-time SSE push)
  useEffect(() => {
    const unsubscribe = startTallyLiveStream(
      async (newVoucherOutcome) => {
        const { customer, purchase, smsSent, status } = newVoucherOutcome;
        const displayBill = purchase?.invoiceNo || purchase?.id || '';
        showToast(
          `✨ ${status === 'UPDATED' ? 'Updated' : 'New'} Tally Prime Bill Synced: ₹${Number(purchase?.amount || 0).toLocaleString('en-IN')} for ${customer?.name || 'Customer'} (Bill #${displayBill})!${smsSent ? ' 📱 SMS delivered (AX-KARJEW-S)' : ''}`,
          'success'
        );
        triggerRefresh();
      },
      (status) => {
        setTallyStatus(prev => ({
          ...prev,
          agentOnline: status.agentOnline !== undefined ? !!status.agentOnline : prev.agentOnline,
          tallyOnline: status.tallyOnline !== undefined ? !!status.tallyOnline : prev.tallyOnline,
          activeCompany: status.activeCompany || prev.activeCompany,
          openCompanies: Array.isArray(status.openCompanies) ? status.openCompanies : prev.openCompanies,
          lastError: status.lastError !== undefined ? status.lastError : prev.lastError,
          lastErrorCode: status.lastErrorCode !== undefined ? status.lastErrorCode : prev.lastErrorCode,
          errorLogCount: status.latestLog?.level === 'ERROR' ? (prev.errorLogCount || 0) + 1 : (status.errorLogCount ?? prev.errorLogCount),
          warnLogCount: status.latestLog?.level === 'WARN' ? (prev.warnLogCount || 0) + 1 : (status.warnLogCount ?? prev.warnLogCount),
          lastSync: new Date().toISOString()
        }));
        if (status.companySwitched && status.activeCompany) {
          showToast(`🔄 Switched active Tally company: ${status.activeCompany}`, 'info');
          triggerRefresh();
        }
      }
    );

    return () => {
      if (unsubscribe) unsubscribe();
    };
  }, []);

  const toggleTheme = () => {
    setTheme(prev => (prev === 'dark' ? 'light' : 'dark'));
  };

  const changeLanguage = (newLang) => {
    setLanguage(newLang);
    localStorage.setItem('karajgikar_lang', newLang);
  };

  const t = (key) => {
    return getTranslation(language, key);
  };

  const updateRates = async (newRates) => {
    const updated = await saveMetalRates(newRates);
    setMetalRates(updated);
    showToast('Metal rates updated successfully!', 'success');
  };

  const showToast = (message, type = 'success') => {
    const id = Date.now() + Math.random();
    setToasts(prev => [...prev, { id, message, type }]);
    setTimeout(() => {
      removeToast(id);
    }, 3800);
  };

  const removeToast = (id) => {
    setToasts(prev => prev.filter(t => t.id !== id));
  };

  const triggerRefresh = () => {
    setRefreshKey(k => k + 1);
  };

  const openConfirm = (title, message, onConfirm) => {
    setConfirmDialogState({
      isOpen: true,
      title,
      message,
      onConfirm: async () => {
        setConfirmDialogState(prev => ({ ...prev, isOpen: false }));
        if (onConfirm) await onConfirm();
      }
    });
  };

  const closeConfirm = () => {
    setConfirmDialogState({ isOpen: false, title: '', message: '', onConfirm: null });
  };

  const unlockApp = async (pin) => {
    const pinSetting = await getRecord('settings', 'pin_security');
    const validPin = (pinSetting && pinSetting.pin) ? pinSetting.pin : '1234';
    if (pin === validPin) {
      setIsUnlocked(true);
      return true;
    }
    return false;
  };

  const lockApp = () => {
    setIsUnlocked(false);
    showToast('System locked for security 🔒', 'info');
  };

  const syncTallyBills = async () => {
    showToast('Connecting to Tally Prime (Full Sync)...', 'info');
    const res = await triggerTallySyncNow({ fullSync: true });
    if (res.success) {
      if (!res.tallyConnected) {
        showToast(`Tally Standby: ${res.lastError || 'Open Tally Prime on Port 9000. See System Logs for troubleshooting.'}`, 'warning');
      } else if (res.newBillsCount > 0) {
        showToast(`Successfully synced ${res.newBillsCount} new/updated bills from Tally Prime! ✨`, 'success');
      } else {
        showToast(`Tally Prime Live — up to date (${res.totalDetected || 0} vouchers synced).`, 'info');
      }
      triggerRefresh();
    } else {
      showToast(`Tally Sync: ${res.error}`, 'warning');
    }
    return res;
  };

  return (
    <CRMContext.Provider value={{
      activeView,
      setActiveView,
      theme,
      toggleTheme,
      language,
      setLanguage: changeLanguage,
      t,
      sidebarCollapsed,
      setSidebarCollapsed,
      mobileMenuOpen,
      setMobileMenuOpen,
      metalRates,
      updateRates,
      toasts,
      showToast,
      removeToast,
      refreshKey,
      triggerRefresh,
      isUnlocked,
      unlockApp,
      lockApp,
      pinProtectionEnabled,
      setPinProtectionEnabled,
      tallyStatus,
      syncTallyBills,
      quickAddCustomerOpen,
      setQuickAddCustomerOpen,
      quickAddPurchaseOpen,
      setQuickAddPurchaseOpen,
      purchaseModalCustomerId,
      openRecordPurchaseModal,
      closeRecordPurchaseModal,
      activeCustomerProfileId,
      setActiveCustomerProfileId,
      activeInvoicePurchase,
      setActiveInvoicePurchase,
      confirmDialogState,
      openConfirm,
      closeConfirm
    }}>
      {children}
    </CRMContext.Provider>
  );
}

export function useCRM() {
  const context = useContext(CRMContext);
  if (!context) {
    throw new Error('useCRM must be used within a CRMProvider');
  }
  return context;
}
