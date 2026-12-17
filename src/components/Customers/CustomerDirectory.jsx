/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - CUSTOMER DIRECTORY (CustomerDirectory.jsx)
   Modern Architectural Gray Borders, Full-Width Fits Screen, No Horizontal Scroll
   ========================================================================== */

import React, { useState, useEffect, useMemo } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getAllCustomers, exportCustomersToCSV, syncLedgersFromTally, toStandardDate } from '../../services/customerService.js';
import { getAllPurchases } from '../../services/purchaseService.js';
import { queueMessage } from '../../services/campaignService.js';
import { triggerTallySyncNow } from '../../services/tallySyncService.js';
import CustomerModal from './CustomerModal.jsx';
import {
  Users,
  Search,
  Plus,
  Download,
  Eye,
  Phone,
  MessageCircle,
  IndianRupee,
  Crown,
  ShoppingBag,
  Sparkles,
  ArrowUpDown,
  Filter,
  Send,
  Copy,
  Check,
  X,
  ChevronDown,
  BookOpen,
  Gem,
  Receipt,
  RefreshCw,
  Calendar,
  FileText,
  Edit2
} from 'lucide-react';

export default function CustomerDirectory() {
  const {
    t,
    refreshKey,
    triggerRefresh,
    openRecordPurchaseModal,
    setActiveCustomerProfileId,
    setActiveInvoicePurchase,
    setActiveView,
    showToast
  } = useCRM();

  const [customers, setCustomers] = useState([]);
  const [allPurchases, setAllPurchases] = useState([]);
  const [syncingTally, setSyncingTally] = useState(false);
  const [syncingLedgers, setSyncingLedgers] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState(null);
  const [isCustomerModalOpen, setIsCustomerModalOpen] = useState(false);

  const [searchTerm, setSearchTerm] = useState('');
  const [selectedCity, setSelectedCity] = useState('ALL');
  const [selectedTier, setSelectedTier] = useState('ALL');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedMetal, setSelectedMetal] = useState('ALL');
  const [sortBy, setSortBy] = useState('latest-date'); // Default: Date-wise (Latest Date on Top)
  const [loading, setLoading] = useState(true);
  const [displayLimit, setDisplayLimit] = useState(100);

  useEffect(() => {
    setDisplayLimit(100);
  }, [searchTerm, selectedCity, selectedTier, selectedCategory, selectedMetal, sortBy]);

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const [custData, purchData] = await Promise.all([
          getAllCustomers(),
          getAllPurchases()
        ]);
        setCustomers(custData);
        setAllPurchases(purchData);
      } catch (err) {
        console.error('Error fetching customers/purchases:', err);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [refreshKey]);

  // Memoized derived sets & filtered/sorted customer list (prevents multi-thousand-row recomputes per keystroke/render)
  const cities = useMemo(
    () => Array.from(new Set(customers.map(c => c.city).filter(Boolean))).sort(),
    [customers]
  );

  const totalDiamondVIPs = useMemo(
    () => customers.filter(c => c.tier === 'DIAMOND').length,
    [customers]
  );

  const filteredCustomers = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return customers
      .filter(c => {
        const matchesSearch =
          !q ||
          (c.name || '').toLowerCase().includes(q) ||
          (c.mobile && c.mobile.includes(q)) ||
          (c.id && c.id.toLowerCase().includes(q)) ||
          (c.city && (c.city || '').toLowerCase().includes(q)) ||
          (c.village && (c.village || '').toLowerCase().includes(q)) ||
          (c.ledgerUsed && (c.ledgerUsed || '').toLowerCase().includes(q)) ||
          (c.stockItem && (c.stockItem || '').toLowerCase().includes(q));

        const matchesCity = selectedCity === 'ALL' || c.city === selectedCity;
        const matchesTier = selectedTier === 'ALL' || c.tier === selectedTier;
        const matchesCategory = selectedCategory === 'ALL' || (c.category || 'Regular') === selectedCategory;
        const matchesMetal = selectedMetal === 'ALL' || (c.metalCategory || 'Gold') === selectedMetal;

        return matchesSearch && matchesCity && matchesTier && matchesCategory && matchesMetal;
      })
      .sort((a, b) => {
        const compareBillRecency = (custA, custB) => {
          const altA = parseInt(custA.latestPurchase?.alterId || custA.latestBill?.alterId || '0', 10) || 0;
          const altB = parseInt(custB.latestPurchase?.alterId || custB.latestBill?.alterId || '0', 10) || 0;
          if (altB !== altA) return altB - altA;

          const syncA = String(custA.latestPurchase?.syncedAt || custA.latestPurchase?.createdAt || custA.updatedAt || '');
          const syncB = String(custB.latestPurchase?.syncedAt || custB.latestPurchase?.createdAt || custB.updatedAt || '');
          if (syncB && syncA && syncB !== syncA) return syncB.localeCompare(syncA);

          const billA = parseInt(String(custA.latestBill?.billNo || '0').match(/\d+$/)?.[0] || String(custA.latestBill?.billNo || '0').replace(/\D/g, ''), 10) || 0;
          const billB = parseInt(String(custB.latestBill?.billNo || '0').match(/\d+$/)?.[0] || String(custB.latestBill?.billNo || '0').replace(/\D/g, ''), 10) || 0;
          if (billB !== billA) return billB - billA;

          const idA = parseInt(String(custA.id || '0').replace(/\D/g, ''), 10) || 0;
          const idB = parseInt(String(custB.id || '0').replace(/\D/g, ''), 10) || 0;
          if (idB !== idA) return idB - idA;
          return (custB.createdAt || '').localeCompare(custA.createdAt || '');
        };

        if (sortBy === 'recently-synced') {
          const syncA = String(a.latestPurchase?.syncedAt || a.latestPurchase?.createdAt || a.updatedAt || a.createdAt || '');
          const syncB = String(b.latestPurchase?.syncedAt || b.latestPurchase?.createdAt || b.updatedAt || b.createdAt || '');
          if (syncB && syncA && syncB !== syncA) return syncB.localeCompare(syncA);
          return compareBillRecency(a, b);
        }
        if (sortBy === 'latest-date' || sortBy === 'latest-bill') {
          const dateA = toStandardDate(a.latestBill?.date || a.latestPurchase?.purchaseDate || a.createdAt);
          const dateB = toStandardDate(b.latestBill?.date || b.latestPurchase?.purchaseDate || b.createdAt);
          if (dateB && dateA && dateB !== dateA) return dateB.localeCompare(dateA);
          if (dateB && !dateA) return 1;
          if (dateA && !dateB) return -1;
          return compareBillRecency(a, b);
        }
        if (sortBy === 'id-desc') {
          const idA = parseInt(String(a.id || '0').replace(/\D/g, ''), 10) || 0;
          const idB = parseInt(String(b.id || '0').replace(/\D/g, ''), 10) || 0;
          if (idB !== idA) return idB - idA;
          return (b.createdAt || '').localeCompare(a.createdAt || '');
        }
        if (sortBy === 'id-asc') {
          const idA = parseInt(String(a.id || '0').replace(/\D/g, ''), 10) || 0;
          const idB = parseInt(String(b.id || '0').replace(/\D/g, ''), 10) || 0;
          if (idA !== idB) return idA - idB;
          return (a.createdAt || '').localeCompare(b.createdAt || '');
        }
        if (sortBy === 'name-asc') return (a.name || '').localeCompare(b.name || '');
        if (sortBy === 'spend-desc') return Number(b.totalSpent || 0) - Number(a.totalSpent || 0);
        return 0;
      });
  }, [customers, searchTerm, selectedCity, selectedTier, selectedCategory, selectedMetal, sortBy]);

  const visibleCustomers = useMemo(
    () => filteredCustomers.slice(0, displayLimit),
    [filteredCustomers, displayLimit]
  );

  // Force sync from Tally Prime
  const handleForceTallySync = async () => {
    try {
      setSyncingTally(true);
      const res = await triggerTallySyncNow();
      if (res && res.newBillsCount > 0) {
        showToast(`✨ Synced ${res.newBillsCount} new bill(s) from Tally Prime!`, 'success');
      } else {
        showToast('✨ Tally Prime live — all bills are up to date!', 'info');
      }
      triggerRefresh();
    } catch (e) {
      showToast('Tally sync error: ' + e.message, 'error');
    } finally {
      setSyncingTally(false);
    }
  };

  // Sync All Customer Ledgers from Tally Prime
  const handleSyncAllLedgers = async () => {
    try {
      setSyncingLedgers(true);
      const res = await syncLedgersFromTally({ enrichOnly: false });
      showToast(
        res.count > 0
          ? `✨ Synced ${res.importedCount || 0} new + updated ${res.updatedCount || 0} customer(s) from Tally (${res.totalLedgers || 0} Debtors scanned)!`
          : '✨ All customer contacts & Tally ledgers are already up to date!',
        res.count > 0 ? 'success' : 'info'
      );
      triggerRefresh();
    } catch (e) {
      showToast('Ledger sync error: ' + e.message, 'error');
    } finally {
      setSyncingLedgers(false);
    }
  };

  // 1-Click WhatsApp for a single customer
  const openManualWhatsApp = (cust) => {
    if (!cust.mobile) {
      showToast('No phone number available for this customer', 'error');
      return;
    }
    const cleanMobile = cust.mobile.replace(/\D/g, '');
    const phone = cleanMobile.startsWith('91') ? cleanMobile : (cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile);
    const msg = `Namaste ${cust.name || ''} ji, greetings from Karajgikar Jewellers Solapur!`;
    const url = `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    window.open(url, '_blank');
  };

  return (
    <div style={{ width: '100%' }}>
      {/* Header Banner */}
      <div className="card-header" style={{ marginBottom: '16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '10px' }}>
        <div>
          <h2 className="card-title" style={{ fontSize: '1.45rem', display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Users size={22} color="var(--color-gold)" /> {t('cust_title')}
          </h2>
          <p className="card-subtitle" style={{ color: 'var(--text-muted)' }}>
            Complete showroom relationship database with real-time Tally Prime synchronization.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Force Sync Tally Bills Button */}
          <button
            className="btn btn-secondary"
            onClick={handleForceTallySync}
            disabled={syncingTally}
            style={{
              border: '1px solid var(--border-color)',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            title="Fetch all sales vouchers directly from Tally Prime right now"
          >
            <RefreshCw size={15} color="#38BDF8" className={syncingTally ? 'animate-spin' : ''} />
            {syncingTally ? 'Syncing...' : 'Sync Tally Bills'}
          </button>

          <button
            className="btn btn-secondary"
            onClick={handleSyncAllLedgers}
            disabled={syncingLedgers}
            style={{
              border: '1px solid var(--border-color)',
              background: 'var(--bg-card)',
              color: 'var(--text-main)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px'
            }}
            title="Import all customer accounts and parties directly from Tally Prime Ledgers"
          >
            <Users size={15} color="#A78BFA" className={syncingLedgers ? 'animate-spin' : ''} />
            {syncingLedgers ? 'Importing...' : 'Sync Tally Ledgers'}
          </button>

          {/* View All Bills & Invoices Button */}
          <button
            className="btn btn-secondary"
            onClick={() => setActiveView('purchases')}
            style={{ border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)' }}
            title="View all individual bills and invoices in the Purchases tab"
          >
            <Receipt size={15} color="var(--color-gold)" /> Invoices ({allPurchases.length}) &rarr;
          </button>

          <button
            className="btn btn-secondary"
            onClick={() => exportCustomersToCSV(filteredCustomers)}
            style={{ border: '1px solid var(--border-color)', background: 'var(--bg-card)' }}
            title="Download Customer List CSV"
          >
            <Download size={15} /> CSV
          </button>

          {/* Add New Customer Button */}
          <button
            className="btn btn-primary"
            onClick={() => {
              setEditingCustomer(null);
              setIsCustomerModalOpen(true);
            }}
            style={{ fontSize: '0.84rem', padding: '6px 14px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}
            title="Add a new customer profile with Birthday and Anniversary Date"
          >
            <Plus size={15} /> Add Customer
          </button>
        </div>
      </div>

      {/* Top 2 KPI Metric Cards with Modern Bronze Borders */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: '14px', marginBottom: '16px' }}>
        <div
          className="card"
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            border: '1px solid var(--border-color)',
            borderRadius: '8px'
          }}
        >
          <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: 'var(--color-gold-dim)', border: '1px solid var(--border-color)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--color-gold)' }}>
            <Users size={22} />
          </div>
          <div>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Total Registered Customers</span>
            <div style={{ fontSize: '1.35rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '2px' }}>
              {customers.length}
            </div>
          </div>
        </div>

        <div
          className="card"
          style={{
            padding: '14px 18px',
            display: 'flex',
            alignItems: 'center',
            gap: '14px',
            border: '1px solid var(--border-color)',
            borderRadius: '8px'
          }}
        >
          <div style={{ width: '44px', height: '44px', borderRadius: '8px', background: 'rgba(56, 189, 248, 0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#38BDF8' }}>
            <Receipt size={22} />
          </div>
          <div>
            <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>Invoices Synced (Tally)</span>
            <div style={{ fontSize: '1.3rem', fontWeight: 700, color: 'var(--text-main)', marginTop: '2px' }}>
              <span style={{ color: '#38BDF8' }}>{allPurchases.length} Total Bills</span> • <span style={{ color: '#22C55E' }}>{totalDiamondVIPs} Diamond</span>
            </div>
          </div>
        </div>
      </div>

      {/* Filter & Search Bar with Compact Single-Row Flow */}
      <div className="card" style={{ marginBottom: '16px', padding: '12px 16px', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', alignItems: 'center' }}>
          {/* Search Box */}
          <div style={{ position: 'relative', flex: '1 1 240px', minWidth: '200px' }}>
            <Search size={15} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-input"
              placeholder="Search customer, mobile, ledger, stock item..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              style={{
                paddingLeft: '34px',
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)',
                height: '36px',
                fontSize: '0.86rem'
              }}
            />
          </div>

          {/* Sort Dropdown */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
            <ArrowUpDown size={14} color="var(--color-gold)" />
            <select
              className="form-select"
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              style={{
                width: 'auto',
                minWidth: '220px',
                height: '36px',
                fontSize: '0.84rem',
                fontWeight: 600,
                border: '1px solid var(--border-color)',
                background: 'var(--bg-secondary)'
              }}
            >
              <option value="latest-date">📅 Date-wise (Latest Date on Top)</option>
              <option value="recently-synced">⚡ Recently Synced / Billed First</option>
              <option value="latest-bill">🔢 Highest Bill Number First</option>
              <option value="id-desc">⭐ Newest Registered Customer</option>
              <option value="spend-desc">💎 Highest Purchase Value</option>
              <option value="name-asc">🔤 Name (A &rarr; Z)</option>
            </select>
          </div>

          {/* Category Filter */}
          <select
            className="form-select"
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            style={{ width: 'auto', minWidth: '120px', height: '36px', fontSize: '0.84rem', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}
          >
            <option value="ALL">All Categories</option>
            <option value="VIP">VIP</option>
            <option value="Regular">Regular</option>
            <option value="New">New</option>
          </select>

          {/* City Filter */}
          <select
            className="form-select"
            value={selectedCity}
            onChange={(e) => setSelectedCity(e.target.value)}
            style={{ width: 'auto', minWidth: '120px', height: '36px', fontSize: '0.84rem', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}
          >
            <option value="ALL">All Cities ({cities.length})</option>
            {cities.map(c => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>

          {/* Metal Filter */}
          <select
            className="form-select"
            value={selectedMetal}
            onChange={(e) => setSelectedMetal(e.target.value)}
            style={{ width: 'auto', minWidth: '110px', height: '36px', fontSize: '0.84rem', border: '1px solid var(--border-color)', background: 'var(--bg-secondary)' }}
          >
            <option value="ALL">All Metals</option>
            <option value="Gold">Gold</option>
            <option value="Diamond">Diamond</option>
            <option value="Silver">Silver</option>
            <option value="Platinum">Platinum</option>
          </select>
        </div>
      </div>

      {/* Main Customers Data Table (Fits Screen, Sticky Actions Column) */}
      <div className="card" style={{ padding: '0', overflow: 'hidden', border: '1px solid var(--border-color)', borderRadius: '8px' }}>
        <div style={{ overflowX: 'auto', width: '100%', WebkitOverflowScrolling: 'touch' }}>
          <table className="crm-table" style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
            <thead>
              <tr style={{ background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)' }}>
                <th style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>Full Name</th>
                <th style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>CONTACT</th>
                <th style={{ padding: '8px 8px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>Birth Date</th>
                <th style={{ padding: '8px 8px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>Anniversary Date</th>
                <th style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>Item Bought</th>
                <th style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)' }}>LOCATION / ADDRESS</th>
                <th style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>LATEST BILL</th>
                <th style={{
                  padding: '8px 10px',
                  textAlign: 'right',
                  whiteSpace: 'nowrap',
                  position: 'sticky',
                  right: 0,
                  background: 'var(--bg-secondary)',
                  zIndex: 3,
                  boxShadow: '-3px 0 6px -2px rgba(0,0,0,0.1)'
                }}>
                  ACTIONS
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    Loading showroom customer records...
                  </td>
                </tr>
              ) : filteredCustomers.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No customer records found matching your filters.
                  </td>
                </tr>
              ) : (
                visibleCustomers.map(cust => {
                  return (
                    <tr
                      key={cust.id}
                      tabIndex={0}
                      onClick={() => setActiveCustomerProfileId(cust.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setActiveCustomerProfileId(cust.id);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          e.currentTarget.nextElementSibling?.focus();
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          e.currentTarget.previousElementSibling?.focus();
                        }
                      }}
                      className="clickable-customer-row"
                      style={{
                        borderBottom: '1px solid var(--border-color-subtle)',
                        cursor: 'pointer',
                        transition: 'background 0.15s ease'
                      }}
                      onMouseEnter={(e) => { e.currentTarget.style.backgroundColor = 'rgba(212, 175, 55, 0.08)'; }}
                      onMouseLeave={(e) => { e.currentTarget.style.backgroundColor = 'transparent'; }}
                      title="Click row or press Enter to view complete purchase history & customer profile"
                    >
                      {/* 1. Full Name */}
                      <td style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)' }}>
                        <div
                          style={{
                            fontWeight: 700,
                            color: 'var(--text-main)',
                            fontSize: '0.88rem'
                          }}
                        >
                          {cust.name}
                        </div>
                      </td>

                      {/* 2. CONTACT */}
                      <td style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                          <span style={{ fontSize: '0.82rem', color: 'var(--text-main)', fontFamily: 'var(--font-mono)' }}>
                            {cust.mobile || '-'}
                          </span>
                          {cust.mobile && (
                            <button
                              className="btn-icon"
                              onClick={(e) => {
                                e.stopPropagation();
                                openManualWhatsApp(cust);
                              }}
                              title="Open WhatsApp chat"
                              style={{ background: 'transparent', border: 'none', padding: '1px', cursor: 'pointer', color: '#22C55E' }}
                            >
                              <MessageCircle size={13} />
                            </button>
                          )}
                        </div>
                      </td>

                      {/* 3. Birth Date */}
                      <td style={{ padding: '8px 8px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>
                        {cust.dateOfBirth ? (
                          <div style={{ fontSize: '0.8rem', color: 'var(--color-gold)', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            🎂 {cust.dateOfBirth}
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>

                      {/* 4. Anniversary Date */}
                      <td style={{ padding: '8px 8px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>
                        {cust.anniversaryDate ? (
                          <div style={{ fontSize: '0.8rem', color: '#f472b6', display: 'flex', alignItems: 'center', gap: '3px' }}>
                            💍 {cust.anniversaryDate}
                          </div>
                        ) : (
                          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>

                      {/* 5. Item Bought */}
                      <td style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)' }}>
                        <div>
                          <span style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.82rem', display: 'flex', alignItems: 'center', gap: '4px' }}>
                            <Gem size={12} color="var(--color-gold)" /> {cust.stockItem || cust.latestItem || '-'}
                          </span>
                          {cust.metalCategory && (
                            <span
                              className={`badge ${cust.metalCategory === 'Silver' ? 'tier-silver' : cust.metalCategory === 'Diamond' ? 'tier-diamond' : 'tier-gold'}`}
                              style={{ fontSize: '0.62rem', marginTop: '2px', padding: '1px 5px' }}
                            >
                              {cust.metalCategory}
                            </span>
                          )}
                        </div>
                      </td>

                      {/* 6. LOCATION / ADDRESS */}
                      <td style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', maxWidth: '180px' }}>
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', display: 'block', wordBreak: 'break-word' }}>
                          {(cust.address || cust.city || 'Solapur').replace(/<[^>]+>/g, '').trim()}
                        </span>
                      </td>


                      {/* 8. LATEST BILL */}
                      <td style={{ padding: '8px 10px', borderRight: '1px solid var(--border-color-subtle)', whiteSpace: 'nowrap' }}>
                        {cust.latestBill ? (
                          <span
                            className="badge"
                            style={{
                              fontSize: '0.7rem',
                              background: 'rgba(34, 197, 94, 0.14)',
                              color: '#22C55E',
                              border: '1px solid rgba(34, 197, 94, 0.35)',
                              fontWeight: 700,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '3px',
                              padding: '2px 6px',
                              cursor: 'pointer'
                            }}
                            onClick={(e) => {
                              e.stopPropagation();
                              if (cust.latestPurchase) {
                                setActiveInvoicePurchase(cust.latestPurchase);
                              } else {
                                setActiveCustomerProfileId(cust.id);
                              }
                            }}
                            title="Click to view tax invoice bill"
                          >
                            ⚡ Bill #{cust.latestBill.billNo} (₹{Number(cust.latestBill.amount || 0).toLocaleString('en-IN')})
                          </span>
                        ) : (
                          <span style={{ fontSize: '0.74rem', color: 'var(--text-muted)' }}>-</span>
                        )}
                      </td>

                      {/* 9. ACTIONS (Sticky on Right) */}
                      <td style={{
                        padding: '8px 10px',
                        textAlign: 'right',
                        whiteSpace: 'nowrap',
                        position: 'sticky',
                        right: 0,
                        background: 'inherit',
                        zIndex: 2,
                        boxShadow: '-3px 0 6px -2px rgba(0,0,0,0.08)'
                      }}>
                        <div style={{ display: 'inline-flex', gap: '5px' }}>
                          {/* Edit Customer Profile (Birthday, Anniversary Date, etc.) */}
                          <button
                            className="btn btn-secondary btn-sm btn-icon"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingCustomer(cust);
                              setIsCustomerModalOpen(true);
                            }}
                            style={{ border: '1px solid var(--border-color)', padding: '3px 6px', color: 'var(--color-gold)' }}
                            title="Edit Customer Profile (Birthday, Anniversary Date, Mobile, Address)"
                          >
                            <Edit2 size={12} />
                          </button>

                          {/* View 360 Profile Page */}
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              setActiveCustomerProfileId(cust.id);
                            }}
                            style={{
                              border: '1px solid var(--color-gold)',
                              color: 'var(--color-gold)',
                              padding: '2px 7px',
                              fontSize: '0.74rem',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                            title="View Full 360° Customer Profile Page"
                          >
                            <Eye size={12} /> Page ↗
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        {filteredCustomers.length > displayLimit && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid var(--border-color-subtle)', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Showing <strong>{visibleCustomers.length}</strong> of <strong>{filteredCustomers.length}</strong> customers
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDisplayLimit(prev => prev + 100)}>
                Load Next 100
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDisplayLimit(filteredCustomers.length)}>
                Show All ({filteredCustomers.length})
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Customer Add/Edit Modal */}
      {isCustomerModalOpen && (
        <CustomerModal
          customerToEdit={editingCustomer}
          isOpen={isCustomerModalOpen}
          onClose={() => {
            setIsCustomerModalOpen(false);
            setEditingCustomer(null);
            triggerRefresh();
          }}
        />
      )}
    </div>
  );
}
