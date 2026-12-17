/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - LUXURY BILL & TAX INVOICE VIEW (InvoiceModal.jsx)
   Provides both Modern Digital CRM View and Printable Tax Invoice
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import {
  X,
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
  Receipt
} from 'lucide-react';
import { sendThankYouSMS, hasBillSMSSent } from '../../services/campaignService.js';
import { getCustomerById, getAllCustomers } from '../../services/customerService.js';
import { useCRM } from '../../context/CRMContext.jsx';

export default function InvoiceModal({ purchase, onClose }) {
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
    <div className="modal-overlay" onClick={onClose} style={{ zIndex: 1100 }}>
      <div
        className="modal-dialog modal-lg"
        onClick={(e) => e.stopPropagation()}
        style={{
          background: viewMode === 'modern' ? 'var(--bg-card)' : '#FFFFFF',
          color: viewMode === 'modern' ? 'var(--text-main)' : '#1A1A1A',
          maxWidth: '920px',
          width: '95%',
          maxHeight: '92vh',
          display: 'flex',
          flexDirection: 'column',
          boxShadow: '0 25px 60px rgba(0,0,0,0.45)',
          border: '1px solid var(--border-color)',
          borderRadius: '14px',
          overflow: 'hidden'
        }}
      >
        {/* Header Strip & View Mode Switcher */}
        <div
          className="modal-header no-print"
          style={{
            background: 'linear-gradient(135deg, rgba(212,175,55,0.12) 0%, rgba(20,20,20,0.85) 100%)',
            borderBottom: '1px solid var(--border-color)',
            padding: '14px 22px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            flexWrap: 'wrap',
            gap: '12px'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <div
              style={{
                width: '38px',
                height: '38px',
                borderRadius: '50%',
                background: 'var(--color-gold)',
                color: '#1a1005',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 800,
                fontSize: '1rem',
                boxShadow: '0 0 12px rgba(212,175,55,0.4)'
              }}
            >
              <Receipt size={20} />
            </div>
            <div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <h3 style={{ margin: 0, fontSize: '1.2rem', color: 'var(--color-gold)', fontFamily: 'var(--font-heading)' }}>
                  Bill #{billNumber}
                </h3>
                <span className="badge badge-success" style={{ fontSize: '0.72rem', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                  <ShieldCheck size={12} /> Tally Prime Synced
                </span>
              </div>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                Recorded on {billDate} &bull; Mode: {purchase.paymentMode || 'CASH'}
              </span>
            </div>
          </div>

          {/* Toggle Modes: Modern CRM vs. Print Invoice */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <div
              style={{
                background: 'var(--bg-secondary)',
                border: '1px solid var(--border-color)',
                borderRadius: '8px',
                padding: '3px',
                display: 'inline-flex'
              }}
            >
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'modern' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setViewMode('modern')}
                style={{ padding: '4px 12px', fontSize: '0.78rem', borderRadius: '6px' }}
              >
                <Sparkles size={13} /> Digital Details
              </button>
              <button
                type="button"
                className={`btn btn-sm ${viewMode === 'print' ? 'btn-primary' : 'btn-secondary'}`}
                onClick={() => setViewMode('print')}
                style={{ padding: '4px 12px', fontSize: '0.78rem', borderRadius: '6px' }}
              >
                <Printer size={13} /> Tax Invoice
              </button>
            </div>

            <button
              className="btn btn-secondary btn-icon"
              onClick={onClose}
              style={{ width: '32px', height: '32px' }}
              title="Close"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="modal-body" style={{ padding: viewMode === 'modern' ? '22px' : '0', overflowY: 'auto', flex: 1 }}>
          {viewMode === 'modern' ? (
            /* =================================================================
               VIEW 1: MODERN LUXURY DIGITAL BILL & CUSTOMER INTELLIGENCE VIEW
               ================================================================= */
            <div>
              {/* Top Metric Cards */}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '14px', marginBottom: '20px' }}>
                <div className="card" style={{ padding: '16px', background: 'linear-gradient(135deg, rgba(212,175,55,0.1) 0%, var(--bg-card) 100%)', borderColor: 'var(--color-gold)' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Net Grand Total
                  </span>
                  <div style={{ fontSize: '1.8rem', fontWeight: 800, color: 'var(--color-gold)', margin: '4px 0', fontFamily: 'var(--font-heading)' }}>
                    ₹{totalAmount.toLocaleString('en-IN')}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '4px' }}>
                    <CheckCircle2 size={12} /> Complete & Settled
                  </span>
                </div>

                <div className="card" style={{ padding: '16px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Taxable Subtotal
                  </span>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--text-main)', margin: '4px 0' }}>
                    ₹{taxableAmount.toLocaleString('en-IN')}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    GST 3%: ₹{gstAmount.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="card" style={{ padding: '16px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Payment Mode
                  </span>
                  <div style={{ fontSize: '1.4rem', fontWeight: 700, color: 'var(--color-cream)', margin: '4px 0' }}>
                    {purchase.paymentMode || 'CASH'}
                  </div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Voucher: {purchase.voucherType || 'Sales'}
                  </span>
                </div>

                <div className="card" style={{ padding: '16px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                    Customer SMS Status
                  </span>
                  <div style={{ fontSize: '1rem', fontWeight: 700, color: smsAlreadySent ? 'var(--color-success)' : 'var(--color-warning)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '6px' }}>
                    {smsAlreadySent ? <CheckCircle2 size={16} /> : <Clock size={16} />}
                    {smsAlreadySent ? 'Delivered via DLT' : 'Pending SMS'}
                  </div>
                  <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>
                    Header: AX-KARJEW-S (₹0.25)
                  </span>
                </div>
              </div>

              {/* Customer Profile & Celebration Intelligence Box */}
              <div
                className="card"
                style={{
                  padding: '18px',
                  marginBottom: '20px',
                  border: '1px solid var(--border-color)',
                  background: 'var(--bg-secondary)',
                  borderRadius: '10px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <div
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '50%',
                        background: 'linear-gradient(135deg, var(--color-gold) 0%, #aa820a 100%)',
                        color: '#1a1005',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontWeight: 700,
                        fontSize: '1.2rem',
                        flexShrink: 0
                      }}
                    >
                      {(purchase.customerName || 'C').charAt(0).toUpperCase()}
                    </div>
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <h4 style={{ margin: 0, fontSize: '1.1rem', color: 'var(--text-main)', fontWeight: 700 }}>
                          {purchase.customerName || 'Walk-in Customer'}
                        </h4>
                        <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                          {customer?.category || 'Valued Customer'}
                        </span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginTop: '4px', fontSize: '0.82rem', color: 'var(--text-muted)', flexWrap: 'wrap' }}>
                        {cleanMob ? (
                          <span style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--color-gold)', fontWeight: 600 }}>
                            <Phone size={13} /> +91 {cleanMob}
                          </span>
                        ) : (
                          <span style={{ color: 'var(--color-danger)' }}>No phone number on bill</span>
                        )}
                        <span style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                          <MapPin size={13} /> {purchase.customerCity || customer?.city || 'Solapur'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Customer Celebrations & Quick Edit Action */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
                    <div style={{ background: 'var(--bg-card)', padding: '8px 12px', borderRadius: '8px', border: '1px solid var(--border-color)', fontSize: '0.78rem' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: customer?.dateOfBirth ? 'var(--color-gold)' : 'var(--text-muted)' }}>
                        <Cake size={13} />
                        <strong>DOB:</strong> {customer?.dateOfBirth ? customer.dateOfBirth : 'Not entered'}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '6px', color: customer?.anniversaryDate ? '#f43f5e' : 'var(--text-muted)', marginTop: '3px' }}>
                        <Heart size={13} />
                        <strong>Anniversary:</strong> {customer?.anniversaryDate ? customer.anniversaryDate : 'Not entered'}
                      </div>
                    </div>

                    {(customer?.id || purchase.customerId) && (
                      <button
                        className="btn btn-secondary btn-sm"
                        onClick={() => {
                          onClose();
                          setActiveCustomerProfileId(customer?.id || purchase.customerId);
                        }}
                        style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', padding: '7px 10px', border: '1px solid var(--color-gold)', color: 'var(--color-gold)' }}
                        title="Open customer profile to enter Date of Birth / Anniversary for automated Fast2SMS wishes"
                      >
                        <Edit3 size={13} /> Edit Customer
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Detailed Jewellery Items Table */}
              <div className="card" style={{ padding: 0, marginBottom: '20px', overflow: 'hidden' }}>
                <div style={{ padding: '14px 18px', background: 'var(--bg-secondary)', borderBottom: '1px solid var(--border-color)', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <h4 style={{ margin: 0, fontSize: '0.92rem', color: 'var(--color-gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <Sparkles size={15} /> Itemized Jewellery Breakdown
                  </h4>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    Total Items: {purchase.items && purchase.items.length > 0 ? purchase.items.length : 1}
                  </span>
                </div>

                <div className="table-container" style={{ margin: 0 }}>
                  <table className="crm-table">
                    <thead>
                      <tr>
                        <th>#</th>
                        <th>Jewellery Description</th>
                        <th>Category</th>
                        <th style={{ textAlign: 'right' }}>Net Wt (g)</th>
                        <th style={{ textAlign: 'right' }}>Rate (₹/g)</th>
                        <th style={{ textAlign: 'right' }}>Making (₹)</th>
                        <th style={{ textAlign: 'right' }}>Item Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {purchase.items && purchase.items.length > 0 ? (
                        purchase.items.map((it, idx) => {
                          const itemTotal = it.itemTotal || ((Number(it.netWeight || 0) * Number(it.rate || 0)) + Number(it.makingCharges || 0)) || Number(purchase.amount || 0);
                          return (
                            <tr key={idx}>
                              <td style={{ color: 'var(--text-muted)', fontSize: '0.8rem' }}>{idx + 1}</td>
                              <td>
                                <strong style={{ color: 'var(--text-main)' }}>{it.name || 'Gold Ornament'}</strong>
                                {it.purity && (
                                  <div style={{ fontSize: '0.72rem', color: 'var(--color-gold)' }}>Purity: {it.purity} (916 Hallmark)</div>
                                )}
                              </td>
                              <td>
                                <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                                  {it.category || 'Gold'}
                                </span>
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 600 }}>
                                {Number(it.netWeight || it.grossWeight || 0).toFixed(3)} g
                              </td>
                              <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                                ₹{Number(it.rate || 0).toLocaleString('en-IN')}
                              </td>
                              <td style={{ textAlign: 'right', color: 'var(--text-secondary)' }}>
                                ₹{Number(it.makingCharges || 0).toLocaleString('en-IN')}
                              </td>
                              <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-cream)' }}>
                                ₹{itemTotal.toLocaleString('en-IN')}
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td>1</td>
                          <td>
                            <strong style={{ color: 'var(--text-main)' }}>{purchase.productName || 'Jewellery Purchase'}</strong>
                            {purchase.notes && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{purchase.notes}</div>}
                          </td>
                          <td>
                            <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                              {purchase.category || 'Gold'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 600 }}>
                            {Number(purchase.weight || 0).toFixed(3)} g
                          </td>
                          <td style={{ textAlign: 'right' }}>-</td>
                          <td style={{ textAlign: 'right' }}>-</td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-cream)' }}>
                            ₹{totalAmount.toLocaleString('en-IN')}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Tally Narration / Remarks Card */}
              {purchase.narration && (
                <div style={{ background: 'var(--bg-secondary)', border: '1px solid var(--border-color)', borderRadius: '8px', padding: '12px 16px', marginBottom: '20px' }}>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', fontWeight: 600, textTransform: 'uppercase' }}>
                    Tally Narration & Notes:
                  </span>
                  <p style={{ margin: '4px 0 0', fontSize: '0.84rem', color: 'var(--text-secondary)', fontStyle: 'italic' }}>
                    "{purchase.narration}"
                  </p>
                </div>
              )}
            </div>
          ) : (
            /* =================================================================
               VIEW 2: PRINTABLE OFFICIAL TAX INVOICE (A4 SHEET)
               ================================================================= */
            <div style={{ background: '#FFFFFF', color: '#1A1A1A', padding: '36px' }}>
              <div className="invoice-paper">
                {/* Header / Brand */}
                <div className="invoice-header">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
                    <img
                      src="/assets/logo.png"
                      alt="Karajgikar Jewellers"
                      style={{
                        width: '56px',
                        height: '56px',
                        borderRadius: '50%',
                        objectFit: 'cover',
                        objectPosition: 'center',
                        border: '1px solid #CCC',
                        flexShrink: 0
                      }}
                    />
                    <div>
                      <h1 className="invoice-title" style={{ margin: 0, color: '#9B7812', fontSize: '1.6rem' }}>
                        KARAJGIKAR JEWELLERS
                      </h1>
                      <p style={{ fontSize: '0.8rem', letterSpacing: '2px', fontWeight: 600, color: '#777', textTransform: 'uppercase', margin: '2px 0' }}>
                        ESTD. 1958 • SOLAPUR • 100% BIS HALLMARK
                      </p>
                      <p style={{ fontSize: '0.82rem', color: '#555', marginTop: '4px', margin: 0 }}>
                        274, East mangalwar peth, warad complex, saraf bazar, solapur-413002<br />
                        Ph: +91 98220 12345 • GSTIN: 27AAAAA0000A1Z5
                      </p>
                    </div>
                  </div>

                  <div style={{ textAlign: 'right' }}>
                    <h2 style={{ fontSize: '1.3rem', color: '#9B7812', fontFamily: '"Cinzel", serif', fontWeight: 700, margin: 0 }}>
                      TAX INVOICE
                    </h2>
                    <p style={{ fontSize: '0.85rem', fontWeight: 600, marginTop: '4px', margin: '2px 0' }}>
                      Invoice No: <span style={{ fontFamily: 'monospace' }}>{billNumber}</span>
                    </p>
                    <p style={{ fontSize: '0.82rem', color: '#666', margin: '2px 0' }}>
                      Date: {billDate}
                    </p>
                    <p style={{ fontSize: '0.82rem', color: '#666', margin: '2px 0' }}>
                      Mode: <strong>{purchase.paymentMode || 'CASH'}</strong>
                    </p>
                  </div>
                </div>

                {/* Billed To Customer */}
                <div style={{ background: '#FAF8F3', border: '1px solid #EAE3D2', borderRadius: '6px', padding: '12px 16px', margin: '20px 0' }}>
                  <span style={{ fontSize: '0.75rem', color: '#888', fontWeight: 600, textTransform: 'uppercase', display: 'block' }}>
                    Billed To:
                  </span>
                  <strong style={{ fontSize: '1.05rem', color: '#1A1A1A' }}>
                    {purchase.customerName || 'Valued Customer'}
                  </strong>
                  {cleanMob && (
                    <div style={{ fontSize: '0.82rem', color: '#555', marginTop: '2px' }}>
                      Contact: +91 {cleanMob}
                    </div>
                  )}
                  {purchase.customerAddress && (
                    <div style={{ fontSize: '0.8rem', color: '#666' }}>
                      {purchase.customerAddress}
                    </div>
                  )}
                </div>

                {/* Itemized Table */}
                <table className="invoice-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>Description of Jewellery</th>
                      <th>Metal / Karat</th>
                      <th style={{ textAlign: 'right' }}>Net Wt (g)</th>
                      <th style={{ textAlign: 'right' }}>Rate (₹/g)</th>
                      <th style={{ textAlign: 'right' }}>Making (₹)</th>
                      <th style={{ textAlign: 'right' }}>Amount (₹)</th>
                    </tr>
                  </thead>
                  <tbody>
                    {purchase.items && purchase.items.length > 0 ? (
                      purchase.items.map((item, idx) => {
                        const itemTotal = item.itemTotal || ((Number(item.netWeight || 0) * Number(item.rate || 0)) + Number(item.makingCharges || 0)) || Number(purchase.amount || 0);
                        return (
                          <tr key={idx}>
                            <td>{idx + 1}</td>
                            <td><strong>{item.name || 'Jewelry Item'}</strong></td>
                            <td>{item.category || 'GOLD 916'}</td>
                            <td style={{ textAlign: 'right' }}>{Number(item.netWeight || 0).toFixed(3)}</td>
                            <td style={{ textAlign: 'right' }}>₹{Number(item.rate || 0).toLocaleString('en-IN')}</td>
                            <td style={{ textAlign: 'right' }}>₹{Number(item.makingCharges || 0).toLocaleString('en-IN')}</td>
                            <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{itemTotal.toLocaleString('en-IN')}</td>
                          </tr>
                        );
                      })
                    ) : (
                      <tr>
                        <td>1</td>
                        <td><strong>{purchase.productName || 'Jewelry Purchase'}</strong></td>
                        <td>{purchase.category || 'Gold'}</td>
                        <td style={{ textAlign: 'right' }}>-</td>
                        <td style={{ textAlign: 'right' }}>-</td>
                        <td style={{ textAlign: 'right' }}>-</td>
                        <td style={{ textAlign: 'right', fontWeight: 600 }}>₹{totalAmount.toLocaleString('en-IN')}</td>
                      </tr>
                    )}
                  </tbody>
                </table>

                {/* Totals Breakdown */}
                <div className="invoice-totals" style={{ marginTop: '20px', display: 'flex', flexDirection: 'column', alignItems: 'flex-end' }}>
                  <div style={{ width: '280px', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#555' }}>
                    <span>Subtotal:</span>
                    <span>₹{taxableAmount.toLocaleString('en-IN')}</span>
                  </div>

                  <div style={{ width: '280px', display: 'flex', justifyContent: 'space-between', fontSize: '0.85rem', color: '#9B7812', margin: '4px 0' }}>
                    <span>GST (3%):</span>
                    <span>+₹{gstAmount.toLocaleString('en-IN')}</span>
                  </div>

                  <div
                    style={{
                      width: '280px',
                      display: 'flex',
                      justifyContent: 'space-between',
                      fontSize: '1.2rem',
                      fontWeight: 700,
                      color: '#9B7812',
                      borderTop: '2px solid #9B7812',
                      paddingTop: '6px',
                      marginTop: '4px'
                    }}
                  >
                    <span>Grand Total:</span>
                    <span>₹{totalAmount.toLocaleString('en-IN')}</span>
                  </div>
                </div>

                {/* Terms and Signatures */}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '40px', paddingTop: '20px', borderTop: '1px dashed #DDD', fontSize: '0.78rem', color: '#777' }}>
                  <div>
                    <strong>Terms & Conditions:</strong>
                    <ol style={{ paddingLeft: '16px', marginTop: '4px', lineHeight: '1.4' }}>
                      <li>All gold ornaments sold are guaranteed 916 (22K) BIS Hallmark.</li>
                      <li>Exchange value calculated as per prevailing daily market metal rates.</li>
                      <li>Subject to Solapur jurisdiction only.</li>
                    </ol>
                  </div>

                  <div style={{ textAlign: 'center', minWidth: '180px' }}>
                    <div style={{ height: '45px' }}></div>
                    <div style={{ borderTop: '1px solid #333', paddingTop: '4px', fontWeight: 600, color: '#222' }}>
                      Authorized Signatory<br />
                      <span style={{ fontSize: '0.7rem', color: '#888' }}>For Karajgikar Jewellers</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Action Footer */}
        <div
          className="modal-footer no-print"
          style={{
            background: 'var(--bg-secondary)',
            borderTop: '1px solid var(--border-color)',
            padding: '12px 20px',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: '10px'
          }}
        >
          {/* Quick Communication Actions */}
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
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
                fontSize: '0.82rem'
              }}
              title="Share Bill summary on WhatsApp"
            >
              <MessageCircle size={15} /> WhatsApp Bill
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
                fontSize: '0.82rem'
              }}
              title="Send official DLT Thank You SMS via Fast2SMS Header AX-KARJEW-S (₹0.25)"
            >
              <Send size={15} /> {sendingSms ? 'Sending...' : (smsAlreadySent ? 'Resend DLT SMS (KARJEW)' : 'Send DLT SMS (KARJEW)')}
            </button>
          </div>

          {/* Dialog Navigation Actions */}
          <div style={{ display: 'flex', gap: '8px' }}>
            <button className="btn btn-secondary" onClick={onClose} style={{ fontSize: '0.82rem' }}>
              Close
            </button>
            <button className="btn btn-primary" onClick={handlePrint} style={{ fontSize: '0.82rem' }}>
              <Printer size={15} /> Print Tax Invoice (Ctrl+P)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
