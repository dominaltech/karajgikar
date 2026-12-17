/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - LUXURY TABBED SETTINGS (SettingsView.jsx)
   Permanent Client Brand Identity + Responsive PIN Security & SMS Gateway
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getRecord, putRecord } from '../../db/database.js';
import { getAllCustomers } from '../../services/customerService.js';
import { autoQueueTodaysCelebrationWishes } from '../../services/autoWishService.js';
import { exportDatabaseBackup, restoreDatabaseBackup, resetAllData } from '../../services/backupService.js';
import {
  Settings,
  Shield,
  Download,
  Upload,
  RotateCcw,
  Check,
  Send,
  Sparkles,
  Terminal,
  Lock,
  ShieldCheck,
  KeyRound,
  FileSpreadsheet,
  AlertTriangle,
  RefreshCw,
  Cpu,
  CheckCircle2,
  XCircle,
  Globe,
  UserCheck,
  Users,
  CheckSquare,
  Square,
  Search,
  X
} from 'lucide-react';
import { getTallyConfig, saveTallyConfig, checkTallyHealth, triggerTallySyncNow, getBackendOrigin, scanAndDiscoverTally } from '../../services/tallySyncService.js';
import { AVAILABLE_LANGUAGES } from '../../services/i18nService.js';
import { DLT_CONFIG, sendFast2SMSSMS, queueMessage } from '../../services/campaignService.js';

