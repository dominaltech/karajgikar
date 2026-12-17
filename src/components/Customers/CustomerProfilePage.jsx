/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - FULL-PAGE 360° CUSTOMER PROFILE (CustomerProfilePage.jsx)
   Dedicated Modern UI Page for Viewing Complete Customer Intelligence & History
   ========================================================================== */

import React, { useState, useEffect, useRef } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getCustomerById, saveCustomer } from '../../services/customerService.js';
import { getPurchasesByCustomer, removePurchase } from '../../services/purchaseService.js';
import { getFollowUpsByCustomer } from '../../services/followUpService.js';
import CustomerModal from './CustomerModal.jsx';
import PurchaseDetailPage from '../Purchases/PurchaseDetailPage.jsx';
import { parseDayAndMonth, calculateAnniversaryNumber, getOrdinalSuffix, getTargetYear } from '../../services/autoWishService.js';
import {
  ArrowLeft,
  User,
  Phone,
  Mail,
  MapPin,
  Calendar,
  ShoppingBag,
  Clock,
  MessageCircle,
  Tag,
  Receipt,
  FileText,
  Plus,
  Trash2,
  Camera,
  RefreshCw,
  Check,
  Upload,
  AlertTriangle,
  Edit2,
  Cake,
  Heart,
  Crown,
  ExternalLink,
  ShieldCheck,
  Sparkles
} from 'lucide-react';

