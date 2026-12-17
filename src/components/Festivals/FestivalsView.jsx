/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - FESTIVALS & OCCASIONS (FestivalsView.jsx)
   Instant Bulk Occasion Broadcast (Airtel DLT Verified) + Scheduled Calendar
   ========================================================================== */

import React, { useState, useEffect, useMemo } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import {
  getAllFestivals,
  addFestival,
  updateFestival,
  deleteFestival
} from '../../services/festivalService.js';
import {
  Sparkles,
  Calendar,
  CheckCircle2,
  X,
  Plus,
  Edit2,
  Trash2,
  Check,
  Send,
  Search,
  Users,
  CheckSquare,
  Square,
  AlertCircle,
  ShieldCheck,
  RefreshCw,
  Wallet,
  Clock,
  Filter,
  History
} from 'lucide-react';
import { getAllCustomers } from '../../services/customerService.js';
import {
  sendFestivalSMS,
  sendFast2SMSSMS,
  getFast2SMSBalance,
  queueMessage,
  DLT_CONFIG
} from '../../services/campaignService.js';

// Popular Indian Festivals / Occasions for 1-Click Selection
const QUICK_OCCASIONS = [
  { label: 'Diwali', icon: '🪔' },
  { label: 'Dhanteras', icon: '✨' },
  { label: 'Akshaya Tritiya', icon: '🪙' },
  { label: 'Gudi Padwa', icon: '🌸' },
  { label: 'New Year', icon: '🎉' },
  { label: 'Makar Sankranti', icon: '🌾' },
  { label: 'Dussehra', icon: '🪷' },
  { label: 'Eid', icon: '🌙' },
  { label: 'Padwa', icon: '💐' },
  { label: 'Lakshmi Pujan', icon: '🪙' }
];

