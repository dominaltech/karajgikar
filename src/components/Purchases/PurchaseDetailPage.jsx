/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - FULL-PAGE PURCHASE BILL DETAILS (PurchaseDetailPage.jsx)
   Dedicated Modern UI Page for Viewing Complete Jewellery Bill Breakdown
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import {
  ArrowLeft,
  Printer,
  Send,
  MessageCircle,
  Sparkles,
  Calendar,
  Phone,
  MapPin,
  Clock,
  Cake,
  Heart,
  CheckCircle2,
  FileText,
  User,
  CreditCard,
  Edit3,
  ExternalLink,
  ShieldCheck,
  Receipt,
  Download
} from 'lucide-react';
import { sendThankYouSMS, hasBillSMSSent } from '../../services/campaignService.js';
import { getCustomerById, getAllCustomers } from '../../services/customerService.js';
import { useCRM } from '../../context/CRMContext.jsx';

export default function PurchaseDetailPage({ purchase, onBack, isStandalonePage = false }) {
  const { showToast, setActiveCustomerProfileId } = useCRM();
  const [viewMode, setViewMode] = useState('modern'); // 'modern' | 'print'
  const [sendingSms, setSendingSms] = useState(false);
  const [smsAlreadySent, setSmsAlreadySent] = useState(false);
  const [customer, setCustomer] = useState(null);

  useEffect(() => {
    async function loadData() {
      if (!purchase) return;
      const billId = purchase.invoiceNo || purchase.id;
      if (billId) {
        const sent = await hasBillSMSSent(billId);
        setSmsAlreadySent(sent);
      }

      if (purchase.customerId) {
        const c = await getCustomerById(purchase.customerId);
        if (c) setCustomer(c);
      } else if (purchase.customerName) {
        const all = await getAllCustomers();
        const found = all.find(
          c => (c.name || '').trim().toLowerCase() === (purchase.customerName || '').trim().toLowerCase()
        );
        if (found) setCustomer(found);
      }
    }
    loadData();
  }, [purchase]);

  // Handle ESC key to return
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && onBack) {
        e.preventDefault();
        onBack();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onBack]);

  if (!purchase) return null;

  const billNumber = purchase.invoiceNo || purchase.id || 'N/A';
  const billDate = purchase.purchaseDate || purchase.date || new Date().toISOString().slice(0, 10);
  const totalAmount = Number(purchase.netTotal || purchase.amount || purchase.totalAmount || 0);
  const taxableAmount = Number(purchase.taxableAmount || purchase.subtotal || totalAmount);
  const gstAmount = Number(purchase.gstAmount || Math.round(taxableAmount * 0.03));
  const rawMobile = purchase.customerMobile || customer?.mobile || '';
  const cleanMob = String(rawMobile).replace(/\D/g, '').slice(-10);

  const handlePrint = () => {
    setViewMode('print');
    setTimeout(() => {
      window.print();
    }, 150);
  };

  const handleSendInvoiceSMS = async () => {
    if (cleanMob.length !== 10) {
      showToast('No valid 10-digit customer mobile number found for this bill.', 'warning');
      return;
    }
    try {
      setSendingSms(true);
      const res = await sendThankYouSMS(cleanMob, purchase.customerName, billNumber);
      if (res && res.return) {
        showToast(`✨ Invoice Thank You SMS sent to ${cleanMob} via AX-KARJEW-S! (₹0.25)`, 'success');
        setSmsAlreadySent(true);
      } else if (res && res.duplicate) {
        showToast('Thank You SMS was already sent for this bill.', 'info');
        setSmsAlreadySent(true);
      } else {
        showToast(`Fast2SMS notice: ${res.message || res.error || 'Failed to dispatch'}`, 'error');
      }
    } catch (err) {
      showToast('SMS dispatch error: ' + err.message, 'error');
    } finally {
      setSendingSms(false);
    }
  };

  const handleSendWhatsApp = () => {
    if (cleanMob.length !== 10) {
      showToast('No valid mobile number to send WhatsApp.', 'warning');
      return;
    }
    const phone = cleanMob.startsWith('91') ? cleanMob : `91${cleanMob}`;
    const text = encodeURIComponent(
      `Dear *${purchase.customerName || 'Valued Customer'}*,\n\nThank you for choosing *Karajgikar Jewellers*!\n\n💎 *Tax Invoice:* #${billNumber}\n📅 *Date:* ${billDate}\n💰 *Net Amount:* ₹${totalAmount.toLocaleString('en-IN')}\n💳 *Payment Mode:* ${purchase.paymentMode || 'Cash'}\n\nWe look forward to serving you again!\n_Karajgikar Jewellers, Solapur (ESTD. 1958)_\n274, East Mangalwar Peth, Saraf Bazar, Solapur`
    );
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
  };

  return (
    <div className="purchase-detail-page" style={{ paddingBottom: '50px' }}>
      {/* Top Navigation & Breadcrumbs Bar */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '12px',
          padding: '12px 0 20px 0',
          borderBottom: '1px solid var(--border-color)',
          marginBottom: '24px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <button
            type="button"
            className="btn-dark-back"
            onClick={onBack}
            title={isStandalonePage ? "Close window and return to CRM (or press ESC)" : "Return to Purchases Table (or press ESC)"}
          >
            <ArrowLeft size={16} color="var(--color-gold)" />
            <span>{isStandalonePage ? "Close Page" : "Back to Purchases"}</span>
            <kbd style={{ fontSize: '0.65rem', padding: '1px 5px', borderRadius: '4px', background: '#27272A', color: '#A1A1AA', border: '1px solid #3F3F46', marginLeft: '4px' }}>ESC</kbd>
          </button>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--color-cream)', fontFamily: 'var(--font-heading)' }}>
                Tax Invoice #{billNumber}
              </h2>
              <span className="badge badge-success" style={{ fontSize: '0.74rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                <ShieldCheck size={12} /> Tally Prime Verified
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Sales Voucher &bull; Billed on {billDate} &bull; Mode: <strong>{purchase.paymentMode || 'CASH'}</strong>
            </div>
          </div>
        </div>

        {/* Action Controls & Mode Switcher */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          <div
            style={{
              background: 'var(--bg-secondary)',
              border: '1px solid var(--border-color)',
              borderRadius: '8px',
              padding: '4px',
              display: 'inline-flex'
            }}
          >
            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'modern' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setViewMode('modern')}
              style={{ padding: '6px 14px', fontSize: '0.82rem', borderRadius: '6px' }}
            >
              <Sparkles size={14} /> Modern Details Page
            </button>
            <button
              type="button"
              className={`btn btn-sm ${viewMode === 'print' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setViewMode('print')}
              style={{ padding: '6px 14px', fontSize: '0.82rem', borderRadius: '6px' }}
            >
              <Printer size={14} /> Official Tax Invoice (A4)
            </button>
          </div>

          <button
            className="btn btn-secondary"
            onClick={handleSendWhatsApp}
            style={{
              color: '#25D366',
              borderColor: '#25D366',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.82rem',
              padding: '8px 14px'
            }}
            title="Share bill summary with customer via WhatsApp"
          >
            <MessageCircle size={15} /> WhatsApp
          </button>

          <button
            className="btn btn-secondary"
            onClick={handleSendInvoiceSMS}
            disabled={sendingSms}
            style={{
              color: 'var(--color-gold)',
              borderColor: 'var(--color-gold)',
              fontWeight: 600,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.82rem',
              padding: '8px 14px'
            }}
            title="Send official DLT Thank You SMS via Fast2SMS Header AX-KARJEW-S (₹0.25)"
          >
            <Send size={15} /> {sendingSms ? 'Sending...' : (smsAlreadySent ? 'Resend DLT SMS' : 'Send DLT SMS')}
          </button>

          {!isStandalonePage && (
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                const bId = purchase.invoiceNo || purchase.id;
                window.open(`/?bill=${encodeURIComponent(bId)}`, '_blank', 'width=1150,height=900');
              }}
              style={{
                color: 'var(--color-cream)',
                borderColor: 'var(--border-color)',
                fontWeight: 600,
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.82rem',
                padding: '8px 14px'
              }}
              title="Open this bill in a different page / separate window"
            >
              <ExternalLink size={14} /> Open in New Page ↗
            </button>
          )}

          <button
            className="btn btn-primary"
            onClick={handlePrint}
            style={{
              fontWeight: 700,
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              fontSize: '0.82rem',
              padding: '8px 16px'
            }}
          >
            <Printer size={15} /> Print Invoice
          </button>
        </div>
      </div>

      {viewMode === 'modern' ? (
        /* =====================================================================
           VIEW 1: LUXURY MODERN DIGITAL BILL & JEWELLERY BREAKDOWN PAGE
           ===================================================================== */
        <div>
          {/* Top KPI Cards */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
            <div
              className="card"
              style={{
                padding: '20px',
                background: 'linear-gradient(135deg, rgba(212,175,55,0.12) 0%, var(--bg-card) 100%)',
                borderColor: 'var(--color-gold)',
                boxShadow: '0 8px 24px rgba(0,0,0,0.2)'
              }}
            >
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
                Grand Net Total
              </span>
              <div style={{ fontSize: '2.1rem', fontWeight: 800, color: 'var(--color-gold)', margin: '6px 0', fontFamily: 'var(--font-heading)' }}>
                ₹{totalAmount.toLocaleString('en-IN')}
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '5px', fontWeight: 600 }}>
                <CheckCircle2 size={13} /> Fully Settled & Recorded
              </span>
            </div>

            <div className="card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
                Taxable Subtotal
              </span>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--text-main)', margin: '6px 0' }}>
                ₹{taxableAmount.toLocaleString('en-IN')}
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                GST 3%: ₹{gstAmount.toLocaleString('en-IN')} (CGST 1.5% + SGST 1.5%)
              </span>
            </div>

            <div className="card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
                Payment Mode & Voucher
              </span>
              <div style={{ fontSize: '1.6rem', fontWeight: 700, color: 'var(--color-cream)', margin: '6px 0' }}>
                {purchase.paymentMode || 'CASH'}
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Voucher Type: {purchase.voucherType || 'Sales'}
              </span>
            </div>

            <div className="card" style={{ padding: '20px' }}>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
                Official Fast2SMS DLT Status
              </span>
              <div
                style={{
                  fontSize: '1.1rem',
                  fontWeight: 700,
                  color: smsAlreadySent ? 'var(--color-success)' : 'var(--color-gold)',
                  margin: '8px 0',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px'
                }}
              >
                {smsAlreadySent ? <CheckCircle2 size={18} /> : <Clock size={18} />}
                {smsAlreadySent ? 'Delivered to Customer' : 'Ready to Dispatch'}
              </div>
              <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                Header: AX-KARJEW-S &bull; ₹0.25 / SMS
              </span>
            </div>
          </div>

          {/* Main Content Layout: 2-Column Grid */}
          <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 2fr) minmax(320px, 1fr)', gap: '24px', alignItems: 'start' }}>
            {/* Left Column: Jewellery Table & Tax Summary */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Jewellery Breakdown Card */}
              <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
                <div
                  style={{
                    padding: '16px 20px',
                    background: 'var(--bg-secondary)',
                    borderBottom: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center'
                  }}
                >
                  <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--color-gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Sparkles size={17} /> Itemized Jewellery Breakdown
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                    Total Items: {purchase.items && purchase.items.length > 0 ? purchase.items.length : 1}
                  </span>
                </div>

                <div className="table-container" style={{ margin: 0 }}>
                  <table className="crm-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Jewellery Description</th>
                        <th>Metal / Purity</th>
                        <th style={{ textAlign: 'right' }}>Net Wt (g)</th>
                        <th style={{ textAlign: 'right' }}>Rate (₹/g)</th>
                        <th style={{ textAlign: 'right' }}>Making Charges</th>
                        <th style={{ textAlign: 'right' }}>Item Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchase.items && purchase.items.length > 0 ? (
                        purchase.items.map((it, idx) => {
                          const itemTotal = it.itemTotal || ((Number(it.netWeight || 0) * Number(it.rate || 0)) + Number(it.makingCharges || 0)) || Number(purchase.amount || 0);
                          return (
                            <tr key={idx}>
                              <td style={{ color: 'var(--text-muted)', fontSize: '0.85rem' }}>{idx + 1}</td>
                              <td>
                                <strong style={{ color: 'var(--color-cream)', fontSize: '0.92rem' }}>
                                  {it.name || 'Gold Ornament'}
                                </strong>
                                {it.purity && (
                                  <div style={{ fontSize: '0.75rem', color: 'var(--color-gold)', marginTop: '2px' }}>
                                    Purity: {it.purity} (916 BIS Hallmark)
                                  </div>
                                )}
                              </td>
                              <td>
                                <span className="badge badge-gold" style={{ fontSize: '0.72rem' }}>
                                  {it.category || 'Gold'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                                {Number(it.netWeight || it.grossWeight || 0).toFixed(3)} g
                              </td>
                              <td style={{ textAlign: 'right', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                                ₹{Number(it.rate || 0).toLocaleString('en-IN')}
                              </td>
                              <td style={{ textAlign: 'right', color: 'var(--text-secondary)', fontFamily: 'var(--font-mono)' }}>
                                ₹{Number(it.makingCharges || 0).toLocaleString('en-IN')}
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-gold)', fontSize: '0.98rem', fontFamily: 'var(--font-mono)' }}>
                                ₹{itemTotal.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td>1</td>
                          <td>
                            <strong style={{ color: 'var(--color-cream)', fontSize: '0.92rem' }}>
                              {purchase.productName || 'Jewellery Purchase'}
                            </strong>
                            {purchase.notes && (
                              <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                                {purchase.notes}
                              </div>
                            )}
                          </td>
                          <td>
                            <span className="badge badge-gold" style={{ fontSize: '0.72rem' }}>
                              {purchase.category || 'Gold'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600, fontFamily: 'var(--font-mono)' }}>
                            {Number(purchase.weight || 0).toFixed(3)} g
                          </td>
                          <td style={{ textAlign: 'right' }}>-</td>
                          <td style={{ textAlign: 'right' }}>-</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-gold)', fontSize: '0.98rem', fontFamily: 'var(--font-mono)' }}>
                            ₹{totalAmount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>

                {/* Subtotals Footer Bar inside Jewellery Table */}
                <div
                  style={{
                    padding: '16px 20px',
                    background: 'var(--bg-secondary)',
                    borderTop: '1px solid var(--border-color)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    flexWrap: 'wrap',
                    gap: '12px'
                  }}
                >
                  <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
                    All gold items certified with standard 100% BIS 916 Hallmark guarantee.
                  </div>
                  <div style={{ display: 'flex', gap: '20px', alignItems: 'center' }}>
                    <div style={{ fontSize: '0.86rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>Taxable Value: </span>
                      <strong style={{ color: 'var(--text-main)' }}>₹{taxableAmount.toLocaleString('en-IN')}</strong>
                    </div>
                    <div style={{ fontSize: '0.86rem' }}>
                      <span style={{ color: 'var(--text-muted)' }}>GST (3%): </span>
                      <strong style={{ color: 'var(--color-gold)' }}>+₹{gstAmount.toLocaleString('en-IN')}</strong>
                    </div>
                    <div style={{ fontSize: '1.05rem', fontWeight: 800, color: 'var(--color-cream)' }}>
                      Total: ₹{totalAmount.toLocaleString('en-IN')}
                    </div>
                  </div>
                </div>
              </div>

              {/* Tally Narration & Accounting Audit Details */}
              <div className="card" style={{ padding: '20px' }}>
                <h4 style={{ margin: '0 0 12px 0', fontSize: '0.95rem', color: 'var(--color-gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <FileText size={16} /> Tally Prime Accounting Details
                </h4>

                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px', fontSize: '0.84rem' }}>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                      Voucher Number
                    </span>
                    <strong style={{ color: 'var(--color-cream)', fontFamily: 'var(--font-mono)' }}>
                      {billNumber}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                      Voucher Type
                    </span>
                    <strong style={{ color: 'var(--text-main)' }}>
                      {purchase.voucherType || 'Sales'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                      Debit / Payment Ledger
                    </span>
                    <strong style={{ color: 'var(--text-main)' }}>
                      {purchase.paymentMode || 'Cash'}
                    </strong>
                  </div>
                  <div>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase' }}>
                      Party / Credit Ledger
                    </span>
                    <strong style={{ color: 'var(--text-main)' }}>
                      {purchase.customerName || 'Cash Sales'}
                    </strong>
                  </div>
                </div>

                {purchase.narration && (
                  <div style={{ marginTop: '14px', paddingTop: '12px', borderTop: '1px solid var(--border-color-subtle)' }}>
                    <span style={{ color: 'var(--text-muted)', display: 'block', fontSize: '0.75rem', textTransform: 'uppercase', marginBottom: '4px' }}>
                      Voucher Narration:
                    </span>
                    <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '6px', fontSize: '0.84rem', color: 'var(--text-secondary)', fontStyle: 'italic', border: '1px solid var(--border-color-subtle)' }}>
                      "{purchase.narration}"
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Customer Profile & Communications */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              {/* Customer Profile Card */}
              <div className="card" style={{ padding: '22px', border: '1px solid var(--border-color)' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '16px' }}>
                  <h4 style={{ margin: 0, fontSize: '0.95rem', color: 'var(--color-gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <User size={16} /> Customer Profile
                  </h4>
                  {(customer?.id || purchase.customerId) && (
                    <button
                      className="btn btn-secondary btn-sm"
                      onClick={() => setActiveCustomerProfileId(customer?.id || purchase.customerId)}
                      style={{ fontSize: '0.75rem', padding: '4px 10px', color: 'var(--color-gold)', borderColor: 'var(--color-gold)' }}
                      title="Open full customer profile drawer"
                    >
                      <Edit3 size={12} /> Edit
                    </button>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '18px' }}>
                  <div
                    style={{
                      width: '52px',
                      height: '52px',
                      borderRadius: '50%',
                      background: 'linear-gradient(135deg, var(--color-gold) 0%, #aa820a 100%)',
                      color: '#1a1005',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontWeight: 800,
                      fontSize: '1.3rem',
                      flexShrink: 0
                    }}
                  >
                    {(purchase.customerName || 'C').charAt(0).toUpperCase()}
                  </div>
                  <div>
                    <h3 style={{ margin: 0, fontSize: '1.15rem', color: 'var(--color-cream)', fontWeight: 700 }}>
                      {purchase.customerName || 'Walk-in Customer'}
                    </h3>
                    <div style={{ fontSize: '0.76rem', color: 'var(--text-muted)', marginTop: '2px' }}>
                      {customer?.category || 'Regular Customer'} &bull; {customer?.tier || 'General VIP'}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '10px', fontSize: '0.85rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-main)' }}>
                    <Phone size={15} color="var(--color-gold)" />
                    {cleanMob ? (
                      <span style={{ fontWeight: 600, color: 'var(--color-gold)', fontFamily: 'var(--font-mono)' }}>
                        +91 {cleanMob}
                      </span>
                    ) : (
                      <span style={{ color: 'var(--color-danger)' }}>No phone number on record</span>
                    )}
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', color: 'var(--text-muted)' }}>
                    <MapPin size={15} />
                    <span>{purchase.customerCity || customer?.city || 'Solapur'} {customer?.village ? `(${customer.village})` : ''}</span>
                  </div>

                  {/* Celebrations: DOB & Anniversary */}
                  <div
                    style={{
                      background: 'var(--bg-secondary)',
                      borderRadius: '8px',
                      padding: '12px',
                      marginTop: '8px',
                      border: '1px solid var(--border-color-subtle)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: customer?.dateOfBirth ? 'var(--color-gold)' : 'var(--text-muted)', marginBottom: '8px' }}>
                      <Cake size={15} />
                      <div>
                        <strong style={{ fontSize: '0.78rem' }}>Date of Birth: </strong>
                        <span style={{ fontWeight: 600 }}>{customer?.dateOfBirth || 'Not entered'}</span>
                      </div>
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: customer?.anniversaryDate ? '#f43f5e' : 'var(--text-muted)' }}>
                      <Heart size={15} />
                      <div>
                        <strong style={{ fontSize: '0.78rem' }}>Anniversary: </strong>
                        <span style={{ fontWeight: 600 }}>{customer?.anniversaryDate || 'Not entered'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Airtel DLT Fast2SMS Card */}
              <div className="card" style={{ padding: '20px', border: '1px solid var(--border-color)' }}>
                <h4 style={{ margin: '0 0 10px 0', fontSize: '0.95rem', color: 'var(--color-gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShieldCheck size={16} /> Official Airtel DLT Thank You SMS
                </h4>
                <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)', margin: '0 0 12px 0' }}>
                  Registered Template: <code>1077379820060728135</code> (Header: AX-KARJEW-S &bull; ₹0.25).
                </p>

                <div style={{ background: 'var(--bg-secondary)', padding: '12px', borderRadius: '8px', fontSize: '0.8rem', color: 'var(--text-secondary)', lineHeight: '1.45', marginBottom: '14px', border: '1px solid var(--border-color-subtle)' }}>
                  "Dear {purchase.customerName || 'Valued Customer'}, thank you for shopping with Karajgikar Jewellers! We look forward to serving you again. Visit us soon! - Karajgikar Jewellers, Solapur"
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleSendInvoiceSMS}
                  disabled={sendingSms || !cleanMob}
                  style={{ width: '100%', justifyContent: 'center', padding: '10px' }}
                >
                  <Send size={15} /> {sendingSms ? 'Dispatching SMS...' : (smsAlreadySent ? 'Resend DLT Thank You SMS' : 'Dispatch DLT Thank You SMS (₹0.25)')}
                </button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* =====================================================================
           VIEW 2: OFFICIAL PRINTABLE TAX INVOICE (A4 SHEET)
           ===================================================================== */
        <div style={{ background: '#FFFFFF', color: '#1A1A1A', padding: '36px', borderRadius: '12px', boxShadow: '0 8px 30px rgba(0,0,0,0.3)', maxWidth: '900px', margin: '0 auto' }}>
          <div className="invoice-paper">
            {/* Header / Brand */}
            <div className="invoice-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', borderBottom: '2px solid #9B7812', paddingBottom: '16px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <img
                  src="/assets/logo.png"
                  alt="Karajgikar Jewellers"
                  style={{
                    width: '64px',
                    height: '64px',
                    borderRadius: '50%',
                    objectFit: 'cover',
                    border: '1px solid #CCC',
                    flexShrink: 0
                  }}
                />
                <div>
                  <h1 className="invoice-title" style={{ margin: 0, color: '#9B7812', fontSize: '1.75rem', fontFamily: '"Cinzel", serif', fontWeight: 800 }}>
                    KARAJGIKAR JEWELLERS
                  </h1>
                  <p style={{ fontSize: '0.78rem', letterSpacing: '2px', fontWeight: 700, color: '#666', textTransform: 'uppercase', margin: '2px 0' }}>
                    ESTD. 1958 &bull; SOLAPUR &bull; 100% BIS HALLMARK JEWELLERY
                  </p>
                  <p style={{ fontSize: '0.82rem', color: '#555', margin: '4px 0 0' }}>
                    274, East Mangalwar Peth, Warad Complex, Saraf Bazar, Solapur - 413002<br />
                    Phone: +91 98220 12345 &bull; GSTIN: 27AAAAA0000A1Z5
                  </p>
                </div>
              </div>

              <div style={{ textAlign: 'right' }}>
                <h2 style={{ fontSize: '1.4rem', color: '#9B7812', fontFamily: '"Cinzel", serif', fontWeight: 800, margin: 0 }}>
                  TAX INVOICE
                </h2>
                <p style={{ fontSize: '0.88rem', fontWeight: 700, margin: '4px 0 2px' }}>
                  Invoice No: <span style={{ fontFamily: 'monospace', color: '#111' }}>{billNumber}</span>
                </p>
                <p style={{ fontSize: '0.82rem', color: '#666', margin: '2px 0' }}>
                  Date: <strong>{billDate}</strong>
                </p>
                <p style={{ fontSize: '0.82rem', color: '#666', margin: '2px 0' }}>
                  Payment Mode: <strong>{purchase.paymentMode || 'CASH'}</strong>
                </p>
              </div>
            </div>

            {/* Billed To Customer */}
            <div style={{ background: '#FAF8F3', border: '1px solid #EAE3D2', borderRadius: '6px', padding: '14px 18px', margin: '20px 0' }}>
              <span style={{ fontSize: '0.74rem', color: '#888', fontWeight: 700, textTransform: 'uppercase', display: 'block' }}>
                Billed To:
              </span>
              <strong style={{ fontSize: '1.1rem', color: '#1A1A1A' }}>
                {purchase.customerName || 'Valued Customer'}
              </strong>
              {cleanMob && (
                <div style={{ fontSize: '0.84rem', color: '#555', marginTop: '2px' }}>
                  Contact: +91 {cleanMob}
                </div>
              )}
              {purchase.customerAddress && (
                <div style={{ fontSize: '0.82rem', color: '#666' }}>
                  {purchase.customerAddress}
                </div>
              )}
            </div>

            {/* Itemized Table */}
            <table className="invoice-table" style={{ width: '100%', borderCollapse: 'collapse', margin: '20px 0' }}>
              <thead>
                <tr style={{ background: '#F5EEDB', borderBottom: '2px solid #9B7812', textAlign: 'left' }}>
                  <th style={{ padding: '8px 10px' }}>#</th>
                  <th style={{ padding: '8px 10px' }}>Description of Jewellery</th>
                  <th style={{ padding: '8px 10px' }}>Metal / Karat</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Net Wt (g)</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Rate (₹/g)</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Making (₹)</th>
                  <th style={{ padding: '8px 10px', textAlign: 'right' }}>Amount (₹)</th>
                </tr>
              </thead>
              <tbody>
                {purchase.items && purchase.items.length > 0 ? (
                  purchase.items.map((item, idx) => {
                    const itemTotal = item.itemTotal || ((Number(item.netWeight || 0) * Number(item.rate || 0)) + Number(item.makingCharges || 0)) || Number(purchase.amount || 0);
                    return (
                      <tr key={idx} style={{ borderBottom: '1px solid #EEE' }}>
                        <td style={{ padding: '10px' }}>{idx + 1}</td>
                        <td style={{ padding: '10px' }}><strong>{item.name || 'Jewelry Item'}</strong></td>
                        <td style={{ padding: '10px' }}>{item.category || 'GOLD 916'}</td>
                        <td style={{ padding: '10px', textAlign: 'right', fontFamily: 'monospace' }}>{Number(item.netWeight || 0).toFixed(3)}</td>
                        <td style={{ padding: '10px', textAlign: 'right', fontFamily: 'monospace' }}>₹{Number(item.rate || 0).toLocaleString('en-IN')}</td>
                        <td style={{ padding: '10px', textAlign: 'right', fontFamily: 'monospace' }}>₹{Number(item.makingCharges || 0).toLocaleString('en-IN')}</td>
                        <td style={{ padding: '10px', textAlign: 'right', fontWeight: 700, fontFamily: 'monospace' }}>₹{itemTotal.toLocaleString('en-IN')}</td>
                      </tr>
                    );
                  })
                ) : (
                  <tr style={{ borderBottom: '1px solid #EEE' }}>
                    <td style={{ padding: '10px' }}>1</td>
                    <td style={{ padding: '10px' }}><strong>{purchase.productName || 'Jewelry Purchase'}</strong></td>
                    <td style={{ padding: '10px' }}>{purchase.category || 'Gold'}</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>-</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>-</td>
                    <td style={{ padding: '10px', textAlign: 'right' }}>-</td>
                    <td style={{ padding: '10px', textAlign: 'right', fontWeight: 700 }}>₹{totalAmount.toLocaleString('en-IN')}</td>
                  </tr>
                )}
              </tbody>
            </table>

            {/* Totals Breakdown */}
            <div className="invoice-totals" style={{ marginTop: '24px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
              <div style={{ width: '300px', display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: '#555', padding: '3px 0' }}>
                <span>Taxable Subtotal:</span>
                <span style={{ fontFamily: 'monospace' }}>₹{taxableAmount.toLocaleString('en-IN')}</span>
              </div>

              <div style={{ width: '300px', display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: '#9B7812', padding: '3px 0' }}>
                <span>CGST (1.5%):</span>
                <span style={{ fontFamily: 'monospace' }}>+₹{Math.round(gstAmount / 2).toLocaleString('en-IN')}</span>
              </div>

              <div style={{ width: '300px', display: 'flex', justifyContent: 'space-between', fontSize: '0.88rem', color: '#9B7812', padding: '3px 0' }}>
                <span>SGST (1.5%):</span>
                <span style={{ fontFamily: 'monospace' }}>+₹{Math.round(gstAmount / 2).toLocaleString('en-IN')}</span>
              </div>

              <div
                style={{
                  width: '300px',
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '1.25rem',
                  fontWeight: 800,
                  color: '#9B7812',
                  borderTop: '2px solid #9B7812',
                  paddingTop: '8px',
                  marginTop: '6px'
                }}
              >
                <span>Grand Total:</span>
                <span style={{ fontFamily: 'monospace' }}>₹{totalAmount.toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Terms and Signatures */}
            <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '40px', paddingTop: '20px', borderTop: '1px dashed #DDD', fontSize: '0.8rem', color: '#666' }}>
              <div>
                <strong>Terms & Conditions:</strong>
                <ol style={{ paddingLeft: '16px', marginTop: '4px', lineHeight: '1.4' }}>
                  <li>All gold ornaments guaranteed 916 (22K) BIS Hallmark purity.</li>
                  <li>Exchange value calculated as per prevailing daily market metal rates.</li>
                  <li>Subject to Solapur jurisdiction only.</li>
                </ol>
              </div>

              <div style={{ textAlign: 'center', minWidth: '200px' }}>
                <div style={{ height: '50px' }}></div>
                <div style={{ borderTop: '1px solid #333', paddingTop: '4px', fontWeight: 700, color: '#111' }}>
                  Authorized Signatory<br />
                  <span style={{ fontSize: '0.72rem', color: '#777', fontWeight: 400 }}>For Karajgikar Jewellers, Solapur</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