export default function CustomerProfilePage({ customerId, onBack }) {
  const { openRecordPurchaseModal, setActiveInvoicePurchase, setActiveView, triggerRefresh, showToast, refreshKey } = useCRM();

  const [customer, setCustomer] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [activeTab, setActiveTab] = useState('purchases'); // 'purchases' | 'followups' | 'details'
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedBill, setSelectedBill] = useState(null);

  // Live Camera / Photo States
  const [isCameraOpen, setIsCameraOpen] = useState(false);
  const [capturedPreview, setCapturedPreview] = useState(null);
  const [cameraError, setCameraError] = useState('');
  const [savingPhoto, setSavingPhoto] = useState(false);
  const videoRef = useRef(null);
  const streamRef = useRef(null);

  useEffect(() => {
    async function loadCustomerData() {
      if (!customerId) return;
      try {
        setLoading(true);
        const cust = await getCustomerById(customerId);
        const pList = await getPurchasesByCustomer(customerId, cust?.name, cust?.mobile);
        const fList = await getFollowUpsByCustomer(customerId);

        setCustomer(cust);
        setPurchases(pList);
        setFollowUps(fList);
      } catch (err) {
        console.error('Error fetching customer profile:', err);
      } finally {
        setLoading(false);
      }
    }
    loadCustomerData();
  }, [customerId, refreshKey]);

  // Stop camera on unmount
  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
    setIsCameraOpen(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  // Handle ESC key to exit sub-bill or return to Customer Directory
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (selectedBill) {
          e.preventDefault();
          e.stopPropagation();
          setSelectedBill(null);
        } else if (onBack) {
          e.preventDefault();
          onBack();
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [selectedBill, onBack]);

  useEffect(() => {
    if (isCameraOpen && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => { });
    }
  }, [isCameraOpen]);

  const handleStartCamera = async () => {
    setCameraError('');
    setCapturedPreview(null);
    setIsCameraOpen(true);
    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Webcam is not supported or accessible in this environment.');
      }
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 480 }, height: { ideal: 480 }, facingMode: 'user' }
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => { });
      }
    } catch (err) {
      console.error('Camera access error:', err);
      let msg = 'Unable to access webcam. Please check permissions or connect a webcam.';
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        msg = 'Camera permission denied. Please allow camera permissions.';
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        msg = 'No camera or webcam device found on this computer.';
      }
      setCameraError(msg);
      setIsCameraOpen(false);
    }
  };

  const handleCaptureSnapshot = () => {
    if (!videoRef.current) return;
    const video = videoRef.current;
    const vw = video.videoWidth || 300;
    const vh = video.videoHeight || 300;
    const size = Math.min(vw, vh);
    const canvas = document.createElement('canvas');
    canvas.width = 300;
    canvas.height = 300;

    const ctx = canvas.getContext('2d');
    const sx = Math.max(0, (vw - size) / 2);
    const sy = Math.max(0, (vh - size) / 2);
    ctx.drawImage(video, sx, sy, size, size, 0, 0, 300, 300);

    const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
    setCapturedPreview(dataUrl);
    stopCamera();
  };

  const handleRetake = () => {
    setCapturedPreview(null);
    handleStartCamera();
  };

  const handleSaveCapturedPhoto = async () => {
    if (!capturedPreview || !customer) return;
    try {
      setSavingPhoto(true);
      const updated = { ...customer, photoUrl: capturedPreview, updatedAt: new Date().toISOString() };
      await saveCustomer(updated);
      setCustomer(updated);
      setCapturedPreview(null);
      showToast('Customer photograph saved successfully!', 'success');
      triggerRefresh();
    } catch (err) {
      showToast('Failed to save photo: ' + err.message, 'error');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!customer || !window.confirm('Remove customer photograph?')) return;
    try {
      setSavingPhoto(true);
      const updated = { ...customer, photoUrl: '', updatedAt: new Date().toISOString() };
      await saveCustomer(updated);
      setCustomer(updated);
      showToast('Customer photograph removed.', 'info');
      triggerRefresh();
    } catch (err) {
      showToast('Failed to remove photo: ' + err.message, 'error');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 3 * 1024 * 1024) {
      showToast('Image size exceeds 3MB limit.', 'warning');
      return;
    }
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const dataUrl = evt.target.result;
      try {
        setSavingPhoto(true);
        const updated = { ...customer, photoUrl: dataUrl, updatedAt: new Date().toISOString() };
        await saveCustomer(updated);
        setCustomer(updated);
        showToast('Photo uploaded successfully!', 'success');
        triggerRefresh();
      } catch (err) {
        showToast('Failed to upload photo: ' + err.message, 'error');
      } finally {
        setSavingPhoto(false);
      }
    };
    reader.readAsDataURL(file);
  };

  if (selectedBill) {
    return (
      <PurchaseDetailPage
        purchase={selectedBill}
        onBack={() => setSelectedBill(null)}
      />
    );
  }

  if (loading) {
    return (
      <div style={{ textAlign: 'center', padding: '60px', color: 'var(--text-muted)' }}>
        <div style={{ fontSize: '1.2rem', color: 'var(--color-gold)', marginBottom: '8px' }}>Loading Customer Profile...</div>
        <div>Fetching 360° customer intelligence and purchase history...</div>
      </div>
    );
  }

  if (!customer) {
    return (
      <div style={{ textAlign: 'center', padding: '60px' }}>
        <h3 style={{ color: 'var(--color-danger)' }}>Customer record not found</h3>
        <button className="btn btn-secondary" onClick={onBack} style={{ marginTop: '16px' }}>
          <ArrowLeft size={16} /> Back to Customer Directory
        </button>
      </div>
    );
  }

  const totalSpent = purchases.reduce((sum, p) => sum + Number(p.amount || p.netTotal || p.totalAmount || 0), 0);
  const cleanMob = String(customer.mobile || '').replace(/\D/g, '').slice(-10);
  const phoneFormatted = cleanMob ? (cleanMob.startsWith('91') ? cleanMob : `91${cleanMob}`) : '';

  return (
    <div className="customer-profile-page" style={{ paddingBottom: '60px' }}>
      {/* Top Navigation Bar */}
      <div
        className="no-print"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '14px',
          padding: '12px 0 20px 0',
          borderBottom: '1px solid var(--border-color)',
          marginBottom: '24px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
          <button
            type="button"
            className="btn-dark-back"
            onClick={onBack}
            title="Return to Customer Directory (or press ESC)"
          >
            <ArrowLeft size={16} color="var(--color-gold)" />
            <span>Back to Directory</span>
            <kbd style={{ fontSize: '0.65rem', padding: '1px 5px', borderRadius: '4px', background: '#27272A', color: '#A1A1AA', border: '1px solid #3F3F46', marginLeft: '4px' }}>ESC</kbd>
          </button>

          <div>
            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
              <h2 style={{ margin: 0, fontSize: '1.45rem', color: 'var(--color-cream)', fontFamily: 'var(--font-heading)' }}>
                {customer.name || 'Valued Customer'}
              </h2>
              <span className="badge badge-gold" style={{ fontSize: '0.74rem' }}>
                {customer.id}
              </span>
              <span className="badge badge-success" style={{ fontSize: '0.74rem' }}>
                {totalSpent >= 500000 ? '💎 DIAMOND' : totalSpent >= 150000 ? '🪙 GOLD VIP' : '🥈 SILVER'}
              </span>
            </div>
            <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '2px' }}>
              Registered on {customer.createdAt ? String(customer.createdAt).slice(0, 10) : 'Showroom Inception'} &bull; {customer.city || 'Solapur'} {customer.village ? `(${customer.village})` : ''}
            </div>
          </div>
        </div>

        {/* Quick Action Buttons */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
          {cleanMob && (
            <a
              href={`https://wa.me/${phoneFormatted}`}
              target="_blank"
              rel="noreferrer"
              className="btn btn-success"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.82rem' }}
            >
              <MessageCircle size={15} /> WhatsApp
            </a>
          )}

          {customer.mobile && (
            <a
              href={`tel:${customer.mobile}`}
              className="btn btn-secondary"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.82rem' }}
            >
              <Phone size={15} /> Call
            </a>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => setIsEditModalOpen(true)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 14px', fontSize: '0.82rem', color: 'var(--color-gold)', borderColor: 'var(--color-gold)' }}
          >
            <Edit2 size={14} /> Edit Profile
          </button>

          <button
            type="button"
            className="btn btn-primary"
            onClick={() => openRecordPurchaseModal && openRecordPurchaseModal(customer.id)}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '8px 16px', fontSize: '0.82rem', fontWeight: 700 }}
          >
            <Plus size={15} /> Add Purchase Bill
          </button>
        </div>
      </div>

      {/* Top Metric Cards */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div
          className="card"
          style={{
            padding: '20px',
            background: 'linear-gradient(135deg, rgba(212,175,55,0.12) 0%, var(--bg-card) 100%)',
            borderColor: 'var(--color-gold)'
          }}
        >
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
            Lifetime Purchases
          </span>
          <div style={{ fontSize: '2rem', fontWeight: 800, color: 'var(--color-gold)', margin: '4px 0', fontFamily: 'var(--font-heading)' }}>
            ₹{totalSpent.toLocaleString('en-IN')}
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--color-success)', display: 'flex', alignItems: 'center', gap: '4px', fontWeight: 600 }}>
            <Check size={13} /> {purchases.length} Total Bills Settled
          </span>
        </div>

        <div className="card" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
            Customer Loyalty Tier
          </span>
          <div style={{ fontSize: '1.5rem', fontWeight: 700, color: 'var(--color-cream)', margin: '4px 0' }}>
            {totalSpent >= 500000 ? '💎 Diamond VIP' : totalSpent >= 150000 ? '🪙 Gold VIP' : '🥈 Silver Member'}
          </div>
          <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            Category: {customer.category || 'Regular'} &bull; Metal: {customer.metalCategory || 'Gold'}
          </span>
        </div>

        <div className="card" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
            Birthday Celebration
          </span>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: customer.dateOfBirth ? 'var(--color-gold)' : 'var(--text-muted)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Cake size={18} /> {customer.dateOfBirth || 'Not Recorded'}
          </div>
          {(() => {
            const p = parseDayAndMonth(customer.dateOfBirth);
            if (p && p.year) {
              const targetYr = getTargetYear(p.month, p.day);
              const age = targetYr - p.year;
              if (age > 0) {
                return (
                  <span className="badge badge-info" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                    🎂 {getOrdinalSuffix(age)} Birthday Milestone
                  </span>
                );
              }
            }
            return <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Auto-greets at 10:00 AM on birthday</span>;
          })()}
        </div>

        <div className="card" style={{ padding: '20px' }}>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.6px', fontWeight: 600 }}>
            Marriage Anniversary
          </span>
          <div style={{ fontSize: '1.25rem', fontWeight: 700, color: customer.anniversaryDate ? '#f43f5e' : 'var(--text-muted)', margin: '6px 0', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Heart size={18} /> {customer.anniversaryDate || 'Not Recorded'}
          </div>
          {(() => {
            const p = parseDayAndMonth(customer.anniversaryDate);
            if (p && p.year) {
              const targetYr = getTargetYear(p.month, p.day);
              const milestone = calculateAnniversaryNumber(p.year, targetYr, customer);
              if (milestone > 0) {
                return (
                  <span className="badge badge-gold" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                    💍 {getOrdinalSuffix(milestone)} Anniversary Celebration
                  </span>
                );
              }
            }
            return <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>Auto-greets at 10:00 AM on anniversary</span>;
          })()}
        </div>
      </div>

      {/* Main 2-Column Responsive Layout */}
      <div style={{ display: 'grid', gridTemplateColumns: 'minmax(320px, 1fr) minmax(0, 2.2fr)', gap: '24px', alignItems: 'start' }}>
        {/* Left Column: Photograph, Contact, KYC */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {/* Customer Photograph Card */}
          <div className="card" style={{ padding: '22px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <h4 style={{ fontSize: '0.95rem', color: 'var(--color-gold)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontWeight: 700 }}>
                <Camera size={16} /> Customer Photograph
              </h4>
              {customer.photoUrl && !isCameraOpen && !capturedPreview && (
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  style={{ fontSize: '0.74rem', padding: '3px 8px', color: 'var(--color-danger)' }}
                  onClick={handleRemovePhoto}
                  disabled={savingPhoto}
                >
                  <Trash2 size={12} /> Remove
                </button>
              )}
            </div>

            {cameraError && (
              <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid var(--color-danger)', borderRadius: '6px', padding: '10px 12px', marginBottom: '14px', fontSize: '0.82rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <AlertTriangle size={16} color="var(--color-danger)" />
                <span>{cameraError}</span>
              </div>
            )}

            {isCameraOpen ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                <div style={{ position: 'relative', width: '240px', height: '240px', borderRadius: '12px', overflow: 'hidden', border: '2px solid var(--border-color)', background: '#000' }}>
                  <video ref={videoRef} autoPlay playsInline muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <div style={{ position: 'absolute', top: '8px', right: '8px', background: 'rgba(0,0,0,0.6)', padding: '2px 8px', borderRadius: '10px', fontSize: '0.68rem', color: '#22c55e' }}>
                    LIVE
                  </div>
                </div>

                <div style={{ display: 'flex', gap: '10px' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleCaptureSnapshot}>
                    <Camera size={14} /> Capture Photo
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={stopCamera}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : capturedPreview ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                <div style={{ width: '200px', height: '200px', borderRadius: '12px', overflow: 'hidden', border: '2px solid #22c55e' }}>
                  <img src={capturedPreview} alt="Captured" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                </div>
                <div style={{ display: 'flex', gap: '8px' }}>
                  <button type="button" className="btn btn-primary btn-sm" onClick={handleSaveCapturedPhoto} disabled={savingPhoto}>
                    <Check size={14} /> {savingPhoto ? 'Saving...' : 'Save Photo'}
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={handleRetake} disabled={savingPhoto}>
                    <RefreshCw size={13} /> Retake
                  </button>
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setCapturedPreview(null)}>
                    Cancel
                  </button>
                </div>
              </div>
            ) : (
              <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
                <div style={{ width: '90px', height: '90px', borderRadius: '14px', overflow: 'hidden', border: '2px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  {customer.photoUrl ? (
                    <img src={customer.photoUrl} alt={customer.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  ) : (
                    <User size={44} color="var(--color-gold)" style={{ opacity: 0.6 }} />
                  )}
                </div>

                <div>
                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                    {customer.photoUrl ? 'Verified customer photo on file.' : 'No photograph registered yet.'}
                  </div>
                  <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                    <button type="button" className="btn btn-primary btn-sm" onClick={handleStartCamera} style={{ fontSize: '0.78rem', padding: '6px 12px' }}>
                      <Camera size={13} /> {customer.photoUrl ? 'Change Photo' : 'Webcam Capture'}
                    </button>
                    <label className="btn btn-secondary btn-sm" style={{ fontSize: '0.78rem', padding: '6px 12px', cursor: 'pointer', margin: 0 }}>
                      <Upload size={13} /> Upload File
                      <input type="file" accept="image/*" onChange={handleFileUpload} style={{ display: 'none' }} />
                    </label>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Contact Details & Showroom Profile */}
          <div className="card" style={{ padding: '22px' }}>
            <h4 style={{ margin: '0 0 16px 0', fontSize: '0.95rem', color: 'var(--color-gold)', fontWeight: 700 }}>
              Showroom Contact Details
            </h4>

            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', fontSize: '0.86rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <Phone size={15} color="var(--color-gold)" />
                <span style={{ color: 'var(--text-muted)' }}>Mobile:</span>
                <strong style={{ color: 'var(--color-cream)', fontFamily: 'var(--font-mono)' }}>{customer.mobile || '-'}</strong>
              </div>

              {customer.email && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <Mail size={15} color="var(--color-gold)" />
                  <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                  <span>{customer.email}</span>
                </div>
              )}

              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <MapPin size={15} color="var(--color-gold)" />
                <span style={{ color: 'var(--text-muted)' }}>City / Village:</span>
                <span>{customer.city || 'Solapur'} {customer.village ? `(Village: ${customer.village})` : ''}</span>
              </div>

              {customer.address && (
                <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                  <MapPin size={15} color="var(--color-gold)" style={{ marginTop: '3px' }} />
                  <span style={{ color: 'var(--text-muted)' }}>Address:</span>
                  <span>{customer.address}</span>
                </div>
              )}

              {customer.ledgerUsed && (
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingTop: '8px', borderTop: '1px solid var(--border-color-subtle)' }}>
                  <FileText size={15} color="var(--color-gold)" />
                  <span style={{ color: 'var(--text-muted)' }}>Tally Ledger:</span>
                  <span className="badge badge-gold" style={{ fontSize: '0.72rem' }}>{customer.ledgerUsed}</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column: Complete Purchase History Table */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
          <div className="card" style={{ padding: 0, overflow: 'hidden' }}>
            <div
              style={{
                padding: '16px 20px',
                background: 'var(--bg-secondary)',
                borderBottom: '1px solid var(--border-color)',
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'center',
                flexWrap: 'wrap',
                gap: '10px'
              }}
            >
              <div>
                <h3 style={{ margin: 0, fontSize: '1.05rem', color: 'var(--color-gold)', fontWeight: 700, display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <ShoppingBag size={18} /> Complete Purchases & Billing History
                </h3>
                <span style={{ fontSize: '0.76rem', color: 'var(--text-muted)' }}>
                  Showing all recorded bills & Tally Prime sales vouchers for {customer.name}
                </span>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span className="badge badge-success" style={{ fontWeight: 700, fontSize: '0.78rem' }}>
                  {purchases.length} Total Bills
                </span>
              </div>
            </div>

            <div className="table-container" style={{ margin: 0 }}>
              <table className="crm-table">
                <thead>
                  <tr>
                    <th>Invoice No</th>
                    <th>Date</th>
                    <th>Item Description</th>
                    <th>Category</th>
                    <th style={{ textAlign: 'right' }}>Weight (g)</th>
                    <th>Payment</th>
                    <th style={{ textAlign: 'right' }}>Total Amount</th>
                    <th style={{ textAlign: 'right' }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {purchases.length === 0 ? (
                    <tr>
                      <td colSpan="8" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                        No purchases recorded yet for this customer.
                      </td>
                    </tr>
                  ) : (
                    purchases.map((p, idx) => {
                      const productTitle = p.productName || (p.items && p.items[0] ? p.items[0].name : '') || p.notes || 'Jewelry Purchase';
                      const categoryTitle = p.category || (p.items && p.items[0] ? p.items[0].category : 'Gold');
                      const amountVal = Number(p.amount || p.netTotal || p.totalAmount || 0);

                      return (
                        <tr
                          key={p.id || idx}
                          tabIndex={0}
                          onClick={() => setSelectedBill(p)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              setSelectedBill(p);
                            } else if (e.key === 'ArrowDown') {
                              e.preventDefault();
                              e.currentTarget.nextElementSibling?.focus();
                            } else if (e.key === 'ArrowUp') {
                              e.preventDefault();
                              e.currentTarget.previousElementSibling?.focus();
                            }
                          }}
                          className="clickable-bill-row"
                          style={{ cursor: 'pointer', transition: 'background 0.15s ease' }}
                          title="Click row or press Enter to view detailed bill page"
                        >
                          <td style={{ fontFamily: 'var(--font-mono)', fontWeight: 600, color: 'var(--color-gold)' }}>
                            {p.invoiceNo || p.id}
                          </td>
                          <td>{p.purchaseDate || (p.createdAt ? p.createdAt.slice(0, 10) : '-')}</td>
                          <td>
                            <strong style={{ color: 'var(--text-main)', fontSize: '0.88rem' }}>{productTitle}</strong>
                            {p.notes && <div style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>{p.notes}</div>}
                          </td>
                          <td>
                            <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                              {categoryTitle}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontFamily: 'var(--font-mono)', fontWeight: 600 }}>
                            {Number(p.weight || (p.items && p.items[0] ? p.items[0].netWeight : 0)).toFixed(3)} g
                          </td>
                          <td>
                            <span className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                              {p.paymentMode || 'CASH'}
                            </span>
                          </td>
                          <td style={{ textAlign: 'right', fontWeight: 700, color: 'var(--color-cream)', fontSize: '0.96rem', fontFamily: 'var(--font-mono)' }}>
                            ₹{amountVal.toLocaleString('en-IN')}
                          </td>
                          <td style={{ textAlign: 'right' }}>
                            <button
                              type="button"
                              className="btn btn-secondary btn-sm"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBill(p);
                              }}
                              style={{ color: 'var(--color-gold)', borderColor: 'var(--color-gold)', fontWeight: 600, fontSize: '0.74rem', padding: '4px 8px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                              title="Open full bill detail page"
                            >
                              <Receipt size={12} /> View Bill ↗
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {/* Purchases Footer Totals */}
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
                Total Lifetime Purchases Recorded: {purchases.length} Transactions
              </div>
              <div style={{ fontSize: '1.15rem', fontWeight: 800, color: 'var(--color-gold)', fontFamily: 'var(--font-heading)' }}>
                Net Spent: ₹{totalSpent.toLocaleString('en-IN')}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Edit Customer Profile Modal */}
      {isEditModalOpen && (
        <CustomerModal
          isOpen={isEditModalOpen}
          initialData={customer}
          onClose={() => setIsEditModalOpen(false)}
          onSaved={(updated) => {
            setCustomer(updated);
            setIsEditModalOpen(false);
            showToast('Customer profile updated successfully!', 'success');
            triggerRefresh();
          }}
        />
      )}
    </div>
  );
}