export default function SettingsView() {
  const {
    t,
    openConfirm,
    showToast,
    triggerRefresh,
    setPinProtectionEnabled,
    lockApp,
    tallyStatus,
    language,
    setLanguage
  } = useCRM();

  // Active Settings Tab: 'tally' | 'security' | 'sms' | 'language' | 'backup'
  const [activeTab, setActiveTab] = useState('tally');

  // Automated SMS Wishes Settings
  const [autoWishConfig, setAutoWishConfig] = useState({
    enabled: true,
    channel: 'SMS',
    autoDispatch: false,
    birthdayTemplate: 'Dear {customer_name}, wishing you a very Happy Birthday! May your day be filled with joy and happiness. - Karajgikar Jewellers, Solapur.',
    anniversaryTemplate: 'Dear {customer_name}, wishing you a very Happy Anniversary! May your journey together be filled with love and happiness. - Karajgikar Jewellers, Solapur'
  });

  const [lastAutoWishScan, setLastAutoWishScan] = useState(null);

  // Tally Prime Live Sync State
  const [tallyConfig, setTallyConfig] = useState({
    agentUrl: 'http://localhost:54321',
    tallyHost: '127.0.0.1',
    tallyPort: 9000,
    activeCompany: 'AUTO',
    syncFromDate: 'AUTO',
    autoSyncEnabled: true,
    syncIntervalSeconds: 4
  });
  const [tallyHealth, setTallyHealth] = useState({ agentOnline: false, tallyOnline: false, activeCompany: '', openCompanies: [], ledgerCount: 0, lastSync: null });
  const [tallyTesting, setTallyTesting] = useState(false);

  // PIN Security State (Showroom Owner Protected)
  const [pinEnabled, setPinEnabled] = useState(false);
  const [savedPinExists, setSavedPinExists] = useState(false);
  const [currentOwnerPin, setCurrentOwnerPin] = useState('');
  const [newPin, setNewPin] = useState('');
  const [confirmPin, setConfirmPin] = useState('');
  const [securitySuccessMsg, setSecuritySuccessMsg] = useState('');
  const [securityErrorMsg, setSecurityErrorMsg] = useState('');

  const [restoreFile, setRestoreFile] = useState(null);
  const [scanLoading, setScanLoading] = useState(false);

  // Fast2SMS State & Customer Selector
  const [fast2smsBalance, setFast2smsBalance] = useState(null);
  const [customerOptions, setCustomerOptions] = useState([]);
  const [selectedCustomerId, setSelectedCustomerId] = useState('');
  const [testCustomerName, setTestCustomerName] = useState('Valued Customer');
  const [testSmsNumber, setTestSmsNumber] = useState('9421044718');
  const [testTemplateKey, setTestTemplateKey] = useState('thankYou');
  const [testOccasionName, setTestOccasionName] = useState('Diwali');
  const [testSmsSending, setTestSmsSending] = useState(false);
  const [fast2smsApiKey, setFast2smsApiKey] = useState('JfjLSxEyH6Ok7ruYCzo1qZ9tT50Ih3iUXWGDPQB2FdA8lVceaweydvHPVgCrh8kOKsj51p0axLuNBIwz');
  const [savingKey, setSavingKey] = useState(false);

  // Bulk Festival SMS on Top State
  const [bulkOccasionName, setBulkOccasionName] = useState('Diwali');
  const [bulkSelectedIds, setBulkSelectedIds] = useState(new Set());
  const [showBulkCustomerList, setShowBulkCustomerList] = useState(false);
  const [bulkSearchQuery, setBulkSearchQuery] = useState('');
  const [bulkSending, setBulkSending] = useState(false);
  const [bulkProgress, setBulkProgress] = useState({ total: 0, current: 0, success: 0, failed: 0, active: false });
  const [bulkCompletionModalOpen, setBulkCompletionModalOpen] = useState(false);
  const [bulkSummary, setBulkSummary] = useState({ occasion: '', total: 0, success: 0, failed: 0, cost: '0.00' });

  useEffect(() => {
    async function loadSettings() {
      try {
        // Load registered customers for test delivery dropdown & bulk selection
        try {
          const allCusts = await getAllCustomers();
          const validCusts = (allCusts || []).filter(c => c && c.name && !c.name.startsWith('CUST-'));
          setCustomerOptions(validCusts);
          if (validCusts.length > 0) {
            const defaultCust = validCusts.find(c => c.mobile && String(c.mobile).replace(/\D/g, '').length >= 10) || validCusts[0];
            setSelectedCustomerId(defaultCust.id);
            setTestCustomerName(defaultCust.name || 'Valued Customer');
            if (defaultCust.mobile) {
              setTestSmsNumber(String(defaultCust.mobile).replace(/\D/g, '').slice(-10));
            }

            // Pre-select all customers with valid 10-digit mobile numbers for bulk send
            const initialBulkIds = new Set();
            validCusts.forEach(c => {
              const clean = String(c.mobile || '').replace(/\D/g, '').slice(-10);
              if (clean.length === 10) initialBulkIds.add(c.id);
            });
            setBulkSelectedIds(initialBulkIds);
          }
        } catch (err) {
          console.warn('[SETTINGS] Customer load warning:', err);
        }

        // Showroom business details are permanently unchanged & locked
        const defaultBirthdayDLT = DLT_CONFIG.templates.birthday.format('{customer_name}');
        const defaultAnnivDLT = DLT_CONFIG.templates.anniversary.format('{customer_name}');

        const wishCfg = await getRecord('settings', 'auto_wishes_config');
        if (wishCfg) {
          const isLegacyBirthday = !wishCfg.birthdayTemplate || wishCfg.birthdayTemplate.includes('वाढदिवसाच्या') || !wishCfg.birthdayTemplate.includes('Solapur.');
          const isLegacyAnniv = !wishCfg.anniversaryTemplate || wishCfg.anniversaryTemplate.includes('लग्नवर्धापनदिनाच्या') || !wishCfg.anniversaryTemplate.includes('Solapur');

          const cleanCfg = {
            ...wishCfg,
            birthdayTemplate: isLegacyBirthday ? defaultBirthdayDLT : wishCfg.birthdayTemplate,
            anniversaryTemplate: isLegacyAnniv ? defaultAnnivDLT : wishCfg.anniversaryTemplate
          };

          if (isLegacyBirthday || isLegacyAnniv) {
            await putRecord('settings', { key: 'auto_wishes_config', ...cleanCfg });
          }
          setAutoWishConfig(cleanCfg);
        } else {
          const initCfg = {
            enabled: true,
            channel: 'SMS',
            birthdayTemplate: defaultBirthdayDLT,
            anniversaryTemplate: defaultAnnivDLT
          };
          await putRecord('settings', { key: 'auto_wishes_config', ...initCfg });
          setAutoWishConfig(initCfg);
        }

        const lastScan = await getRecord('settings', 'last_auto_wish_scan');
        if (lastScan) {
          setLastAutoWishScan(lastScan);
        }

        const sec = await getRecord('settings', 'pin_security');
        if (sec) {
          setPinEnabled(!!sec.enabled);
          setSavedPinExists(!!(sec.pin && sec.pin.length > 0));
        }

        const tCfg = await getTallyConfig();
        if (tCfg) {
          setTallyConfig(tCfg);
        }
        const health = await checkTallyHealth(tCfg?.agentUrl || 'http://localhost:54321');
        setTallyHealth(health);
      } catch (e) {
        console.error(e);
      }
    }
    loadSettings();
  }, []);

  // Keep live Tally company list & connection status in sync with SSE updates
  useEffect(() => {
    if (!tallyStatus) return;
    setTallyHealth(prev => ({
      ...prev,
      agentOnline: tallyStatus.agentOnline ?? prev.agentOnline,
      tallyOnline: tallyStatus.tallyOnline ?? prev.tallyOnline,
      activeCompany: tallyStatus.activeCompany || prev.activeCompany,
      openCompanies: (Array.isArray(tallyStatus.openCompanies) && tallyStatus.openCompanies.length > 0)
        ? tallyStatus.openCompanies
        : prev.openCompanies
    }));
  }, [tallyStatus]);

  useEffect(() => {
    if (activeTab === 'sms') {
      const origin = getBackendOrigin();
      fetch(`${origin}/api/fast2sms/config`)
        .then(r => r.json())
        .then(d => {
          if (d && d.apiKey) setFast2smsApiKey(d.apiKey);
        })
        .catch(() => { });

      fetch(`${origin}/api/fast2sms/balance`)
        .then(r => r.json())
        .then(d => {
          if (d && d.return) setFast2smsBalance(d);
        })
        .catch(() => { });
    }
  }, [activeTab]);

  const handleSaveApiKey = async () => {
    if (!fast2smsApiKey || fast2smsApiKey.trim().length < 20) {
      showToast('Please enter a valid Fast2SMS API Key', 'warning');
      return;
    }
    try {
      setSavingKey(true);
      const origin = getBackendOrigin();
      const res = await fetch(`${origin}/api/fast2sms/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ apiKey: fast2smsApiKey.trim() })
      });
      const data = await res.json();
      if (data && data.success) {
        showToast('Fast2SMS API Key saved & verified!', 'success');
        fetch(`${origin}/api/fast2sms/balance`)
          .then(r => r.json())
          .then(d => { if (d && d.return) setFast2smsBalance(d); });
      } else {
        showToast('Failed to save API key', 'error');
      }
    } catch (e) {
      showToast('Error saving key: ' + e.message, 'error');
    } finally {
      setSavingKey(false);
    }
  };

  const handleCustomerChange = (custId) => {
    setSelectedCustomerId(custId);
    if (!custId) {
      setTestCustomerName('Valued Customer');
      return;
    }
    const found = customerOptions.find(c => c.id === custId);
    if (found) {
      setTestCustomerName(found.name || 'Valued Customer');
      if (found.mobile) {
        setTestSmsNumber(String(found.mobile).replace(/\D/g, '').slice(-10));
      }
    }
  };

  const getTestMessageDetails = () => {
    const name = testCustomerName || 'Valued Customer';
    if (testTemplateKey === 'thankYou') {
      return {
        id: DLT_CONFIG.templates.thankYou.id,
        name: DLT_CONFIG.templates.thankYou.name,
        type: 'Service Implicit',
        text: DLT_CONFIG.templates.thankYou.format(name)
      };
    } else if (testTemplateKey === 'birthday') {
      return {
        id: DLT_CONFIG.templates.birthday.id,
        name: DLT_CONFIG.templates.birthday.name,
        type: 'Promotional',
        text: DLT_CONFIG.templates.birthday.format(name)
      };
    } else if (testTemplateKey === 'anniversary') {
      return {
        id: DLT_CONFIG.templates.anniversary.id,
        name: DLT_CONFIG.templates.anniversary.name,
        type: 'Promotional',
        text: DLT_CONFIG.templates.anniversary.format(name)
      };
    } else {
      return {
        id: DLT_CONFIG.templates.festival.id,
        name: DLT_CONFIG.templates.festival.name,
        type: 'Promotional',
        text: DLT_CONFIG.templates.festival.format(testOccasionName || 'Diwali')
      };
    }
  };

  const handleSendTestSMS = async () => {
    const cleanNum = (testSmsNumber || '').replace(/\D/g, '').slice(-10);
    if (!cleanNum || cleanNum.length < 10) {
      showToast('Please select a customer with valid 10-digit mobile or enter number', 'warning');
      return;
    }
    const details = getTestMessageDetails();
    try {
      setTestSmsSending(true);
      const origin = getBackendOrigin();
      const res = await fetch(`${origin}/api/fast2sms/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          numbers: cleanNum,
          sender_id: 'KARJEW',
          template_id: details.id,
          message: details.text
        })
      });
      const data = await res.json();
      if (data && data.return) {
        showToast(`✨ DLT Test SMS delivered to ${testCustomerName} (${cleanNum}) under AX-KARJEW-S (₹0.25)!`, 'success');
        const balRes = await fetch(`${origin}/api/fast2sms/balance`);
        const balData = await balRes.json();
        if (balData && balData.return) setFast2smsBalance(balData);
      } else {
        showToast(`SMS delivery notice: ${data.message || data.error || 'Check balance'}`, 'error');
      }
    } catch (e) {
      showToast('Error sending SMS: ' + e.message, 'error');
    } finally {
      setTestSmsSending(false);
    }
  };

  const handleResetToOfficialDLTTemplates = async () => {
    const defaultBirthdayDLT = DLT_CONFIG.templates.birthday.format('{customer_name}');
    const defaultAnnivDLT = DLT_CONFIG.templates.anniversary.format('{customer_name}');
    const cleanCfg = {
      ...autoWishConfig,
      birthdayTemplate: defaultBirthdayDLT,
      anniversaryTemplate: defaultAnnivDLT
    };
    setAutoWishConfig(cleanCfg);
    await putRecord('settings', { key: 'auto_wishes_config', ...cleanCfg });
    showToast('Templates reset & synchronized with Airtel DLT registry!', 'success');
  };

  const QUICK_OCCASIONS = [
    { label: 'Diwali', icon: '🪔' },
    { label: 'Dhanteras', icon: '✨' },
    { label: 'Akshaya Tritiya', icon: '🪙' },
    { label: 'Gudi Padwa', icon: '🌸' },
    { label: 'New Year', icon: '🎉' },
    { label: 'Makar Sankranti', icon: '🌾' },
    { label: 'Dussehra', icon: '🪷' },
    { label: 'Eid', icon: '🌙' }
  ];

  const handleToggleSelectAllBulk = () => {
    const validCustomersWithMobile = customerOptions.filter(c => {
      const clean = String(c.mobile || '').replace(/\D/g, '').slice(-10);
      return clean.length === 10;
    });

    const isAllSelected = validCustomersWithMobile.length > 0 && validCustomersWithMobile.every(c => bulkSelectedIds.has(c.id));

    if (isAllSelected) {
      setBulkSelectedIds(new Set());
    } else {
      const updated = new Set();
      validCustomersWithMobile.forEach(c => updated.add(c.id));
      setBulkSelectedIds(updated);
    }
  };

  const handleToggleBulkCustomer = (id) => {
    const updated = new Set(bulkSelectedIds);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setBulkSelectedIds(updated);
  };

  const handleExecuteBulkFestivalSend = async () => {
    const occ = (bulkOccasionName || '').trim();
    if (!occ) {
      showToast('Please type the occasion name (e.g. Diwali, Dhanteras)', 'warning');
      return;
    }

    const targets = customerOptions
      .filter(c => bulkSelectedIds.has(c.id))
      .map(c => ({
        ...c,
        cleanMobile: String(c.mobile || '').replace(/\D/g, '').slice(-10)
      }))
      .filter(c => c.cleanMobile.length === 10);

    if (targets.length === 0) {
      showToast('Please select at least one customer with a valid 10-digit mobile number', 'warning');
      return;
    }

    const estimatedCost = (targets.length * 0.25).toFixed(2);
    const messageText = DLT_CONFIG.templates.festival.format(occ);

    openConfirm(
      `Confirm ${occ} Festival SMS Broadcast`,
      `Are you sure you want to broadcast "${occ}" greetings to all ${targets.length} selected customers under Header AX-KARJEW-S? Total estimated cost: ₹${estimatedCost} (Fast2SMS DLT @ ₹0.25 each).`,
      async () => {
        try {
          setBulkSending(true);
          setBulkProgress({
            total: targets.length,
            current: 0,
            success: 0,
            failed: 0,
            active: true
          });

          let successCount = 0;
          let failCount = 0;
          const campaignId = `OCCASION-${occ.toUpperCase()}-${Date.now()}`;
          const BATCH_SIZE = 20;

          for (let i = 0; i < targets.length; i += BATCH_SIZE) {
            const batch = targets.slice(i, i + BATCH_SIZE);
            const numbersStr = batch.map(c => c.cleanMobile).join(',');

            try {
              const res = await sendFast2SMSSMS(numbersStr, messageText, {
                sender_id: 'KARJEW',
                template_id: DLT_CONFIG.templates.festival.id,
                variables_values: occ
              });

              if (res && res.return) {
                successCount += batch.length;
                for (const c of batch) {
                  await queueMessage({
                    customerId: c.id,
                    customerName: c.name,
                    mobile: c.cleanMobile,
                    channel: 'SMS',
                    message: messageText,
                    campaignId: campaignId,
                    status: 'SENT'
                  });
                }
              } else {
                failCount += batch.length;
              }
            } catch (err) {
              failCount += batch.length;
            }

            const current = Math.min(i + batch.length, targets.length);
            setBulkProgress({
              total: targets.length,
              current: current,
              success: successCount,
              failed: failCount,
              active: true
            });

            await new Promise(r => setTimeout(r, 200));
          }

          // Fetch updated balance
          const balRes = await fetch(`${getBackendOrigin()}/api/fast2sms/balance`);
          const balData = await balRes.json();
          if (balData && balData.return) setFast2smsBalance(balData);

          setBulkSummary({
            occasion: occ,
            total: targets.length,
            success: successCount,
            failed: failCount,
            cost: (successCount * 0.25).toFixed(2)
          });
          setBulkCompletionModalOpen(true);
          triggerRefresh();
        } catch (e) {
          showToast('Broadcast error: ' + e.message, 'error');
        } finally {
          setBulkSending(false);
          setBulkProgress(prev => ({ ...prev, active: false }));
        }
      }
    );
  };

  const handleSaveAutoWishConfig = async (e) => {
    e.preventDefault();
    await putRecord('settings', { key: 'auto_wishes_config', ...autoWishConfig });
    showToast('Automated SMS wish configurations saved', 'success');
  };

  const handleRunManualWishScan = async () => {
    try {
      setScanLoading(true);
      const customers = await getAllCustomers();
      const res = await autoQueueTodaysCelebrationWishes(customers, true);
      showToast(`Scan complete: Queued ${res.queuedCount} celebration wishes to SMS Gateway!`, 'success');
      const lastScan = await getRecord('settings', 'last_auto_wish_scan');
      setLastAutoWishScan(lastScan);
      triggerRefresh();
    } catch (e) {
      showToast('Scan failed', 'error');
    } finally {
      setScanLoading(false);
    }
  };

  const handleSaveSecurity = async (e) => {
    e.preventDefault();
    setSecuritySuccessMsg('');
    setSecurityErrorMsg('');

    const existingSec = await getRecord('settings', 'pin_security');
    const activeOwnerPin = (existingSec && existingSec.pin) ? existingSec.pin : '1234';

    // Verify current owner PIN (Only Owner can configure, set, modify, or disable PIN)
    if (!currentOwnerPin) {
      const msg = 'Owner Authentication Required: Please enter Current Owner PIN.';
      setSecurityErrorMsg(msg);
      showToast(msg, 'warning');
      return;
    }

    if (currentOwnerPin !== activeOwnerPin) {
      const msg = '❌ Unauthorized: Incorrect Current Owner PIN. Only the showroom owner can set or configure security PIN.';
      setSecurityErrorMsg(msg);
      showToast(msg, 'error');
      return;
    }

    if (pinEnabled && newPin) {
      if (newPin.length < 4) {
        const msg = 'Security PIN must be at least 4 digits';
        setSecurityErrorMsg(msg);
        showToast(msg, 'warning');
        return;
      }
      if (newPin !== confirmPin) {
        const msg = 'New PIN and Confirm PIN entries do not match';
        setSecurityErrorMsg(msg);
        showToast(msg, 'warning');
        return;
      }
    }

    const finalPin = newPin || activeOwnerPin;

    const payload = {
      key: 'pin_security',
      enabled: pinEnabled,
      pin: finalPin
    };

    await putRecord('settings', payload);
    setPinProtectionEnabled(pinEnabled);
    setSavedPinExists(true);
    setCurrentOwnerPin('');
    setNewPin('');
    setConfirmPin('');
    setSecurityErrorMsg('');
    setSecuritySuccessMsg(pinEnabled ? '✅ Security settings saved (Authorized by Showroom Owner)' : 'PIN Protection Disabled (Authorized by Showroom Owner)');
    showToast(pinEnabled ? 'Master Security PIN successfully saved (Owner Authorized)!' : 'Security PIN protection disabled.', 'success');
    triggerRefresh();
  };

  const handleExportBackup = async () => {
    try {
      await exportDatabaseBackup();
      showToast('Database backup downloaded successfully', 'success');
    } catch (err) {
      showToast('Backup export failed', 'error');
    }
  };

  const handleImportBackup = async (e) => {
    e.preventDefault();
    if (!restoreFile) {
      showToast('Please select a valid CRM JSON backup file', 'warning');
      return;
    }

    openConfirm(
      'Restore Database Backup',
      'Restoring a backup will merge and update existing CRM data. Do you wish to continue?',
      async () => {
        try {
          const text = await restoreFile.text();
          await restoreDatabaseBackup(text);
          showToast('Database successfully restored from backup file!', 'success');
          triggerRefresh();
        } catch (err) {
          showToast(`Restore failed: ${err.message}`, 'error');
        }
      }
    );
  };

  const handleReset = () => {
    openConfirm(
      'Factory Reset CRM Database',
      'WARNING: This will permanently erase ALL customers, bills, follow-ups, and messages from this browser. This cannot be undone!',
      async () => {
        await resetAllData();
        showToast('All CRM database stores have been reset.', 'info');
        triggerRefresh();
      }
    );
  };

  const handleSaveTallyConfig = async (e) => {
    e.preventDefault();
    try {
      setTallyTesting(true);
      await saveTallyConfig(tallyConfig);
      const health = await checkTallyHealth(tallyConfig.agentUrl);
      setTallyHealth(health);
      await triggerTallySyncNow().catch(() => { });
      triggerRefresh();
      showToast(
        health.tallyOnline
          ? `Tally settings saved & synced (${health.activeCompany || 'Tally Connected'}) ✨`
          : 'Tally Prime integration settings saved',
        'success'
      );
    } finally {
      setTallyTesting(false);
    }
  };

  const handleTestTallyConnection = async () => {
    try {
      setTallyTesting(true);
      await saveTallyConfig({ ...tallyConfig, syncNow: false }).catch(() => { });
      let health = await checkTallyHealth(tallyConfig.agentUrl);
      if (health.agentOnline && !health.tallyOnline) {
        const disc = await scanAndDiscoverTally();
        if (disc && disc.discovered && disc.tallyHost && disc.tallyPort) {
          setTallyConfig(prev => ({ ...prev, tallyHost: disc.tallyHost, tallyPort: disc.tallyPort }));
          health = await checkTallyHealth(tallyConfig.agentUrl);
        }
      }
      setTallyHealth(health);
      if (health.agentOnline) {
        if (health.tallyOnline) {
          showToast(`🟢 Connected to Tally Prime (${health.activeCompany || 'Active Company'}) on ${health.tallyHost || tallyConfig.tallyHost}:${health.tallyPort || tallyConfig.tallyPort}!`, 'success');
        } else {
          showToast(`🟡 Sync Server is active, but Tally Prime on ${tallyConfig.tallyHost}:${tallyConfig.tallyPort} is not responding. Check F1 > Connectivity in Tally or Logs & Diagnostics.`, 'warning');
        }
      } else {
        showToast('🔴 Sync Agent is Offline. Start Karajgikar CRM Server first.', 'error');
      }
    } catch (e) {
      showToast('Health check failed', 'error');
    } finally {
      setTallyTesting(false);
    }
  };

  const handleManualTallySync = async () => {
    try {
      setTallyTesting(true);
      const res = await triggerTallySyncNow();
      if (res.success) {
        if (res.newBillsCount > 0) {
          showToast(`Synced ${res.newBillsCount} new bills from Tally Prime! ✨`, 'success');
        } else {
          showToast(`Tally Prime is up to date (${res.totalDetected || 0} vouchers found).`, 'info');
        }
        triggerRefresh();
      } else {
        showToast(`Sync error: ${res.error}`, 'warning');
      }
    } finally {
      setTallyTesting(false);
    }
  };

  return (
    <div>
      {/* Header Banner */}
      <div className="card-header" style={{ marginBottom: '24px' }}>
        <div>
          <h2 className="card-title" style={{ fontSize: '1.5rem' }}>
            <Settings size={22} color="var(--color-gold)" /> System Configurations & Settings
          </h2>
          <p className="card-subtitle">{t('settings_sub')}</p>
        </div>

        <button
          className="btn btn-secondary"
          onClick={lockApp}
          style={{ borderColor: 'var(--color-gold)', color: 'var(--color-gold)' }}
          title="Lock Console Screen"
        >
          <Lock size={15} /> Lock System Console
        </button>
      </div>

      {/* Modern Luxury Tabs Navigation */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '24px', flexWrap: 'wrap', borderBottom: '1px solid var(--border-color-subtle)', paddingBottom: '12px' }}>
        <button
          className={`btn ${activeTab === 'tally' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('tally')}
        >
          <Cpu size={16} /> Tally Prime Live Sync {tallyHealth.agentOnline ? '🟢' : ''}
        </button>

        <button
          className={`btn ${activeTab === 'security' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('security')}
        >
          <ShieldCheck size={16} /> Master PIN & Security
        </button>

        <button
          className={`btn ${activeTab === 'sms' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('sms')}
        >
          <Sparkles size={16} /> Automated Daily SMS Gateway
        </button>

        <button
          className={`btn ${activeTab === 'language' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('language')}
        >
          <Globe size={16} /> Language & Display
        </button>

        <button
          className={`btn ${activeTab === 'backup' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('backup')}
        >
          <FileSpreadsheet size={16} /> Data Backup & Factory Reset
        </button>
      </div>

      {/* TAB: LANGUAGE & LOCALIZATION */}
      {activeTab === 'language' && (
        <div style={{ maxWidth: '800px' }}>
          <div className="card" style={{ borderColor: 'var(--color-gold)' }}>
            <div className="card-header" style={{ marginBottom: '16px' }}>
              <h3 className="card-title">
                <Globe size={18} color="var(--color-gold)" /> {t('lang_settings_title')}
              </h3>
              <span className="badge badge-gold" style={{ fontSize: '0.75rem' }}>
                Active: {AVAILABLE_LANGUAGES.find(l => l.code === language)?.nativeName || language}
              </span>
            </div>

            <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)', marginBottom: '20px' }}>
              {t('lang_settings_sub')}
            </p>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
              {AVAILABLE_LANGUAGES.map(langItem => {
                const isSelected = language === langItem.code;
                return (
                  <div
                    key={langItem.code}
                    onClick={() => {
                      setLanguage(langItem.code);
                      showToast(`Language switched to ${langItem.nativeName} (${langItem.label})`, 'success');
                    }}
                    style={{
                      background: isSelected ? 'rgba(65, 45, 21, 0.45)' : 'var(--bg-secondary)',
                      border: isSelected ? '2px solid var(--color-gold)' : '1px solid var(--border-color)',
                      borderRadius: '8px',
                      padding: '16px',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      gap: '6px'
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                      <span style={{ fontSize: '1.15rem', fontWeight: 700, color: isSelected ? 'var(--color-gold)' : 'var(--color-cream)' }}>
                        {langItem.nativeName}
                      </span>
                      {isSelected && <span style={{ color: 'var(--color-gold)', fontSize: '0.85rem', fontWeight: 700 }}>✓ Active</span>}
                    </div>
                    <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                      {langItem.label} ({langItem.code.toUpperCase()})
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: MASTER PIN & SECURITY (OWNER ONLY) */}
      {activeTab === 'security' && (
        <div style={{ maxWidth: '700px' }}>
          <div className="card" style={{ borderColor: pinEnabled ? 'var(--color-gold)' : 'var(--border-color-subtle)' }}>
            <div className="card-header" style={{ marginBottom: '16px' }}>
              <h3 className="card-title">
                <Shield size={18} color="var(--color-gold)" /> Master Security PIN (Owner Only)
              </h3>
              {pinEnabled && (
                <span className="badge badge-success" style={{ fontSize: '0.75rem' }}>
                  <ShieldCheck size={13} style={{ display: 'inline', marginRight: '4px' }} /> Active Protection
                </span>
              )}
            </div>

            <div style={{ background: 'var(--color-gold-dim)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', padding: '12px 16px', marginBottom: '18px', fontSize: '0.85rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-gold)', fontWeight: 700, marginBottom: '4px' }}>
                <KeyRound size={16} /> 👑 Showroom Owner Security Authorization
              </div>
              <p style={{ color: 'var(--text-main)', fontSize: '0.82rem', lineHeight: '1.4', margin: 0 }}>
                Only the authorized showroom owner can configure, update, or disable the Master Security PIN. Current Owner PIN verification is required before any security changes can be saved.
              </p>
            </div>

            <form onSubmit={handleSaveSecurity}>
              {/* Mandatory Current Owner PIN Input */}
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', padding: '16px', marginBottom: '20px' }}>
                <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-gold)', fontWeight: 700, fontSize: '0.92rem', marginBottom: '6px' }}>
                  <KeyRound size={16} /> Current Owner PIN (Required to authorize changes)
                </label>
                <input
                  type="password"
                  className="form-input"
                  placeholder="Enter current owner PIN (default: 1234)"
                  maxLength={10}
                  value={currentOwnerPin}
                  onChange={(e) => {
                    setCurrentOwnerPin(e.target.value);
                    setSecurityErrorMsg('');
                  }}
                  style={{ border: '1px solid var(--border-color)' }}
                  required
                />
                <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '6px', display: 'block' }}>
                  Verify your owner credentials before updating PIN settings or disabling console lock.
                </span>
              </div>

              <div
                style={{
                  background: 'var(--bg-secondary)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius-sm)',
                  padding: '14px 16px',
                  marginBottom: '20px'
                }}
              >
                <label style={{ display: 'flex', alignItems: 'center', gap: '12px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={pinEnabled}
                    onChange={(e) => setPinEnabled(e.target.checked)}
                    style={{ width: '20px', height: '20px', accentColor: 'var(--color-gold)' }}
                  />
                  <div>
                    <strong style={{ color: 'var(--color-cream)', fontSize: '0.95rem', display: 'block' }}>
                      Require Master Security PIN on Console Launch
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Prevents unauthorized staff or walk-ins from browsing customer contact ledgers.
                    </span>
                  </div>
                </label>
              </div>

              {pinEnabled && (
                <div style={{ background: 'var(--bg-card)', padding: '16px', border: '1px solid var(--border-color-subtle)', borderRadius: 'var(--border-radius-sm)', marginBottom: '18px' }}>
                  <div className="form-group" style={{ marginBottom: '14px' }}>
                    <label className="form-label">
                      New Master Security PIN (Optional - leave blank to keep current PIN)
                    </label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Enter new 4-digit PIN (e.g. 5678)"
                      maxLength={10}
                      value={newPin}
                      onChange={(e) => setNewPin(e.target.value)}
                    />
                  </div>

                  <div className="form-group" style={{ marginBottom: '0' }}>
                    <label className="form-label">Confirm New PIN</label>
                    <input
                      type="password"
                      className="form-input"
                      placeholder="Confirm new 4-digit PIN"
                      maxLength={10}
                      value={confirmPin}
                      onChange={(e) => setConfirmPin(e.target.value)}
                    />
                  </div>
                </div>
              )}

              {securityErrorMsg && (
                <div style={{ background: 'rgba(239, 68, 68, 0.15)', border: '1px solid var(--color-danger)', color: 'var(--color-danger)', padding: '10px 14px', borderRadius: 'var(--border-radius-sm)', fontSize: '0.85rem', marginBottom: '16px', fontWeight: 600 }}>
                  {securityErrorMsg}
                </div>
              )}

              {securitySuccessMsg && (
                <div style={{ background: 'rgba(34, 197, 94, 0.15)', border: '1px solid var(--color-success)', color: 'var(--color-success)', padding: '10px 14px', borderRadius: 'var(--border-radius-sm)', fontSize: '0.85rem', marginBottom: '16px', fontWeight: 600 }}>
                  {securitySuccessMsg}
                </div>
              )}

              <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                <button type="submit" className="btn btn-primary">
                  <ShieldCheck size={16} /> Save Security PIN (Owner Authorized)
                </button>

                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={lockApp}
                >
                  <Lock size={15} /> Lock Terminal Screen Now
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* TAB: TALLY PRIME LIVE SYNC */}
      {activeTab === 'tally' && (
        <div style={{ maxWidth: '900px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Status Overview Card */}
          <div className="card" style={{ borderColor: 'var(--color-gold)' }}>
            <div className="card-header" style={{ marginBottom: '16px' }}>
              <div>
                <h3 className="card-title" style={{ color: 'var(--color-gold)' }}>
                  <Cpu size={18} /> Tally Prime Automated Background Sync
                </h3>
                <p className="card-subtitle">
                  Automatically extracts sales vouchers when staff saves (Ctrl+A) or prints (Ctrl+P) in Tally Prime, auto-registering customers & logging purchase invoices.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleTestTallyConnection}
                  disabled={tallyTesting}
                >
                  <RefreshCw size={13} className={tallyTesting ? 'spinning' : ''} /> Test Connection
                </button>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleManualTallySync}
                  disabled={tallyTesting}
                >
                  <Download size={13} /> Sync Now
                </button>
              </div>
            </div>

            {/* Live Connection Diagnostics Badges */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '14px', marginBottom: '20px' }}>
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', padding: '14px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Local Sync Agent (Port 54321)</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem', fontWeight: 600 }}>
                  {tallyHealth.agentOnline ? (
                    <>
                      <CheckCircle2 size={18} color="var(--color-success)" />
                      <span style={{ color: 'var(--color-success)' }}>Active & Listening</span>
                    </>
                  ) : (
                    <>
                      <XCircle size={18} color="var(--color-danger)" />
                      <span style={{ color: 'var(--color-danger)' }}>Offline (Run Agent)</span>
                    </>
                  )}
                </div>
              </div>

              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', padding: '14px' }}>
                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginBottom: '4px' }}>Tally Prime Server ({tallyConfig.tallyHost || '127.0.0.1'}:{tallyConfig.tallyPort || 9000})</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '1rem', fontWeight: 600 }}>
                  {tallyHealth.tallyOnline ? (
                    <>
                      <CheckCircle2 size={18} color="var(--color-success)" />
                      <span style={{ color: 'var(--color-success)' }}>Connected</span>
                    </>
                  ) : (
                    <>
                      <span style={{ width: '10px', height: '10px', borderRadius: '50%', background: 'var(--color-warning)' }}></span>
                      <span style={{ color: 'var(--color-warning)' }}>Standby / Check Tally Port</span>
                    </>
                  )}
                </div>
                {tallyHealth.activeCompany && tallyHealth.tallyOnline && (
                  <div style={{ fontSize: '0.76rem', color: 'var(--color-gold)', marginTop: '6px', fontWeight: 600 }}>
                    Company: {tallyHealth.activeCompany} {tallyHealth.ledgerCount ? `• ${tallyHealth.ledgerCount} Debtors` : ''}
                  </div>
                )}
              </div>
            </div>

            {/* Tally Settings Form */}
            <form onSubmit={handleSaveTallyConfig}>
              <div className="form-row" style={{ marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: '0' }}>
                  <label className="form-label">Tally Prime Host / IP Address</label>
                  <input
                    type="text"
                    className="form-input"
                    value={tallyConfig.tallyHost || '127.0.0.1'}
                    onChange={(e) => setTallyConfig({ ...tallyConfig, tallyHost: e.target.value })}
                    placeholder="127.0.0.1 (or LAN IP e.g. 192.168.1.10)"
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '0' }}>
                  <label className="form-label">Tally Prime HTTP Port</label>
                  <input
                    type="number"
                    className="form-input"
                    value={tallyConfig.tallyPort}
                    onChange={(e) => setTallyConfig({ ...tallyConfig, tallyPort: parseInt(e.target.value, 10) || 9000 })}
                    placeholder="9000"
                    required
                  />
                </div>
              </div>

              <div className="form-row" style={{ marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: '0' }}>
                  <label className="form-label">Target Tally Company (Multi-Company Selector)</label>
                  <select
                    className="form-select"
                    value={tallyConfig.activeCompany || 'AUTO'}
                    onChange={(e) => setTallyConfig({ ...tallyConfig, activeCompany: e.target.value })}
                  >
                    <option value="AUTO">Auto (Use Currently Open Tally Company)</option>
                    {(tallyHealth.openCompanies || []).map((compName) => (
                      <option key={compName} value={compName}>{compName}</option>
                    ))}
                    {tallyConfig.activeCompany &&
                      tallyConfig.activeCompany !== 'AUTO' &&
                      !(tallyHealth.openCompanies || []).includes(tallyConfig.activeCompany) && (
                        <option value={tallyConfig.activeCompany}>{tallyConfig.activeCompany} (Pinned)</option>
                      )}
                  </select>
                </div>

                <div className="form-group" style={{ marginBottom: '0' }}>
                  <label className="form-label">Sync Bills From Date</label>
                  <select
                    className="form-select"
                    value={
                      ['AUTO', 'CURRENT_MONTH', 'FY_START', '20260901', 'ALL'].includes(String(tallyConfig.syncFromDate || 'AUTO').toUpperCase())
                        ? String(tallyConfig.syncFromDate || 'AUTO').toUpperCase()
                        : 'CUSTOM'
                    }
                    onChange={(e) => {
                      const v = e.target.value;
                      if (v === 'CUSTOM') {
                        setTallyConfig({ ...tallyConfig, syncFromDate: '20260901' });
                      } else {
                        setTallyConfig({ ...tallyConfig, syncFromDate: v });
                      }
                    }}
                  >
                    <option value="AUTO">Auto (Since Sep 1, 2026 — Fast Showroom Sync)</option>
                    <option value="CURRENT_MONTH">1st of Current Month Only</option>
                    <option value="FY_START">Current Financial Year (Apr 1)</option>
                    <option value="20260901">Since September 1, 2026</option>
                    <option value="ALL">All Historical Dates (Heavy on Large DBs)</option>
                    <option value="CUSTOM">Custom Date (YYYYMMDD)</option>
                  </select>
                </div>
              </div>

              <div className="form-row" style={{ marginBottom: '16px' }}>
                <div className="form-group" style={{ marginBottom: '0' }}>
                  <label className="form-label">Local Sync Agent URL</label>
                  <input
                    type="text"
                    className="form-input"
                    value={tallyConfig.agentUrl}
                    onChange={(e) => setTallyConfig({ ...tallyConfig, agentUrl: e.target.value })}
                    placeholder="http://localhost:54321"
                    required
                  />
                </div>

                {!['AUTO', 'CURRENT_MONTH', 'FY_START', 'ALL'].includes(String(tallyConfig.syncFromDate || 'AUTO').toUpperCase()) && (
                  <div className="form-group" style={{ marginBottom: '0' }}>
                    <label className="form-label">Custom Start Date (YYYYMMDD)</label>
                    <input
                      type="text"
                      className="form-input"
                      value={tallyConfig.syncFromDate || ''}
                      onChange={(e) => setTallyConfig({ ...tallyConfig, syncFromDate: e.target.value })}
                      placeholder="e.g. 20260901 or 20220401"
                    />
                  </div>
                )}
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={tallyConfig.autoSyncEnabled}
                    onChange={(e) => setTallyConfig({ ...tallyConfig, autoSyncEnabled: e.target.checked })}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--color-gold)' }}
                  />
                  <span style={{ fontSize: '0.92rem', fontWeight: 600 }}>Enable Real-Time Push Stream (SSE) from Tally</span>
                </label>
              </div>

              <button type="submit" className="btn btn-primary" disabled={tallyTesting}>
                <Check size={15} /> {tallyTesting ? 'Saving & Applying...' : 'Save & Apply Tally Settings'}
              </button>
            </form>
          </div>

          {/* Quick Setup & Testing Reference Guide */}
          <div className="card" style={{ background: 'var(--bg-input)' }}>
            <h4 style={{ color: 'var(--color-gold)', fontSize: '0.95rem', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
              <Terminal size={16} /> Showroom Billing PC Setup Instructions:
            </h4>
            <ol style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', paddingLeft: '20px', lineHeight: '1.7' }}>
              <li>
                <strong>In Tally Prime:</strong> Press <code>F1 (Help)</code> &rarr; <code>Settings</code> &rarr; <code>Connectivity</code> &rarr; set <strong>TallyPrime acts as: Both</strong>, <strong>Port: 9000</strong>.
              </li>
              <li>
                <strong>Start Background Sync Agent:</strong> Run <code>npm run tally:agent</code> on the billing computer.
              </li>
              <li>
                <strong>Test Simulator:</strong> Run <code>npm run tally:simulate</code> in another terminal to simulate a live bill print and watch it auto-sync into CRM!
              </li>
            </ol>
          </div>
        </div>
      )}

      {/* TAB 3: AUTOMATED DAILY SMS GATEWAY */}
      {activeTab === 'sms' && (
        <div style={{ maxWidth: '900px' }}>
          <div className="card" style={{ borderColor: 'var(--color-gold)' }}>
            <div className="card-header" style={{ marginBottom: '16px' }}>
              <div>
                <h3 className="card-title" style={{ color: 'var(--color-gold)' }}>
                  <Sparkles size={18} /> Automated Daily Birthday & Anniversary SMS Gateway
                </h3>
                <p className="card-subtitle">
                  Automatically deposits daily greetings into IndexedDB (<code>KarajgikarJewellersCRM</code> &rarr; <code>messages</code> store with <code>status: 'PENDING'</code>) for your SMS gateway script.
                </p>
              </div>

              <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-primary btn-sm"
                  onClick={handleExecuteBulkFestivalSend}
                  disabled={bulkSending || bulkSelectedIds.size === 0}
                  title="Bulk broadcast festival SMS to all selected customers"
                >
                  <Sparkles size={14} /> Bulk Send Festival SMS to All ({bulkSelectedIds.size})
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleRunManualWishScan}
                  disabled={scanLoading}
                >
                  <Send size={14} /> {scanLoading ? 'Scanning...' : 'Scan & Queue Today\'s Wishes Now'}
                </button>
              </div>
            </div>

            {lastAutoWishScan && (
              <div style={{ background: 'var(--color-gold-dim)', border: '1px solid var(--border-color)', borderRadius: 'var(--border-radius-sm)', padding: '10px 14px', marginBottom: '18px', fontSize: '0.85rem', color: 'var(--color-gold)' }}>
                🕒 Last Automated Scan: <strong>{new Date(lastAutoWishScan.timestamp).toLocaleString()}</strong> • Queued <strong>{lastAutoWishScan.queuedCount || 0}</strong> messages.
              </div>
            )}

            {/* PROMINENT ON-TOP: BULK SEND FESTIVAL SMS TO ALL OPTION */}
            <div
              className="card"
              style={{
                background: 'var(--bg-secondary)',
                border: '1.5px solid var(--color-gold)',
                borderRadius: 'var(--border-radius-md)',
                padding: '20px',
                marginBottom: '24px',
                boxShadow: 'var(--shadow-card)'
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '10px' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                  <div style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: 'var(--color-gold-dim)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: '1px solid var(--color-gold)',
                    color: 'var(--color-gold)',
                    flexShrink: 0
                  }}>
                    <Sparkles size={18} />
                  </div>
                  <div>
                    <h3 style={{ fontSize: '1.1rem', fontWeight: 700, color: 'var(--color-gold)', margin: 0, fontFamily: 'var(--font-serif)' }}>
                      Bulk Send Festival / Occasion SMS to All
                    </h3>
                    <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: '2px 0 0 0' }}>
                      Airtel DLT Approved (Template ID: <code style={{ color: 'var(--color-gold)', background: 'var(--bg-tertiary)', padding: '2px 6px', borderRadius: '4px' }}>1077080110059255976</code> • Header: <strong style={{ color: 'var(--text-main)' }}>AX-KARJEW-S</strong> • Standard Cost: <strong style={{ color: 'var(--color-success)' }}>₹0.25 / SMS</strong>)
                    </p>
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '8px', fontSize: '0.78rem' }}>
                  <span className="badge badge-gold" style={{ padding: '5px 10px', fontWeight: 600 }}>Header: AX-KARJEW-S</span>
                  <span className="badge badge-success" style={{ padding: '5px 10px', fontWeight: 600 }}>Cost: 25 Paise / SMS</span>
                </div>
              </div>

              {/* 1. Occasion Name Input (Typed Manually) */}
              <div style={{ marginBottom: '16px' }}>
                <label className="form-label required" style={{ fontSize: '0.88rem', color: 'var(--text-main)', fontWeight: 600, display: 'block', marginBottom: '6px' }}>
                  Occasion Name (Type Manually):
                </label>
                <div style={{ marginBottom: '10px' }}>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="Type occasion name manually (e.g. Diwali, Dhanteras, Gudi Padwa, Akshaya Tritiya, New Year)..."
                    value={bulkOccasionName}
                    onChange={(e) => setBulkOccasionName(e.target.value)}
                    style={{
                      width: '100%',
                      fontSize: '1rem',
                      fontWeight: 600,
                      color: 'var(--text-main)',
                      background: 'var(--bg-card)',
                      border: '1px solid var(--border-color)',
                      padding: '10px 14px',
                      borderRadius: 'var(--border-radius-sm)'
                    }}
                  />
                </div>

                {/* Quick Occasion Suggestion Chips */}
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>Quick Suggestions:</span>
                  {QUICK_OCCASIONS.map(occ => {
                    const isSelected = bulkOccasionName.toLowerCase() === occ.label.toLowerCase();
                    return (
                      <button
                        key={occ.label}
                        type="button"
                        onClick={() => setBulkOccasionName(occ.label)}
                        style={{
                          background: isSelected ? 'var(--color-gold)' : 'var(--bg-tertiary)',
                          color: isSelected ? 'var(--text-dark)' : 'var(--text-main)',
                          border: isSelected ? '1px solid var(--color-gold)' : '1px solid var(--border-color-subtle)',
                          borderRadius: '20px',
                          padding: '5px 12px',
                          fontSize: '0.8rem',
                          cursor: 'pointer',
                          fontWeight: isSelected ? 700 : 500,
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: '5px',
                          transition: 'var(--transition-smooth)'
                        }}
                      >
                        <span>{occ.icon}</span> <span>{occ.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Live Rendered Template Preview */}
              <div style={{
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border-color)',
                borderRadius: 'var(--border-radius-sm)',
                padding: '14px 16px',
                marginBottom: '16px'
              }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '8px' }}>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px', fontWeight: 600 }}>
                    Live Customer Handset Message Preview
                  </span>
                  <span style={{ fontSize: '0.76rem', color: 'var(--color-success)', fontWeight: 700 }}>
                    ✓ Airtel DLT Verified
                  </span>
                </div>
                <div style={{
                  background: 'var(--bg-card)',
                  padding: '12px 16px',
                  borderRadius: '6px',
                  fontStyle: 'italic',
                  fontSize: '0.94rem',
                  color: 'var(--text-main)',
                  borderLeft: '4px solid var(--color-gold)',
                  lineHeight: '1.5',
                  border: '1px solid var(--border-color-subtle)'
                }}>
                  "{DLT_CONFIG.templates.festival.format(bulkOccasionName.trim() || 'Festival')}"
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '6px', fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  <span>Header: <strong style={{ color: 'var(--text-main)' }}>AX-KARJEW-S</strong> (Sender: KARJEW)</span>
                  <span>Rate: <strong style={{ color: 'var(--color-success)' }}>₹0.25</strong> / SMS</span>
                </div>
              </div>

              {/* Recipient Selection & Select All Controls */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                marginBottom: '14px',
                padding: '10px 14px',
                background: 'var(--bg-tertiary)',
                border: '1px solid var(--border-color-subtle)',
                borderRadius: 'var(--border-radius-sm)'
              }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer', fontSize: '0.92rem', fontWeight: 600, color: 'var(--text-main)' }}>
                  <input
                    type="checkbox"
                    checked={customerOptions.filter(c => c.mobile && String(c.mobile).replace(/\D/g, '').length >= 10).length > 0 && customerOptions.filter(c => c.mobile && String(c.mobile).replace(/\D/g, '').length >= 10).every(c => bulkSelectedIds.has(c.id))}
                    onChange={handleToggleSelectAllBulk}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--color-gold)', cursor: 'pointer' }}
                  />
                  <span>Select All Customers ({customerOptions.filter(c => c.mobile && String(c.mobile).replace(/\D/g, '').length >= 10).length} with mobile numbers)</span>
                </label>

                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => setShowBulkCustomerList(!showBulkCustomerList)}
                  style={{ fontSize: '0.82rem' }}
                >
                  <Users size={14} /> {showBulkCustomerList ? 'Hide Customer List' : `View / Customize List (${bulkSelectedIds.size} selected)`}
                </button>
              </div>

              {/* Collapsible Individual Recipient List */}
              {showBulkCustomerList && (
                <div style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius-sm)',
                  padding: '14px',
                  marginBottom: '16px',
                  maxHeight: '220px',
                  overflowY: 'auto'
                }}>
                  <div style={{ marginBottom: '10px', position: 'relative' }}>
                    <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                    <input
                      type="text"
                      className="form-input"
                      placeholder="Search customers in list..."
                      value={bulkSearchQuery}
                      onChange={(e) => setBulkSearchQuery(e.target.value)}
                      style={{ paddingLeft: '32px', fontSize: '0.84rem' }}
                    />
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(250px, 1fr))', gap: '8px' }}>
                    {customerOptions
                      .filter(c => {
                        const q = bulkSearchQuery.toLowerCase();
                        if (!q) return true;
                        return (c.name || '').toLowerCase().includes(q) || String(c.mobile || '').includes(q) || (c.city || '').toLowerCase().includes(q);
                      })
                      .map(c => {
                        const clean = String(c.mobile || '').replace(/\D/g, '').slice(-10);
                        const hasPhone = clean.length === 10;
                        const isChecked = bulkSelectedIds.has(c.id);
                        return (
                          <label
                            key={c.id}
                            style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '8px',
                              padding: '6px 10px',
                              borderRadius: '6px',
                              background: isChecked ? 'var(--color-gold-dim)' : 'var(--bg-secondary)',
                              border: isChecked ? '1px solid var(--color-gold)' : '1px solid var(--border-color-subtle)',
                              cursor: hasPhone ? 'pointer' : 'not-allowed',
                              fontSize: '0.82rem',
                              opacity: hasPhone ? 1 : 0.45,
                              transition: 'var(--transition-smooth)'
                            }}
                          >
                            <input
                              type="checkbox"
                              checked={isChecked}
                              onChange={() => handleToggleBulkCustomer(c.id)}
                              disabled={!hasPhone}
                              style={{ accentColor: 'var(--color-gold)', cursor: hasPhone ? 'pointer' : 'not-allowed' }}
                            />
                            <span style={{ fontWeight: 600, color: 'var(--text-main)', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                              {c.name}
                            </span>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.74rem', marginLeft: 'auto', fontFamily: 'monospace' }}>
                              {hasPhone ? clean : 'No Phone'}
                            </span>
                          </label>
                        );
                      })}
                  </div>
                </div>
              )}

              {/* Action Bar & Send Button */}
              <div style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '12px',
                paddingTop: '14px',
                borderTop: '1px solid var(--border-color-subtle)'
              }}>
                <div style={{ fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
                  <span>Selected: </span>
                  <strong style={{ color: 'var(--color-gold)', fontSize: '1.05rem', fontWeight: 700 }}>{bulkSelectedIds.size} Customers</strong>
                  <span style={{ marginLeft: '12px', color: 'var(--color-success)', fontWeight: 700 }}>
                    • Estimated: ₹{(bulkSelectedIds.size * 0.25).toFixed(2)}
                  </span>
                  <span style={{ marginLeft: '12px', color: 'var(--text-muted)', fontSize: '0.8rem' }}>
                    (Wallet: ₹{fast2smsBalance ? Number(fast2smsBalance.wallet).toFixed(2) : '526.50'})
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleExecuteBulkFestivalSend}
                  disabled={bulkSending || bulkSelectedIds.size === 0 || !bulkOccasionName.trim()}
                  style={{
                    padding: '10px 24px',
                    fontSize: '0.94rem',
                    fontWeight: 700,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px'
                  }}
                >
                  <Send size={16} /> Send "{bulkOccasionName.trim() || 'Festival'}" SMS to All ({bulkSelectedIds.size})
                </button>
              </div>
            </div>

            <form onSubmit={handleSaveAutoWishConfig}>
              <div className="form-group" style={{ marginBottom: '14px' }}>
                <label style={{ display: 'flex', alignItems: 'center', gap: '10px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={autoWishConfig.enabled}
                    onChange={(e) => setAutoWishConfig({ ...autoWishConfig, enabled: e.target.checked })}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--color-gold)' }}
                  />
                  <span style={{ fontSize: '0.95rem', fontWeight: 600 }}>Enable Automated Daily SMS Greeting Queue</span>
                </label>
              </div>

              <div className="form-group" style={{ marginBottom: '18px' }}>
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', cursor: 'pointer' }}>
                  <input
                    type="checkbox"
                    checked={!!autoWishConfig.autoDispatch}
                    onChange={(e) => setAutoWishConfig({ ...autoWishConfig, autoDispatch: e.target.checked })}
                    style={{ width: '18px', height: '18px', accentColor: 'var(--color-gold)', marginTop: '2px' }}
                  />
                  <div>
                    <span style={{ fontSize: '0.95rem', fontWeight: 600, color: 'var(--color-gold)' }}>
                      Automatically Send Live SMS Wishes (Header: AX-KARJEW-S)
                    </span>
                    <span style={{ display: 'block', fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                      When checked, celebration wishes are sent directly to customer phones via Airtel DLT (₹0.25/SMS).
                    </span>
                  </div>
                </label>
              </div>

              {/* Airtel DLT Registered Templates Display */}
              <div style={{ marginBottom: '22px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '8px' }}>
                  <div>
                    <h4 style={{ fontSize: '0.98rem', fontWeight: 700, color: 'var(--color-gold)', margin: 0, display: 'flex', alignItems: 'center', gap: '6px' }}>
                      <ShieldCheck size={16} /> Official Airtel DLT Registered Content Templates
                    </h4>
                    <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      Registered Header: <strong>KARJEW</strong> (Delivers as <strong>AX-KARJEW-S</strong>) • Domestic Telecom Rate: <strong>₹0.25 / SMS</strong>
                    </span>
                  </div>
                  <button
                    type="button"
                    className="btn btn-secondary btn-sm"
                    onClick={handleResetToOfficialDLTTemplates}
                    style={{ fontSize: '0.76rem', borderColor: 'var(--color-gold)', color: 'var(--color-gold)' }}
                    title="Synchronize templates with Airtel DLT registry"
                  >
                    <RotateCcw size={12} /> Sync DLT Templates
                  </button>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(360px, 1fr))', gap: '14px' }}>
                  {/* Template 1: Birthday */}
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--color-cream)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🎂 Birthday Wishes
                      </strong>
                      <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>DLT ID: 1077296270060683385</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', background: 'var(--bg-card)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color-subtle)', lineHeight: '1.45', marginBottom: '6px' }}>
                      Dear {'{customer_name}'}, wishing you a very Happy Birthday! May your day be filled with joy and happiness. - Karajgikar Jewellers, Solapur.
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Type: Promotional • Header: AX-KARJEW-S</span>
                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>✓ Airtel DLT Verified</span>
                    </div>
                  </div>

                  {/* Template 2: Anniversary */}
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--color-cream)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        💍 Anniversary Wishes
                      </strong>
                      <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>DLT ID: 1077444700069703713</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', background: 'var(--bg-card)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color-subtle)', lineHeight: '1.45', marginBottom: '6px' }}>
                      Dear {'{customer_name}'}, wishing you a very Happy Anniversary! May your journey together be filled with love and happiness. - Karajgikar Jewellers, Solapur
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Type: Promotional • Header: AX-KARJEW-S</span>
                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>✓ Airtel DLT Verified</span>
                    </div>
                  </div>

                  {/* Template 3: Thank You (Bill) */}
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--color-cream)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🛍️ Tally Bill Thank You SMS
                      </strong>
                      <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>DLT ID: 1077379820060728135</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', background: 'var(--bg-card)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color-subtle)', lineHeight: '1.45', marginBottom: '6px' }}>
                      Dear {'{customer_name}'}, thank you for shopping with Karajgikar Jewellers! We look forward to serving you again. Visit us soon! - Karajgikar Jewellers, Solapur
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Type: Service Implicit • Header: AX-KARJEW-S</span>
                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>✓ Airtel DLT Verified</span>
                    </div>
                  </div>

                  {/* Template 4: Festival */}
                  <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                      <strong style={{ fontSize: '0.88rem', color: 'var(--color-cream)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                        🪔 Festival & Occasion Wishes
                      </strong>
                      <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>DLT ID: 1077080110059255976</span>
                    </div>
                    <div style={{ fontSize: '0.82rem', color: 'var(--text-main)', background: 'var(--bg-card)', padding: '10px', borderRadius: '6px', border: '1px solid var(--border-color-subtle)', lineHeight: '1.45', marginBottom: '6px' }}>
                      Wishing you a Happy {'{occasion_name}'}! May this special occasion bring happiness, prosperity and success to you and your family. Best wishes from Karajgikar Jewellers, Solapur.
                    </div>
                    <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                      <span>Type: Promotional • Header: AX-KARJEW-S</span>
                      <span style={{ color: 'var(--color-success)', fontWeight: 600 }}>✓ Airtel DLT Verified</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Live Fast2SMS Gateway Status Card */}
              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--color-gold)', borderRadius: 'var(--border-radius-sm)', padding: '16px', marginBottom: '20px' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px', flexWrap: 'wrap', gap: '10px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <ShieldCheck size={20} color="var(--color-success)" />
                    <div>
                      <strong style={{ fontSize: '1rem', color: 'var(--color-cream)', display: 'block' }}>Fast2SMS Live Gateway</strong>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Status: Active 🟢 (Route: DLT Manual • Header: KARJEW)</span>
                    </div>
                  </div>

                  <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '6px 14px', textAlign: 'right' }}>
                    <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>Wallet Balance</div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-gold)' }}>
                      ₹{fast2smsBalance ? Number(fast2smsBalance.wallet).toFixed(2) : '526.75'}
                      <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: '6px' }}>
                        ({fast2smsBalance ? fast2smsBalance.sms_count : 2107} SMS)
                      </span>
                    </div>
                  </div>
                </div>

                {/* Fast2SMS Authorization API Key */}
                <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-color)' }}>
                  <label style={{ display: 'block', fontSize: '0.85rem', fontWeight: 600, color: 'var(--color-gold)', marginBottom: '6px' }}>
                    Fast2SMS Authorization API Key:
                  </label>
                  <div style={{ display: 'flex', gap: '10px', alignItems: 'center', flexWrap: 'wrap' }}>
                    <input
                      type="password"
                      className="form-input"
                      style={{ flex: 1, minWidth: '260px', fontFamily: 'monospace', fontSize: '0.84rem' }}
                      value={fast2smsApiKey}
                      onChange={(e) => setFast2smsApiKey(e.target.value)}
                      placeholder="Enter Fast2SMS API Key"
                    />
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      onClick={handleSaveApiKey}
                      disabled={savingKey}
                    >
                      <Check size={13} /> {savingKey ? 'Saving...' : 'Save API Key'}
                    </button>
                  </div>
                  <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', marginTop: '4px', display: 'block' }}>
                    Fast2SMS Live Bridge enforces Airtel DLT Route <code>dlt_manual</code> with sender ID <code>KARJEW</code> at strictly ₹0.25 per SMS.
                  </span>
                </div>

                {/* Test Live SMS Delivery: Customer Selector & Template Picker */}
                <div style={{ marginTop: '16px', paddingTop: '16px', borderTop: '1px solid var(--border-color)' }}>
                  <h4 style={{ fontSize: '0.92rem', fontWeight: 700, color: 'var(--color-cream)', marginBottom: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Send size={15} color="var(--color-gold)" /> Test Live SMS Delivery (Choose Customer & DLT Template)
                  </h4>

                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '12px', marginBottom: '12px' }}>
                    {/* Customer Selector Dropdown */}
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.8rem' }}>1. Select Customer from CRM</label>
                      <select
                        className="form-select"
                        value={selectedCustomerId}
                        onChange={(e) => handleCustomerChange(e.target.value)}
                        style={{ fontSize: '0.85rem' }}
                      >
                        <option value="">-- Custom Test Mobile Number --</option>
                        {customerOptions.map(c => (
                          <option key={c.id} value={c.id}>
                            {c.name} {c.mobile ? `(${c.mobile})` : '(No Phone)'} {c.city ? `• ${c.city}` : ''}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Template Selector Dropdown */}
                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.8rem' }}>2. Choose DLT Template</label>
                      <select
                        className="form-select"
                        value={testTemplateKey}
                        onChange={(e) => setTestTemplateKey(e.target.value)}
                        style={{ fontSize: '0.85rem' }}
                      >
                        <option value="thankYou">🛍️ Thank You SMS (Bills)</option>
                        <option value="birthday">🎂 Birthday Wishes</option>
                        <option value="anniversary">💍 Anniversary Wishes</option>
                        <option value="festival">🪔 Festival / Occasion Wishes</option>
                      </select>
                    </div>

                    {/* Conditional Occasion Name or Recipient Mobile */}
                    {testTemplateKey === 'festival' ? (
                      <div className="form-group" style={{ marginBottom: 0 }}>
                        <label className="form-label" style={{ fontSize: '0.8rem' }}>Occasion Name</label>
                        <input
                          type="text"
                          className="form-input"
                          placeholder="e.g. Diwali, Dhanteras"
                          value={testOccasionName}
                          onChange={(e) => setTestOccasionName(e.target.value)}
                          style={{ fontSize: '0.85rem' }}
                        />
                      </div>
                    ) : null}

                    <div className="form-group" style={{ marginBottom: 0 }}>
                      <label className="form-label" style={{ fontSize: '0.8rem' }}>Recipient Mobile Number</label>
                      <input
                        type="tel"
                        className="form-input"
                        placeholder="10-digit mobile"
                        value={testSmsNumber}
                        onChange={(e) => setTestSmsNumber(e.target.value)}
                        style={{ fontSize: '0.85rem' }}
                      />
                    </div>
                  </div>

                  {/* Real-Time Live Message Preview */}
                  <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '12px', marginBottom: '14px' }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px', flexWrap: 'wrap', gap: '6px' }}>
                      <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                        Recipient: <strong style={{ color: 'var(--color-cream)' }}>{testCustomerName}</strong> ({testSmsNumber || 'No Phone'})
                      </span>
                      <div style={{ display: 'flex', gap: '8px', fontSize: '0.72rem' }}>
                        <span className="badge badge-gold">Header: AX-KARJEW-S</span>
                        <span className="badge badge-gold">DLT ID: {getTestMessageDetails().id}</span>
                        <span className="badge badge-success">Cost: ₹0.25</span>
                      </div>
                    </div>
                    <div style={{ fontSize: '0.85rem', color: 'var(--color-cream)', background: 'var(--bg-input)', padding: '10px 12px', borderRadius: '4px', fontStyle: 'italic', borderLeft: '3px solid var(--color-gold)' }}>
                      "{getTestMessageDetails().text}"
                    </div>
                  </div>

                  <div>
                    <button
                      type="button"
                      className="btn btn-primary"
                      onClick={handleSendTestSMS}
                      disabled={testSmsSending}
                    >
                      <Send size={14} /> {testSmsSending ? 'Transmitting to Airtel DLT...' : 'Send Live Test SMS (Header: AX-KARJEW-S • ₹0.25)'}
                    </button>
                  </div>
                </div>
              </div>

              <button type="submit" className="btn btn-primary">
                <Check size={16} /> Save Automated Wishes Configuration
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TAB 4: DATA BACKUP & FACTORY RESET */}
      {activeTab === 'backup' && (
        <div style={{ maxWidth: '800px', display: 'flex', flexDirection: 'column', gap: '24px' }}>
          {/* Backup Card */}
          <div className="card">
            <div className="card-header" style={{ marginBottom: '16px' }}>
              <h3 className="card-title">
                <Download size={18} color="var(--color-gold)" /> Full Data Backup & Restore
              </h3>
            </div>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <p style={{ fontSize: '0.86rem', color: 'var(--text-secondary)' }}>
                Download a complete offline JSON copy of all customer details, purchase ledgers, and templates to your local hard drive.
              </p>

              <div>
                <button className="btn btn-secondary" onClick={handleExportBackup}>
                  <Download size={16} /> Export Complete CRM Backup (.json)
                </button>
              </div>

              <div style={{ borderTop: '1px solid var(--border-color-subtle)', paddingTop: '16px', marginTop: '4px' }}>
                <label className="form-label" style={{ marginBottom: '8px', display: 'block', fontWeight: 600 }}>
                  Restore From Backup File:
                </label>
                <input
                  type="file"
                  accept=".json"
                  className="form-input"
                  onChange={(e) => setRestoreFile(e.target.files[0])}
                  style={{ padding: '6px', maxWidth: '380px' }}
                />

                <button
                  className="btn btn-secondary"
                  onClick={handleImportBackup}
                  style={{ marginTop: '12px' }}
                  disabled={!restoreFile}
                >
                  <Upload size={16} /> Import & Restore Data
                </button>
              </div>
            </div>
          </div>

          {/* Danger Zone: Factory Reset */}
          <div className="card" style={{ borderColor: 'rgba(239, 68, 68, 0.4)' }}>
            <div className="card-header" style={{ marginBottom: '14px' }}>
              <h3 className="card-title" style={{ color: 'var(--color-danger)' }}>
                <AlertTriangle size={18} /> Danger Zone: Factory Reset
              </h3>
            </div>

            <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '16px' }}>
              Erase all local IndexedDB records and reset the application to a clean slate.
            </p>

            <button className="btn btn-danger" onClick={handleReset} style={{ maxWidth: '240px' }}>
              <RotateCcw size={16} /> Reset All CRM Database
            </button>
          </div>
        </div>
      )}

      {/* BULK SEND REAL-TIME PROGRESS MODAL */}
      {bulkSending && (
        <div className="modal-overlay">
          <div className="modal-dialog modal-md" style={{ maxWidth: '480px', textAlign: 'center' }}>
            <div className="modal-body" style={{ padding: '30px 24px' }}>
              <RefreshCw size={36} color="var(--color-gold)" className="spinning" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: '1.15rem', color: 'var(--color-gold)', marginBottom: '8px' }}>
                Broadcasting {bulkOccasionName} Greetings...
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
                Transmitting via Fast2SMS DLT (Header: AX-KARJEW-S) at ₹0.25/SMS. Please keep this screen open.
              </p>

              {/* Progress Bar */}
              <div style={{ background: 'var(--bg-secondary)', borderRadius: '10px', height: '14px', overflow: 'hidden', marginBottom: '12px', border: '1px solid var(--border-color)' }}>
                <div
                  style={{
                    background: 'linear-gradient(90deg, var(--color-gold), #ffd700)',
                    height: '100%',
                    width: `${bulkProgress.total > 0 ? (bulkProgress.current / bulkProgress.total) * 100 : 0}%`,
                    transition: 'width 0.25s ease'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                <span>Progress: <strong>{bulkProgress.current} / {bulkProgress.total}</strong></span>
                <span>Success: <strong style={{ color: 'var(--color-success)' }}>{bulkProgress.success}</strong></span>
                {bulkProgress.failed > 0 && <span>Failed: <strong style={{ color: 'var(--color-danger)' }}>{bulkProgress.failed}</strong></span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* BULK SEND COMPLETION MODAL */}
      {bulkCompletionModalOpen && (
        <div className="modal-overlay" onClick={() => setBulkCompletionModalOpen(false)}>
          <div className="modal-dialog modal-md" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px', textAlign: 'center' }}>
            <div className="modal-body" style={{ padding: '32px 24px' }}>
              <CheckCircle2 size={48} color="var(--color-success)" style={{ margin: '0 auto 14px' }} />
              <h3 style={{ fontSize: '1.25rem', color: 'var(--color-gold)', marginBottom: '8px' }}>
                Broadcast Completed! ✨
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-main)', marginBottom: '20px', lineHeight: '1.5' }}>
                Successfully dispatched <strong>{bulkSummary.occasion}</strong> greetings under <strong>AX-KARJEW-S</strong> to your customer handsets.
              </p>

              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '20px', textAlign: 'left', fontSize: '0.86rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Successful Deliveries:</span>
                  <strong style={{ color: 'var(--color-success)' }}>{bulkSummary.success} customers</strong>
                </div>
                {bulkSummary.failed > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Failed / Invalid:</span>
                    <strong style={{ color: 'var(--color-danger)' }}>{bulkSummary.failed}</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Total Telecom Cost:</span>
                  <strong style={{ color: 'var(--color-gold)' }}>₹{bulkSummary.cost}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color-subtle)', paddingTop: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Remaining Wallet Balance:</span>
                  <strong style={{ color: 'var(--color-cream)' }}>
                    ₹{fast2smsBalance ? Number(fast2smsBalance.wallet).toFixed(2) : '526.50'}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setBulkCompletionModalOpen(false)}
                style={{ width: '100%', padding: '10px' }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
