/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - PURCHASES LIST (PurchasesList.jsx)
   ========================================================================== */

import React, { useState, useEffect, useMemo } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getAllPurchases, removePurchase } from '../../services/purchaseService.js';
import PurchaseDetailPage from './PurchaseDetailPage.jsx';
import {
  ShoppingBag,
  Search,
  Plus,
  Receipt,
  Trash2,
  Calendar,
  CreditCard,
  Eye,
  RefreshCw,
  ExternalLink
} from 'lucide-react';

export default function PurchasesList() {
  const {
    t,
    refreshKey,
    triggerRefresh,
    setQuickAddPurchaseOpen,
    activeInvoicePurchase,
    setActiveInvoicePurchase,
    setActiveCustomerProfileId,
    openConfirm,
    showToast,
    syncTallyBills,
    tallyStatus
  } = useCRM();

  const [purchases, setPurchases] = useState([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [selectedPaymentMode, setSelectedPaymentMode] = useState('ALL');
  const [sortBy, setSortBy] = useState('dateDesc'); // 'dateDesc', 'dateAsc', 'invoiceDesc', 'invoiceAsc'
  const [loading, setLoading] = useState(true);
  const [syncing, setSyncing] = useState(false);
  const [displayLimit, setDisplayLimit] = useState(100);

  useEffect(() => {
    setDisplayLimit(100);
  }, [searchTerm, selectedPaymentMode, sortBy]);

  useEffect(() => {
    async function loadPurchases() {
      try {
        setLoading(true);
        const data = await getAllPurchases();
        setPurchases(data);
      } catch (err) {
        console.error('Error fetching purchases:', err);
      } finally {
        setLoading(false);
      }
    }
    loadPurchases();
  }, [refreshKey]);

  const handleManualSync = async () => {
    try {
      setSyncing(true);
      await syncTallyBills();
    } finally {
      setSyncing(false);
    }
  };

  const handleOpenBillPage = (p, openInNewTab = true) => {
    const billId = p.invoiceNo || p.id;
    if (openInNewTab) {
      try {
        window.open(`/?bill=${encodeURIComponent(billId)}`, '_blank', 'width=1150,height=900');
      } catch (e) {
        console.warn('Popup blocked or error:', e);
      }
    }
    setActiveInvoicePurchase(p);
  };

  const toggleSort = (field) => {
    if (field === 'invoiceNo') {
      setSortBy(prev => prev === 'invoiceAsc' ? 'invoiceDesc' : 'invoiceAsc');
    } else if (field === 'date') {
      setSortBy(prev => prev === 'dateDesc' ? 'dateAsc' : 'dateDesc');
    }
  };

  const filteredPurchases = useMemo(() => {
    const q = searchTerm.toLowerCase();
    return purchases.filter(p => {
      const matchesSearch =
        !searchTerm ||
        (p.invoiceNo && p.invoiceNo.toLowerCase().includes(q)) ||
        (p.id && p.id.toLowerCase().includes(q)) ||
        (p.customerName && p.customerName.toLowerCase().includes(q)) ||
        (p.customerMobile && p.customerMobile.includes(q)) ||
        (p.productName && p.productName.toLowerCase().includes(q)) ||
        (p.category && p.category.toLowerCase().includes(q)) ||
        (p.notes && p.notes.toLowerCase().includes(q)) ||
        (p.items && p.items.some(i => (i.name || '').toLowerCase().includes(q) || (i.category || '').toLowerCase().includes(q)));

      const matchesMode = selectedPaymentMode === 'ALL' || (p.paymentMode || 'CASH') === selectedPaymentMode;
      return matchesSearch && matchesMode;
    });
  }, [purchases, searchTerm, selectedPaymentMode]);

  const sortedPurchases = useMemo(() => {
    const extractNum = (str) => parseInt(String(str || '0').match(/\d+$/)?.[0] || String(str || '0').replace(/\D/g, ''), 10) || 0;
    const compareRecencyTieBreak = (a, b) => {
      const altA = parseInt(a.alterId || '0', 10) || 0;
      const altB = parseInt(b.alterId || '0', 10) || 0;
      if (altB !== altA) return altB - altA;
      const tsA = String(a.syncedAt || a.createdAt || a.updatedAt || '');
      const tsB = String(b.syncedAt || b.createdAt || b.updatedAt || '');
      if (tsB && tsA && tsB !== tsA) return tsB.localeCompare(tsA);
      const numA = extractNum(a.invoiceNo || a.id);
      const numB = extractNum(b.invoiceNo || b.id);
      if (numA !== 0 && numB !== 0 && numA !== numB) return numB - numA;
      return String(b.id || b.invoiceNo || '').localeCompare(String(a.id || a.invoiceNo || ''), undefined, { numeric: true });
    };

    return [...filteredPurchases].sort((a, b) => {
      const numA = extractNum(a.invoiceNo || a.id);
      const numB = extractNum(b.invoiceNo || b.id);

      if (sortBy === 'recentlySynced') {
        const tsA = String(a.syncedAt || a.createdAt || a.updatedAt || '');
        const tsB = String(b.syncedAt || b.createdAt || b.updatedAt || '');
        if (tsB && tsA && tsB !== tsA) return tsB.localeCompare(tsA);
        return compareRecencyTieBreak(a, b);
      }
      if (sortBy === 'invoiceAsc') {
        if (numA !== 0 && numB !== 0 && numA !== numB) return numA - numB;
        return String(a.id || '').localeCompare(String(b.id || ''), undefined, { numeric: true });
      }
      if (sortBy === 'invoiceDesc') {
        if (a.purchaseDate && b.purchaseDate && a.purchaseDate !== b.purchaseDate) {
          return b.purchaseDate.localeCompare(a.purchaseDate);
        }
        if (numA !== 0 && numB !== 0 && numA !== numB) return numB - numA;
        return String(b.id || '').localeCompare(String(a.id || ''), undefined, { numeric: true });
      }
      if (sortBy === 'dateAsc') {
        if (a.purchaseDate && b.purchaseDate && a.purchaseDate !== b.purchaseDate) {
          return a.purchaseDate.localeCompare(b.purchaseDate);
        }
        return numA - numB;
      }
      if (b.purchaseDate && a.purchaseDate && b.purchaseDate !== a.purchaseDate) {
        return b.purchaseDate.localeCompare(a.purchaseDate);
      }
      return compareRecencyTieBreak(a, b);
    });
  }, [filteredPurchases, sortBy]);

  const visiblePurchases = useMemo(() => sortedPurchases.slice(0, displayLimit), [sortedPurchases, displayLimit]);

  const handleDelete = (purchase) => {
    openConfirm(
      'Delete Purchase Bill',
      `Are you sure you want to delete invoice "${purchase.invoiceNo || purchase.id}"? This will also update customer lifetime spend statistics.`,
      async () => {
        await removePurchase(purchase.id);
        showToast('Purchase invoice deleted', 'success');
        triggerRefresh();
      }
    );
  };

  const totalRevenue = filteredPurchases.reduce((sum, p) => sum + Number(p.amount || p.netTotal || p.totalAmount || 0), 0);

  // If a purchase row was clicked, open the dedicated full-page modern UI!
  if (activeInvoicePurchase) {
    return (
      <PurchaseDetailPage
        purchase={activeInvoicePurchase}
        onBack={() => setActiveInvoicePurchase(null)}
      />
    );
  }

  return (
    <div>
      {/* Header Banner */}
      <div className="card-header" style={{ marginBottom: '20px' }}>
        <div>
          <h2 className="card-title" style={{ fontSize: '1.5rem' }}>
            <ShoppingBag size={22} color="var(--color-gold)" /> Jewelry Purchase Records
          </h2>
          <p className="card-subtitle">Manage showroom sales invoices, billing, and tax calculations.</p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary"
            onClick={handleManualSync}
            disabled={syncing}
            style={{
              borderColor: tallyStatus.agentOnline ? 'var(--color-success)' : 'var(--color-gold)',
              color: tallyStatus.agentOnline ? 'var(--color-success)' : 'var(--color-gold)'
            }}
            title="Fetch today's sales bills from Tally Prime"
          >
            <RefreshCw size={14} className={syncing ? 'spinning' : ''} />
            {syncing ? 'Syncing Tally...' : 'Sync Tally Bills'}
          </button>
          <button className="btn btn-primary" onClick={() => setQuickAddPurchaseOpen(true)}>
            <Plus size={15} /> + Record New Sale
          </button>
        </div>
      </div>

      {/* Revenue Summary Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-secondary) 100%)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--border-radius-md)',
          padding: '18px 24px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '14px'
        }}
      >
        <div>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>Filtered Sales Turnover</span>
          <h3 style={{ fontSize: '1.75rem', color: 'var(--color-gold)', fontFamily: 'var(--font-serif)', marginTop: '2px' }}>
            ₹{totalRevenue.toLocaleString('en-IN')}
          </h3>
        </div>
        <div style={{ fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
          Total Invoices: <strong style={{ color: 'var(--color-cream)' }}>{filteredPurchases.length}</strong>
        </div>
      </div>

      {/* Search and Filters */}
      <div className="card" style={{ padding: '16px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '14px', flexWrap: 'wrap', alignItems: 'center' }}>
          <div style={{ flex: 1, minWidth: '240px', position: 'relative' }}>
            <Search size={16} color="var(--text-muted)" style={{ position: 'absolute', left: '12px', top: '50%', transform: 'translateY(-50%)' }} />
            <input
              type="text"
              className="form-input"
              style={{ paddingLeft: '36px' }}
              placeholder="Search by invoice no, customer name, jewelry item..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '160px' }}
            value={selectedPaymentMode}
            onChange={(e) => setSelectedPaymentMode(e.target.value)}
          >
            <option value="ALL">All Payment Modes</option>
            <option value="CASH">Cash</option>
            <option value="UPI">UPI (GooglePay / PhonePe)</option>
            <option value="CARD">Card (Debit/Credit)</option>
            <option value="CHEQUE">Cheque / RTGS</option>
            <option value="GOLD_EXCHANGE">Old Gold Exchange</option>
          </select>

          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '215px' }}
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value)}
            title="Sort purchases list"
          >
            <option value="dateDesc">Date: Latest Date on Top</option>
            <option value="recentlySynced">⚡ Recently Synced / Created First</option>
            <option value="invoiceDesc">Bill No: Descending (Newest First)</option>
            <option value="invoiceAsc">Bill No: Ascending (Oldest First)</option>
            <option value="dateAsc">Date: Oldest First</option>
          </select>
        </div>
      </div>

      {/* Purchases Data Table */}
      <div className="card" style={{ padding: '0' }}>
        <div className="table-container">
          <table className="crm-table">
            <thead>
              <tr>
                <th
                  style={{ cursor: 'pointer', userSelect: 'none', color: sortBy.startsWith('invoice') ? 'var(--color-gold)' : 'inherit' }}
                  onClick={() => toggleSort('invoiceNo')}
                  title="Click to sort by Bill Number"
                >
                  Invoice No {sortBy === 'invoiceAsc' ? '▲' : (sortBy === 'invoiceDesc' ? '▼' : '')}
                </th>
                <th>Customer Name</th>
                <th
                  style={{ cursor: 'pointer', userSelect: 'none', color: sortBy.startsWith('date') ? 'var(--color-gold)' : 'inherit' }}
                  onClick={() => toggleSort('date')}
                  title="Click to sort by Date"
                >
                  Date {sortBy === 'dateAsc' ? '▲' : (sortBy === 'dateDesc' ? '▼' : '')}
                </th>
                <th>Jewelry Items</th>
                <th>Mode</th>
                <th>Taxable</th>
                <th>Net Total</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {sortedPurchases.length === 0 ? (
                <tr>
                  <td colSpan="8" style={{ textAlign: 'center', padding: '36px', color: 'var(--text-muted)' }}>
                    No purchase records found matching criteria.
                  </td>
                </tr>
              ) : (
                visiblePurchases.map(p => {
                  const productTitle = p.productName || (p.items && p.items[0] ? p.items[0].name : '') || p.notes || 'Jewelry Purchase';
                  const categoryTitle = p.category || (p.items && p.items[0] ? p.items[0].category : 'Gold');
                  const amountVal = Number(p.amount || p.netTotal || p.totalAmount || 0);
                  const taxableVal = Number(p.taxableAmount || p.subtotal || p.amount || 0);

                  return (
                    <tr
                      key={p.id}
                      tabIndex={0}
                      onClick={() => setActiveInvoicePurchase(p)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                          e.preventDefault();
                          setActiveInvoicePurchase(p);
                        } else if (e.key === 'ArrowDown') {
                          e.preventDefault();
                          e.currentTarget.nextElementSibling?.focus();
                        } else if (e.key === 'ArrowUp') {
                          e.preventDefault();
                          e.currentTarget.previousElementSibling?.focus();
                        }
                      }}
                      className="clickable-bill-row"
                      style={{ cursor: 'pointer', transition: 'all 0.15s ease-in-out' }}
                      title="Click row or press Enter to view full jewellery bill details"
                    >
                      <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--color-gold)' }}>
                        {p.invoiceNo || p.id}
                      </td>

                      <td>
                        <div
                          style={{ fontWeight: 600, color: 'var(--text-main)', cursor: p.customerId ? 'pointer' : 'default' }}
                          onClick={(e) => {
                            if (p.customerId) {
                              e.stopPropagation();
                              setActiveCustomerProfileId(p.customerId);
                            }
                          }}
                        >
                          {p.customerName || 'Walk-in Customer'}
                        </div>
                        {p.customerMobile && (
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{p.customerMobile}</div>
                        )}
                      </td>

                      <td>{p.purchaseDate || (p.createdAt ? p.createdAt.slice(0, 10) : '-')}</td>

                      <td>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                          {p.productImageUrl ? (
                            <img
                              src={p.productImageUrl}
                              alt={productTitle}
                              style={{ width: '30px', height: '30px', borderRadius: '4px', objectFit: 'cover', border: '1px solid var(--color-gold)', flexShrink: 0 }}
                            />
                          ) : null}
                          <div>
                            {p.items && p.items.length > 0 ? (
                              <div style={{ fontSize: '0.84rem' }}>
                                {p.items.map((it, idx) => (
                                  <span key={idx}>
                                    {it.name || it.category} ({it.netWeight || it.grossWeight || 0}g)
                                    {idx < p.items.length - 1 ? ', ' : ''}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <div style={{ fontSize: '0.84rem' }}>
                                <span>{productTitle}</span>
                                {categoryTitle && (
                                  <span className="badge badge-gold" style={{ marginLeft: '6px', fontSize: '0.7rem' }}>
                                    {categoryTitle}
                                  </span>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </td>

                      <td>
                        <span className="badge badge-gold" style={{ fontSize: '0.72rem' }}>
                          {p.paymentMode || 'CASH'}
                        </span>
                      </td>

                      <td style={{ color: 'var(--text-secondary)' }}>
                        ₹{taxableVal.toLocaleString('en-IN')}
                      </td>

                      <td style={{ fontWeight: 700, color: 'var(--color-cream)', fontSize: '0.95rem' }}>
                        ₹{amountVal.toLocaleString('en-IN')}
                      </td>

                      <td style={{ textAlign: 'right' }}>
                        <div style={{ display: 'inline-flex', gap: '6px' }}>
                          <button
                            className="btn btn-secondary btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenBillPage(p, true);
                            }}
                            title="Open Bill in a different page / new window"
                            style={{
                              color: 'var(--color-gold)',
                              borderColor: 'var(--color-gold)',
                              fontWeight: 600,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px'
                            }}
                          >
                            <ExternalLink size={12} /> Open Page ↗
                          </button>
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{ color: 'var(--color-danger)' }}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleDelete(p);
                            }}
                            title="Delete Bill"
                          >
                            <Trash2 size={13} />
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
        {sortedPurchases.length > displayLimit && (
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '12px 16px', borderTop: '1px solid var(--border-color-subtle)', flexWrap: 'wrap', gap: '10px' }}>
            <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
              Showing <strong>{visiblePurchases.length}</strong> of <strong>{sortedPurchases.length}</strong> bills
            </span>
            <div style={{ display: 'flex', gap: '8px' }}>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDisplayLimit(prev => prev + 100)}>
                Load Next 100
              </button>
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setDisplayLimit(sortedPurchases.length)}>
                Show All ({sortedPurchases.length})
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