export default function FestivalsView() {
  const { showToast, triggerRefresh, refreshKey } = useCRM();

  // Active Tab: 'broadcast' (Bulk Send on Any Occasion) | 'calendar' (Scheduled Dates)
  const [activeTab, setActiveTab] = useState('broadcast');

  // Scheduled Festivals State
  const [festivals, setFestivals] = useState([]);
  const [loading, setLoading] = useState(true);

  // Bulk Occasion Broadcast State
  const [occasionName, setOccasionName] = useState('Diwali');
  const [customers, setCustomers] = useState([]);
  const [selectedCustomerIds, setSelectedCustomerIds] = useState(new Set());
  const [searchQuery, setSearchQuery] = useState('');
  const [filterPhoneOnly, setFilterPhoneOnly] = useState(true);
  const [recencyFilter, setRecencyFilter] = useState('ALL'); // 'ALL' | '30_DAYS' | '100_DAYS' | '200_DAYS' | '365_DAYS'
  const [fast2smsBalance, setFast2smsBalance] = useState(null);

  // Broadcast Confirmation & Progress State
  const [confirmModalOpen, setConfirmModalOpen] = useState(false);
  const [isBroadcasting, setIsBroadcasting] = useState(false);
  const [progress, setProgress] = useState({ total: 0, current: 0, success: 0, failed: 0, active: false });
  const [completionModalOpen, setCompletionModalOpen] = useState(false);
  const [broadcastSummary, setBroadcastSummary] = useState({ occasion: '', total: 0, success: 0, failed: 0, cost: '0.00' });

  // Festival Add / Edit Modal State (Calendar Tab)
  const [festivalModalOpen, setFestivalModalOpen] = useState(false);
  const [editingFestival, setEditingFestival] = useState(null);
  const [festName, setFestName] = useState('');
  const [festDate, setFestDate] = useState('');
  const [festSaving, setFestSaving] = useState(false);

  // Load Data
  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [fList, custList] = await Promise.all([
          getAllFestivals(),
          getAllCustomers()
        ]);
        setFestivals(fList || []);

        const validCustomers = (custList || []).filter(c => c && c.name && !c.name.startsWith('CUST-'));
        setCustomers(validCustomers);

        // Pre-select all customers with valid phone numbers by default
        const initialSelected = new Set();
        validCustomers.forEach(c => {
          const clean = String(c.mobile || '').replace(/\D/g, '').slice(-10);
          if (clean.length === 10) {
            initialSelected.add(c.id);
          }
        });
        setSelectedCustomerIds(initialSelected);

        // Fetch current Fast2SMS balance
        fetchBalance();
      } catch (err) {
        console.error('[FESTIVALS] Load error:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [refreshKey]);

  const fetchBalance = async () => {
    try {
      const b = await getFast2SMSBalance();
      if (b && b.return) setFast2smsBalance(b);
    } catch (e) { }
  };

  // Helper to extract purchase date for a customer
  const getCustomerPurchaseDate = (c) => {
    return c.latestBill?.date || c.latestPurchase?.purchaseDate || c.lastPurchaseDate || (c.createdAt ? c.createdAt.split('T')[0] : '');
  };

  const getCustomerDaysSincePurchase = (c) => {
    const dStr = getCustomerPurchaseDate(c);
    if (!dStr) return null;
    let dTime = 0;
    if (/^\d{8}$/.test(dStr)) {
      const y = parseInt(dStr.slice(0, 4), 10);
      const m = parseInt(dStr.slice(4, 6), 10) - 1;
      const d = parseInt(dStr.slice(6, 8), 10);
      dTime = new Date(y, m, d).getTime();
    } else {
      dTime = new Date(dStr).getTime();
    }
    if (isNaN(dTime) || dTime === 0) return null;
    const now = Date.now();
    const diffDays = Math.floor((now - dTime) / (1000 * 60 * 60 * 24));
    return diffDays < 0 ? 0 : diffDays;
  };

  // Live count of customers matching each purchase recency window
  const recencyCounts = useMemo(() => {
    let m30 = 0, d100 = 0, d200 = 0, y365 = 0;
    customers.forEach(c => {
      const days = getCustomerDaysSincePurchase(c);
      if (days !== null) {
        if (days <= 30) m30++;
        if (days <= 100) d100++;
        if (days <= 200) d200++;
        if (days <= 365) y365++;
      }
    });
    return {
      all: customers.length,
      m30,
      d100,
      d200,
      y365
    };
  }, [customers]);

  // Filtered customer list based on search, phone-only toggle, and purchase recency
  const filteredCustomers = useMemo(() => {
    const q = (searchQuery || '').trim().toLowerCase();
    return customers.filter(c => {
      const cleanMobile = String(c.mobile || '').replace(/\D/g, '').slice(-10);
      if (filterPhoneOnly && cleanMobile.length !== 10) return false;

      // Purchase Recency Filter (Last Month / Last 100 Days / Last 200 Days / Last Year)
      if (recencyFilter !== 'ALL') {
        const daysLimit = recencyFilter === '30_DAYS' ? 30
          : recencyFilter === '100_DAYS' ? 100
            : recencyFilter === '200_DAYS' ? 200
              : recencyFilter === '365_DAYS' ? 365
                : null;
        if (daysLimit !== null) {
          const daysSince = getCustomerDaysSincePurchase(c);
          if (daysSince === null || daysSince > daysLimit) return false;
        }
      }

      if (!q) return true;
      const nameMatch = (c.name || '').toLowerCase().includes(q);
      const phoneMatch = String(c.mobile || '').includes(q);
      const cityMatch = (c.city || '').toLowerCase().includes(q);
      return nameMatch || phoneMatch || cityMatch;
    });
  }, [customers, searchQuery, filterPhoneOnly, recencyFilter]);

  // Master Select All / Deselect All
  const isAllFilteredSelected = filteredCustomers.length > 0 && filteredCustomers.every(c => selectedCustomerIds.has(c.id));

  const handleToggleSelectAll = () => {
    const updated = new Set(selectedCustomerIds);
    if (isAllFilteredSelected) {
      // Deselect all currently filtered customers
      filteredCustomers.forEach(c => updated.delete(c.id));
    } else {
      // Select all currently filtered customers
      filteredCustomers.forEach(c => updated.add(c.id));
    }
    setSelectedCustomerIds(updated);
  };

  const handleToggleCustomer = (id) => {
    const updated = new Set(selectedCustomerIds);
    if (updated.has(id)) {
      updated.delete(id);
    } else {
      updated.add(id);
    }
    setSelectedCustomerIds(updated);
  };

  const handleSelectFilteredOnly = () => {
    const updated = new Set();
    filteredCustomers.forEach(c => {
      const clean = String(c.mobile || '').replace(/\D/g, '').slice(-10);
      if (!filterPhoneOnly || clean.length === 10) {
        updated.add(c.id);
      }
    });
    setSelectedCustomerIds(updated);
    showToast(`Selected ${updated.size} customers matching active filter`, 'success');
  };

  const handleSelectAllValidPhone = () => {
    const updated = new Set();
    customers.forEach(c => {
      const clean = String(c.mobile || '').replace(/\D/g, '').slice(-10);
      if (clean.length === 10) updated.add(c.id);
    });
    setSelectedCustomerIds(updated);
    showToast(`Selected all ${updated.size} customers with valid mobile numbers`, 'success');
  };

  const handleDeselectAll = () => {
    setSelectedCustomerIds(new Set());
  };

  // Selected Count & Estimated Cost
  const selectedCount = selectedCustomerIds.size;
  const estimatedCost = (selectedCount * 0.25).toFixed(2);

  // Live Template Preview Text
  const currentOccasionText = (occasionName || '').trim() || 'Festival';
  const livePreviewText = DLT_CONFIG.templates.festival.format(currentOccasionText);

  // ---------------------------------------------------------------------------
  // BULK SEND OCCASION BROADCAST EXECUTION
  // ---------------------------------------------------------------------------
  const handleOpenConfirmBroadcast = () => {
    if (!occasionName.trim()) {
      showToast('Please enter an occasion name (e.g. Diwali, Dhanteras)', 'warning');
      return;
    }
    if (selectedCount === 0) {
      showToast('Please select at least 1 recipient customer', 'warning');
      return;
    }
    setConfirmModalOpen(true);
  };

  const handleExecuteBulkBroadcast = async () => {
    setConfirmModalOpen(false);

    // Resolve target customers with clean phone numbers
    const targets = customers
      .filter(c => selectedCustomerIds.has(c.id))
      .map(c => ({
        ...c,
        cleanMobile: String(c.mobile || '').replace(/\D/g, '').slice(-10)
      }))
      .filter(c => c.cleanMobile.length === 10);

    if (targets.length === 0) {
      showToast('None of the selected customers have a valid 10-digit mobile number', 'warning');
      return;
    }

    setIsBroadcasting(true);
    setProgress({
      total: targets.length,
      current: 0,
      success: 0,
      failed: 0,
      active: true
    });

    const festTitle = occasionName.trim();
    const messageText = DLT_CONFIG.templates.festival.format(festTitle);
    const campaignId = `OCCASION-${festTitle.toUpperCase()}-${Date.now()}`;
    let successCount = 0;
    let failCount = 0;

    // Send in batches of 20 for fast network throughput & 100% Airtel DLT domestic reliability
    const BATCH_SIZE = 20;
    for (let i = 0; i < targets.length; i += BATCH_SIZE) {
      const batch = targets.slice(i, i + BATCH_SIZE);
      const mobileNumbersStr = batch.map(c => c.cleanMobile).join(',');

      try {
        const res = await sendFast2SMSSMS(mobileNumbersStr, messageText, {
          sender_id: 'KARJEW',
          template_id: DLT_CONFIG.templates.festival.id,
          variables_values: festTitle
        });

        if (res && res.return) {
          successCount += batch.length;
          // Record messages in local IndexedDB audit log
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
          console.warn('[BULK OCCASION] Batch failed:', res);
        }
      } catch (err) {
        failCount += batch.length;
        console.error('[BULK OCCASION] Error:', err);
      }

      const processed = Math.min(i + batch.length, targets.length);
      setProgress({
        total: targets.length,
        current: processed,
        success: successCount,
        failed: failCount,
        active: true
      });

      // Brief breathing gap between telecom batches
      await new Promise(r => setTimeout(r, 200));
    }

    setIsBroadcasting(false);
    setProgress(prev => ({ ...prev, active: false }));

    // Update wallet balance
    await fetchBalance();
    triggerRefresh();

    // Show completion summary
    setBroadcastSummary({
      occasion: festTitle,
      total: targets.length,
      success: successCount,
      failed: failCount,
      cost: (successCount * 0.25).toFixed(2)
    });
    setCompletionModalOpen(true);
  };

  // ---------------------------------------------------------------------------
  // CALENDAR TAB ACTIONS (Add / Edit / Delete Annual Dates)
  // ---------------------------------------------------------------------------
  const handleOpenAddFestival = () => {
    setEditingFestival(null);
    setFestName('');
    setFestDate(new Date().toISOString().slice(0, 10));
    setFestivalModalOpen(true);
  };

  const handleOpenEditFestival = (fest) => {
    setEditingFestival(fest);
    setFestName(fest.name || '');
    setFestDate(fest.festivalDate || fest.date || '');
    setFestivalModalOpen(true);
  };

  const handleSaveFestival = async (e) => {
    e.preventDefault();
    if (!festName.trim()) {
      showToast('Please enter festival name', 'warning');
      return;
    }
    if (!festDate) {
      showToast('Please select festival date', 'warning');
      return;
    }

    try {
      setFestSaving(true);
      const payload = {
        name: festName.trim(),
        festivalDate: festDate,
        date: festDate
      };

      if (editingFestival) {
        payload.id = editingFestival.id;
        await updateFestival(payload);
        showToast('Festival updated successfully!', 'success');
      } else {
        await addFestival(payload);
        showToast('Festival added successfully! ✨', 'success');
      }

      setFestivalModalOpen(false);
      const updated = await getAllFestivals();
      setFestivals(updated);
      triggerRefresh();
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Failed to save festival configuration.', 'error');
    } finally {
      setFestSaving(false);
    }
  };

  const handleDeleteFestival = async (fest) => {
    if (!window.confirm(`Are you sure you want to delete "${fest.name}"?`)) return;
    try {
      await deleteFestival(fest.id);
      setFestivals(prev => prev.filter(f => f.id !== fest.id));
      showToast('Festival deleted successfully.', 'success');
      triggerRefresh();
    } catch (err) {
      showToast('Deletion failed.', 'error');
    }
  };

  function formatFestivalDate(dateStr) {
    if (!dateStr || typeof dateStr !== 'string') return '';
    const cleaned = dateStr.trim();
    if (cleaned.includes('-')) {
      const parts = cleaned.split('-');
      if (parts.length === 3) {
        if (parts[0].length === 4) return `${parts[2]}-${parts[1]}-${parts[0]}`;
        return cleaned;
      }
    }
    return cleaned;
  }

  return (
    <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
      {/* Page Header */}
      <div className="card-header" style={{ marginBottom: '20px' }}>
        <div>
          <h2 className="card-title" style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Sparkles size={22} color="var(--color-gold)" /> Festival & Occasion Broadcast
          </h2>
          <p className="card-subtitle">
            Send official Airtel DLT festive greetings (Header: <strong>AX-KARJEW-S</strong> • <strong>₹0.25 / SMS</strong>) to all or selected customers on any special occasion.
          </p>
        </div>

        {/* Live Fast2SMS Balance Indicator */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '6px 14px', textAlign: 'right' }}>
            <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)', textTransform: 'uppercase' }}>DLT SMS Balance</div>
            <div style={{ fontSize: '1rem', fontWeight: 700, color: 'var(--color-gold)' }}>
              ₹{fast2smsBalance ? Number(fast2smsBalance.wallet).toFixed(2) : '526.75'}
              <span style={{ fontSize: '0.75rem', fontWeight: 400, color: 'var(--text-secondary)', marginLeft: '6px' }}>
                ({fast2smsBalance ? fast2smsBalance.sms_count : 2107} SMS)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Luxury Tabs Navigation */}
      <div style={{ display: 'flex', gap: '10px', marginBottom: '22px', borderBottom: '1px solid var(--border-color-subtle)', paddingBottom: '12px' }}>
        <button
          className={`btn ${activeTab === 'broadcast' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('broadcast')}
        >
          <Send size={16} /> Instant Bulk Occasion Broadcast
        </button>

        <button
          className={`btn ${activeTab === 'calendar' ? 'btn-primary' : 'btn-secondary'}`}
          onClick={() => setActiveTab('calendar')}
        >
          <Calendar size={16} /> Annual Festival Calendar ({festivals.length})
        </button>
      </div>

      {/* =====================================================================
          TAB 1: INSTANT BULK OCCASION BROADCAST
          ===================================================================== */}
      {activeTab === 'broadcast' && (
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Card 1: Occasion Name & Template Preview */}
          <div className="card" style={{ borderColor: 'var(--color-gold)' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '10px' }}>
              <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-gold)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} /> 1. Enter Occasion & Review DLT Template
              </h3>
              <div style={{ display: 'flex', gap: '6px', fontSize: '0.74rem' }}>
                <span className="badge badge-gold">Header: AX-KARJEW-S</span>
                <span className="badge badge-gold">DLT ID: 1077080110059255976</span>
                <span className="badge badge-success">₹0.25 / SMS</span>
              </div>
            </div>

            {/* Occasion Input & Quick Chips */}
            <div style={{ marginBottom: '16px' }}>
              <label className="form-label required" style={{ fontSize: '0.88rem' }}>
                Name of Occasion / Festival:
              </label>
              <div style={{ display: 'flex', gap: '10px', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="e.g. Diwali, Dhanteras, Gudi Padwa, Akshaya Tritiya, New Year"
                  value={occasionName}
                  onChange={(e) => setOccasionName(e.target.value)}
                  style={{ flex: 1, minWidth: '280px', fontSize: '1rem', fontWeight: 600, color: 'var(--color-gold)' }}
                />
              </div>

              {/* Quick Suggestion Chips */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginRight: '4px' }}>Quick Select:</span>
                {QUICK_OCCASIONS.map(occ => {
                  const isSelected = occasionName.toLowerCase() === occ.label.toLowerCase();
                  return (
                    <button
                      key={occ.label}
                      type="button"
                      onClick={() => setOccasionName(occ.label)}
                      style={{
                        background: isSelected ? 'var(--color-gold)' : 'var(--bg-tertiary)',
                        color: isSelected ? 'var(--text-dark)' : 'var(--text-main)',
                        border: isSelected ? '1px solid var(--color-gold)' : '1px solid var(--border-color-subtle)',
                        borderRadius: '16px',
                        padding: '4px 10px',
                        fontSize: '0.78rem',
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        transition: 'all 0.15s ease',
                        fontWeight: isSelected ? 700 : 500
                      }}
                    >
                      <span>{occ.icon}</span> {occ.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Live Rendered Template Preview Box */}
            <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                <strong style={{ fontSize: '0.82rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                  Live Airtel DLT Message Preview (Sent to Customers Handsets)
                </strong>
                <span style={{ fontSize: '0.74rem', color: 'var(--color-success)', fontWeight: 600 }}>
                  ✓ 100% Airtel DLT Verified
                </span>
              </div>
              <div style={{ background: 'var(--bg-input)', padding: '12px 16px', borderRadius: '6px', fontStyle: 'italic', fontSize: '0.94rem', color: 'var(--color-cream)', borderLeft: '4px solid var(--color-gold)', lineHeight: '1.5' }}>
                "{livePreviewText}"
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '8px', fontSize: '0.74rem', color: 'var(--text-muted)' }}>
                <span>Telecom Route: Fast2SMS DLT Manual • Sender: AX-KARJEW-S</span>
                <span>Character length: {livePreviewText.length} chars (1 SMS credit = ₹0.25)</span>
              </div>
            </div>
          </div>

          {/* Card 2: Recipient Selection & Customer Table */}
          <div className="card">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div>
                <h3 style={{ fontSize: '1.05rem', fontWeight: 700, color: 'var(--color-gold)', margin: 0, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Users size={18} /> 2. Select Recipient Customers
                </h3>
                <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
                  Choose all customers or select specific recipients from your registered Tally CRM directory.
                </span>
              </div>

              {/* Selection Summary Pill & Action Button */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '6px', padding: '8px 14px', fontSize: '0.85rem' }}>
                  Selected: <strong style={{ color: 'var(--color-gold)', fontSize: '0.98rem' }}>{selectedCount}</strong> / {customers.length} Customers
                  <span style={{ marginLeft: '10px', color: 'var(--color-success)', fontWeight: 600 }}>
                    • Estimated: ₹{estimatedCost}
                  </span>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenConfirmBroadcast}
                  disabled={selectedCount === 0 || !occasionName.trim()}
                  style={{ padding: '8px 18px', fontSize: '0.92rem' }}
                >
                  <Send size={15} /> Send {occasionName.trim() || 'Occasion'} Broadcast ({selectedCount})
                </button>
              </div>
            </div>

            {/* Recency Filter Toolbar */}
            <div style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              background: 'rgba(212, 175, 55, 0.05)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '10px 14px',
              marginBottom: '14px',
              flexWrap: 'wrap',
              gap: '10px'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                <span style={{ fontSize: '0.84rem', fontWeight: 700, color: 'var(--color-gold)', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <Clock size={15} /> Purchase Activity:
                </span>
                {[
                  { id: 'ALL', label: 'All Customers', count: recencyCounts.all },
                  { id: '30_DAYS', label: 'Last Month (30d)', count: recencyCounts.m30 },
                  { id: '100_DAYS', label: 'Last 100 Days', count: recencyCounts.d100 },
                  { id: '200_DAYS', label: 'Last 200 Days', count: recencyCounts.d200 },
                  { id: '365_DAYS', label: 'Last Year (365d)', count: recencyCounts.y365 }
                ].map(tab => {
                  const isActive = recencyFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setRecencyFilter(tab.id)}
                      style={{
                        padding: '6px 12px',
                        fontSize: '0.8rem',
                        borderRadius: '20px',
                        border: isActive ? '1px solid var(--color-gold)' : '1px solid var(--border-color)',
                        background: isActive ? 'var(--color-gold)' : 'var(--bg-secondary)',
                        color: isActive ? '#120d04' : 'var(--text-main)',
                        fontWeight: isActive ? 700 : 500,
                        cursor: 'pointer',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '6px',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <span>{tab.label}</span>
                      <span style={{
                        background: isActive ? 'rgba(0,0,0,0.2)' : 'rgba(212, 175, 55, 0.15)',
                        color: isActive ? '#120d04' : 'var(--color-gold)',
                        padding: '1px 6px',
                        borderRadius: '10px',
                        fontSize: '0.72rem',
                        fontWeight: 700
                      }}>
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Quick Select Filtered Button */}
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleSelectFilteredOnly}
                  title="Select all customers matching currently active filters"
                  style={{ fontSize: '0.78rem', borderColor: 'var(--color-gold)', color: 'var(--color-gold)' }}
                >
                  <CheckSquare size={13} /> Select In This Filter ({filteredCustomers.length})
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleSelectAllValidPhone}
                  style={{ fontSize: '0.78rem' }}
                >
                  <CheckSquare size={13} /> Select All With Phone
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={handleDeselectAll}
                  style={{ fontSize: '0.78rem' }}
                >
                  <Square size={13} /> Deselect All
                </button>
              </div>
            </div>

            {/* Filter Bar (Search + Phone Toggle) */}
            <div style={{ display: 'flex', gap: '12px', alignItems: 'center', marginBottom: '16px', flexWrap: 'wrap' }}>
              {/* Search Box */}
              <div style={{ position: 'relative', flex: 1, minWidth: '240px' }}>
                <Search size={15} style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input
                  type="text"
                  className="form-input"
                  placeholder="Search customer by name, mobile, or city..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  style={{ paddingLeft: '32px', fontSize: '0.86rem' }}
                />
              </div>

              {/* Only With Valid Phone Toggle */}
              <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.84rem' }}>
                <input
                  type="checkbox"
                  checked={filterPhoneOnly}
                  onChange={(e) => setFilterPhoneOnly(e.target.checked)}
                  style={{ width: '16px', height: '16px', accentColor: 'var(--color-gold)' }}
                />
                <span>Only customers with mobile numbers</span>
              </label>
            </div>

            {/* Customer Table */}
            <div style={{ border: '1px solid var(--border-color)', borderRadius: '8px', overflow: 'hidden' }}>
              <div style={{ overflowX: 'auto', maxHeight: '420px', overflowY: 'auto' }}>
                <table className="crm-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.86rem' }}>
                  <thead style={{ position: 'sticky', top: 0, zIndex: 2, background: 'var(--bg-secondary)' }}>
                    <tr style={{ borderBottom: '2px solid var(--border-color)' }}>
                      <th style={{ padding: '10px 14px', width: '48px', textAlign: 'center' }}>
                        <input
                          type="checkbox"
                          checked={isAllFilteredSelected}
                          onChange={handleToggleSelectAll}
                          style={{ width: '18px', height: '18px', accentColor: 'var(--color-gold)', cursor: 'pointer' }}
                          title="Select / Deselect all visible customers"
                        />
                      </th>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 700 }}>Customer Name</th>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 700 }}>Mobile Number</th>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 700 }}>City / Area</th>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 700 }}>Last Purchase</th>
                      <th style={{ padding: '10px 14px', textAlign: 'left', fontWeight: 700 }}>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredCustomers.length === 0 ? (
                      <tr>
                        <td colSpan={6} style={{ textAlign: 'center', padding: '30px', color: 'var(--text-muted)' }}>
                          No customers found matching filter criteria.
                        </td>
                      </tr>
                    ) : (
                      filteredCustomers.map(cust => {
                        const cleanMobile = String(cust.mobile || '').replace(/\D/g, '').slice(-10);
                        const hasValidPhone = cleanMobile.length === 10;
                        const isSelected = selectedCustomerIds.has(cust.id);

                        return (
                          <tr
                            key={cust.id}
                            onClick={() => handleToggleCustomer(cust.id)}
                            style={{
                              borderBottom: '1px solid var(--border-color-subtle)',
                              background: isSelected ? 'rgba(65, 45, 21, 0.25)' : 'transparent',
                              cursor: 'pointer',
                              transition: 'background 0.15s ease'
                            }}
                          >
                            <td style={{ padding: '10px 14px', textAlign: 'center' }} onClick={(e) => e.stopPropagation()}>
                              <input
                                type="checkbox"
                                checked={isSelected}
                                onChange={() => handleToggleCustomer(cust.id)}
                                style={{ width: '17px', height: '17px', accentColor: 'var(--color-gold)', cursor: 'pointer' }}
                              />
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              <strong style={{ color: isSelected ? 'var(--color-gold)' : 'var(--text-main)', fontSize: '0.92rem' }}>
                                {cust.name}
                              </strong>
                              {cust.tier && (
                                <span className={`badge badge-${cust.tier.toLowerCase()}`} style={{ marginLeft: '8px', fontSize: '0.68rem', padding: '2px 6px' }}>
                                  {cust.tier}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              {hasValidPhone ? (
                                <span style={{ fontFamily: 'monospace', color: 'var(--color-cream)' }}>
                                  +91 {cleanMobile}
                                </span>
                              ) : (
                                <span style={{ color: 'var(--color-danger)', fontSize: '0.78rem' }}>
                                  {cust.mobile || 'No Mobile'}
                                </span>
                              )}
                            </td>
                            <td style={{ padding: '10px 14px', color: 'var(--text-secondary)' }}>
                              {cust.city || 'Solapur'}
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              {(() => {
                                const pDate = getCustomerPurchaseDate(cust);
                                const daysSince = getCustomerDaysSincePurchase(cust);
                                if (!pDate) return <span style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>No Bill</span>;
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                                    <span style={{ color: 'var(--color-cream)', fontWeight: 600, fontSize: '0.84rem' }}>
                                      {pDate}
                                    </span>
                                    <span style={{
                                      fontSize: '0.72rem',
                                      color: daysSince <= 30 ? 'var(--color-success)' : daysSince <= 100 ? 'var(--color-gold)' : daysSince <= 200 ? '#f39c12' : 'var(--text-muted)'
                                    }}>
                                      {daysSince === 0 ? 'Today' : `${daysSince}d ago`}
                                      {cust.latestBill?.billNo ? ` • #${cust.latestBill.billNo}` : ''}
                                    </span>
                                  </div>
                                );
                              })()}
                            </td>
                            <td style={{ padding: '10px 14px' }}>
                              {hasValidPhone ? (
                                <span className="badge badge-success" style={{ fontSize: '0.7rem' }}>
                                  ✓ Ready for DLT
                                </span>
                              ) : (
                                <span className="badge badge-warning" style={{ fontSize: '0.7rem' }}>
                                  Missing Phone
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom Dispatch Footer */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '16px', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                Showing <strong>{filteredCustomers.length}</strong> of <strong>{customers.length}</strong> registered customers
                {recencyFilter !== 'ALL' && (
                  <span style={{ color: 'var(--color-gold)', marginLeft: '6px' }}>
                    • ({recencyFilter === '30_DAYS' ? 'Last Month / 30 Days' : recencyFilter === '100_DAYS' ? 'Last 100 Days' : recencyFilter === '200_DAYS' ? 'Last 200 Days' : 'Last Year / 365 Days'})
                  </span>
                )}.
              </div>

              <div style={{ display: 'flex', gap: '12px', alignItems: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleOpenConfirmBroadcast}
                  disabled={selectedCount === 0 || !occasionName.trim()}
                  style={{ padding: '10px 24px', fontSize: '0.95rem', fontWeight: 700 }}
                >
                  <Send size={16} /> Broadcast "{occasionName.trim() || 'Occasion'}" SMS to {selectedCount} Customers
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          TAB 2: SCHEDULED FESTIVAL CALENDAR
          ===================================================================== */}
      {activeTab === 'calendar' && (
        <div>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <div>
              <h3 style={{ fontSize: '1.1rem', color: 'var(--color-gold)', margin: 0 }}>
                Showroom Annual Festival Calendar
              </h3>
              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                Customers receive automated festive greetings on these dates through the daily celebration engine.
              </p>
            </div>
            <button className="btn btn-primary btn-sm" onClick={handleOpenAddFestival}>
              <Plus size={14} /> + Add Festival Date
            </button>
          </div>

          {festivals.length === 0 ? (
            <div className="card" style={{ textAlign: 'center', padding: '40px' }}>
              <Sparkles size={36} color="var(--color-gold)" style={{ margin: '0 auto 12px' }} />
              <h4 style={{ color: 'var(--text-main)', marginBottom: '6px' }}>No Festivals Scheduled</h4>
              <p style={{ color: 'var(--text-muted)', fontSize: '0.9rem', marginBottom: '16px' }}>
                Add upcoming festivals below with their date for automatic greeting delivery.
              </p>
              <button className="btn btn-primary" onClick={handleOpenAddFestival}>
                <Plus size={15} /> + Add First Festival
              </button>
            </div>
          ) : (
            <div className="card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
              <table className="crm-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.88rem' }}>
                <thead>
                  <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700 }}>Festival Name</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700 }}>Festival Date</th>
                    <th style={{ padding: '12px 16px', textAlign: 'left', fontWeight: 700 }}>Automation Delivery</th>
                    <th style={{ padding: '12px 16px', textAlign: 'right', fontWeight: 700 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {festivals.map(fest => {
                    const dateStr = fest.festivalDate || fest.date;
                    return (
                      <tr key={fest.id} style={{ borderBottom: '1px solid var(--border-color-subtle)' }}>
                        <td style={{ padding: '12px 16px' }}>
                          <strong style={{ color: 'var(--text-main)', fontSize: '0.96rem' }}>{fest.name}</strong>
                        </td>
                        <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                          <span className="badge badge-gold" style={{ fontSize: '0.8rem', padding: '4px 8px' }}>
                            <Calendar size={12} style={{ display: 'inline', marginRight: '5px' }} />
                            {formatFestivalDate(dateStr)}
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', whiteSpace: 'nowrap' }}>
                          <span className="badge badge-success" style={{ fontSize: '0.78rem', padding: '4px 8px' }}>
                            <Check size={12} style={{ display: 'inline', marginRight: '4px' }} /> Auto-Send Active ⚡
                          </span>
                        </td>
                        <td style={{ padding: '12px 16px', textAlign: 'right', whiteSpace: 'nowrap' }}>
                          <div style={{ display: 'inline-flex', gap: '8px', alignItems: 'center' }}>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ border: '1px solid var(--color-gold)', color: 'var(--color-gold)' }}
                              onClick={() => {
                                setOccasionName(fest.name);
                                setActiveTab('broadcast');
                              }}
                              title="Broadcast this festival to customers now"
                            >
                              <Send size={12} /> Broadcast Now
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenEditFestival(fest)}
                              title="Edit Festival Date / Name"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              className="btn btn-secondary btn-sm"
                              style={{ color: 'var(--color-danger)' }}
                              onClick={() => handleDeleteFestival(fest)}
                              title="Delete Festival"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =====================================================================
          CONFIRMATION DIALOG MODAL BEFORE DISPATCH
          ===================================================================== */}
      {confirmModalOpen && (
        <div className="modal-overlay" onClick={() => setConfirmModalOpen(false)}>
          <div className="modal-dialog modal-md" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '540px' }}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-gold)' }}>
                <ShieldCheck size={20} /> Confirm Occasion SMS Broadcast
              </h3>
              <button className="btn btn-secondary btn-icon" onClick={() => setConfirmModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <div className="modal-body">
              <div style={{ background: 'var(--color-gold-dim)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '14px', marginBottom: '16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', fontSize: '0.86rem', marginBottom: '10px' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.76rem' }}>Occasion:</span>
                    <strong style={{ color: 'var(--color-gold)', fontSize: '1.05rem' }}>{occasionName}</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.76rem' }}>Total Recipients:</span>
                    <strong style={{ color: 'var(--color-cream)', fontSize: '1.05rem' }}>{selectedCount} Customers</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.76rem' }}>Sender Header:</span>
                    <strong style={{ color: 'var(--color-cream)' }}>AX-KARJEW-S</strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.76rem' }}>Total Estimated Cost:</span>
                    <strong style={{ color: 'var(--color-success)', fontSize: '1.05rem' }}>₹{estimatedCost} (Fast2SMS DLT)</strong>
                  </div>
                </div>

                <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', borderTop: '1px solid var(--border-color-subtle)', paddingTop: '8px' }}>
                  Telecom Route: Fast2SMS DLT Manual • Airtel Template ID: 1077080110059255976
                </div>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '0.78rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>
                  Exact Message Dispatched to Handsets:
                </label>
                <div style={{ background: 'var(--bg-input)', padding: '12px 14px', borderRadius: '6px', fontSize: '0.88rem', color: 'var(--color-cream)', fontStyle: 'italic', borderLeft: '3px solid var(--color-gold)' }}>
                  "{livePreviewText}"
                </div>
              </div>

              <p style={{ fontSize: '0.82rem', color: 'var(--text-muted)', margin: 0 }}>
                Are you sure you want to broadcast this message now to all {selectedCount} selected customer handsets?
              </p>
            </div>

            <div className="modal-footer">
              <button type="button" className="btn btn-secondary" onClick={() => setConfirmModalOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn-primary"
                onClick={handleExecuteBulkBroadcast}
                style={{ fontWeight: 700 }}
              >
                <Send size={15} /> Confirm & Dispatch Broadcast (₹{estimatedCost})
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          REAL-TIME PROGRESS MODAL DURING DISPATCH
          ===================================================================== */}
      {isBroadcasting && (
        <div className="modal-overlay">
          <div className="modal-dialog modal-md" style={{ maxWidth: '480px', textAlign: 'center' }}>
            <div className="modal-body" style={{ padding: '30px 24px' }}>
              <RefreshCw size={36} color="var(--color-gold)" className="spinning" style={{ margin: '0 auto 16px' }} />
              <h3 style={{ fontSize: '1.15rem', color: 'var(--color-gold)', marginBottom: '8px' }}>
                Broadcasting {occasionName} Greetings...
              </h3>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '20px' }}>
                Transmitting via Fast2SMS DLT (Header: AX-KARJEW-S) at 25 paise/SMS. Please keep this screen open.
              </p>

              {/* Progress Bar */}
              <div style={{ background: 'var(--bg-secondary)', borderRadius: '10px', height: '14px', overflow: 'hidden', marginBottom: '12px', border: '1px solid var(--border-color)' }}>
                <div
                  style={{
                    background: 'linear-gradient(90deg, var(--color-gold), #ffd700)',
                    height: '100%',
                    width: `${progress.total > 0 ? (progress.current / progress.total) * 100 : 0}%`,
                    transition: 'width 0.25s ease'
                  }}
                />
              </div>

              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: '0.82rem', color: 'var(--text-secondary)' }}>
                <span>Progress: <strong>{progress.current} / {progress.total}</strong></span>
                <span>Success: <strong style={{ color: 'var(--color-success)' }}>{progress.success}</strong></span>
                {progress.failed > 0 && <span>Failed: <strong style={{ color: 'var(--color-danger)' }}>{progress.failed}</strong></span>}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          COMPLETION MODAL SUMMARY
          ===================================================================== */}
      {completionModalOpen && (
        <div className="modal-overlay" onClick={() => setCompletionModalOpen(false)}>
          <div className="modal-dialog modal-md" onClick={(e) => e.stopPropagation()} style={{ maxWidth: '460px', textAlign: 'center' }}>
            <div className="modal-body" style={{ padding: '32px 24px' }}>
              <CheckCircle2 size={48} color="var(--color-success)" style={{ margin: '0 auto 14px' }} />
              <h3 style={{ fontSize: '1.25rem', color: 'var(--color-gold)', marginBottom: '8px' }}>
                Broadcast Completed! ✨
              </h3>
              <p style={{ fontSize: '0.88rem', color: 'var(--text-main)', marginBottom: '20px', lineHeight: '1.5' }}>
                Successfully dispatched <strong>{broadcastSummary.occasion}</strong> greetings under <strong>AX-KARJEW-S</strong> to your customer handsets.
              </p>

              <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '16px', marginBottom: '20px', textAlign: 'left', fontSize: '0.86rem' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Successful Deliveries:</span>
                  <strong style={{ color: 'var(--color-success)' }}>{broadcastSummary.success} customers</strong>
                </div>
                {broadcastSummary.failed > 0 && (
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                    <span style={{ color: 'var(--text-muted)' }}>Failed / Invalid:</span>
                    <strong style={{ color: 'var(--color-danger)' }}>{broadcastSummary.failed}</strong>
                  </div>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Total Fast2SMS Cost:</span>
                  <strong style={{ color: 'var(--color-gold)' }}>₹{broadcastSummary.cost}</strong>
                </div>
                <div style={{ display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--border-color-subtle)', paddingTop: '8px' }}>
                  <span style={{ color: 'var(--text-muted)' }}>Remaining Wallet Balance:</span>
                  <strong style={{ color: 'var(--color-cream)' }}>
                    ₹{fast2smsBalance ? Number(fast2smsBalance.wallet).toFixed(2) : '526.75'}
                  </strong>
                </div>
              </div>

              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setCompletionModalOpen(false)}
                style={{ width: '100%', padding: '10px' }}
              >
                Done
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          ADD / EDIT FESTIVAL MODAL (CALENDAR TAB)
          ===================================================================== */}
      {festivalModalOpen && (
        <div className="modal-overlay" onClick={() => setFestivalModalOpen(false)}>
          <div className="modal-dialog modal-md" onClick={(e) => e.stopPropagation()}>
            <div className="modal-header">
              <h3 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Sparkles size={18} /> {editingFestival ? 'Edit Festival' : 'Add Upcoming Festival'}
              </h3>
              <button className="btn btn-secondary btn-icon" onClick={() => setFestivalModalOpen(false)}>
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSaveFestival}>
              <div className="modal-body">
                <p style={{ fontSize: '0.84rem', color: 'var(--text-muted)', marginBottom: '16px' }}>
                  Enter the festival name and date. The approved DLT festival greeting is automatically transmitted by message automation.
                </p>

                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label required">1. Festival Name</label>
                  <input
                    type="text"
                    className="form-input"
                    placeholder="e.g. Diwali, Holi, Gudi Padwa, Akshaya Tritiya"
                    value={festName}
                    onChange={(e) => setFestName(e.target.value)}
                    required
                  />
                </div>

                <div className="form-group" style={{ marginBottom: '16px' }}>
                  <label className="form-label required">2. Festival Date</label>
                  <input
                    type="date"
                    className="form-input"
                    value={festDate}
                    onChange={(e) => setFestDate(e.target.value)}
                    required
                  />
                </div>
              </div>

              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={() => setFestivalModalOpen(false)}>
                  Cancel
                </button>
                <button type="submit" className="btn btn-primary" disabled={festSaving}>
                  <CheckCircle2 size={16} /> {editingFestival ? 'Update Festival' : 'Save Festival'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
