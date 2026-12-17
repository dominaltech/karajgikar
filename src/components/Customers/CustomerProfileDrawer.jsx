/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - 360° CUSTOMER PROFILE DRAWER (CustomerProfileDrawer.jsx)
   ========================================================================== */

import React, { useState, useEffect, useRef } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getCustomerById, saveCustomer } from '../../services/customerService.js';
import { getPurchasesByCustomer, removePurchase } from '../../services/purchaseService.js';
import { getFollowUpsByCustomer } from '../../services/followUpService.js';
import CustomerModal from './CustomerModal.jsx';
import { parseDayAndMonth, calculateAnniversaryNumber, getOrdinalSuffix, getTargetYear } from '../../services/autoWishService.js';
import {
  User,
  X,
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
  Maximize2,
  Minimize2
} from 'lucide-react';

export default function CustomerProfileDrawer({ customerId, onClose }) {
  const { openRecordPurchaseModal, setActiveInvoicePurchase, setActiveView, triggerRefresh, showToast, t, refreshKey } = useCRM();
  const [customer, setCustomer] = useState(null);
  const [purchases, setPurchases] = useState([]);
  const [followUps, setFollowUps] = useState([]);
  const [activeTab, setActiveTab] = useState('purchases'); // purchases, followups, details
  const [loading, setLoading] = useState(true);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isFullScreen, setIsFullScreen] = useState(false);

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

  // Stop camera on unmount or customer change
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
  }, [customerId]);

  // Ensure stream is attached when video element mounts into DOM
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
        msg = 'Camera permission was denied. Please allow camera permissions in your browser.';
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
      const updated = {
        ...customer,
        photoUrl: capturedPreview
      };
      await saveCustomer(updated);
      setCustomer(updated);
      setCapturedPreview(null);
      showToast('Customer photograph saved successfully! 📸', 'success');
      triggerRefresh();
    } catch (e) {
      console.error('Failed to save photo:', e);
      showToast('Failed to save photo: ' + e.message, 'error');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleRemovePhoto = async () => {
    if (!customer) return;
    try {
      setSavingPhoto(true);
      const updated = {
        ...customer,
        photoUrl: ''
      };
      await saveCustomer(updated);
      setCustomer(updated);
      setCapturedPreview(null);
      showToast('Customer photo removed.', 'info');
      triggerRefresh();
    } catch (e) {
      showToast('Failed to remove photo.', 'error');
    } finally {
      setSavingPhoto(false);
    }
  };

  const handleFileUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = 300;
        canvas.height = 300;
        const ctx = canvas.getContext('2d');
        const minDim = Math.min(img.width, img.height);
        const sx = (img.width - minDim) / 2;
        const sy = (img.height - minDim) / 2;
        ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, 300, 300);
        const dataUrl = canvas.toDataURL('image/jpeg', 0.85);
        setCapturedPreview(dataUrl);
        stopCamera();
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  const handleCloseDrawer = () => {
    stopCamera();
    onClose();
  };

  if (!customerId) return null;

  const calculatedSpent = purchases.reduce((sum, p) => sum + Number(p.amount || p.netTotal || p.totalAmount || 0), 0);
  const totalSpent = purchases.length > 0 ? calculatedSpent : Number(customer?.totalSpent || 0);

  return (
    <div className="drawer-overlay" onClick={handleCloseDrawer}>
      <div
        className="drawer-content"
        onClick={(e) => e.stopPropagation()}
        style={{
          maxWidth: isFullScreen ? '100%' : '660px',
          width: '100%',
          transition: 'max-width 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
        }}
      >
        {/* Drawer Header */}
        <div className="drawer-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            {customer?.photoUrl ? (
              <img src={customer.photoUrl} alt={customer.name} className="customer-avatar-lg" style={{ width: '52px', height: '52px', objectFit: 'cover' }} />
            ) : (
              <div
                style={{
                  width: '52px',
                  height: '52px',
                  borderRadius: '50%',
                  background: 'var(--color-gold-dim)',
                  color: 'var(--color-gold)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: '1px solid var(--border-color)',
                  flexShrink: 0
                }}
              >
                <User size={26} />
              </div>
            )}
            <div>
              <h3 style={{ fontSize: '1.25rem', color: 'var(--color-cream)', lineHeight: '1.2' }}>
                {customer?.name || 'Customer Profile'}
              </h3>
              <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                {customer?.id || ''} • Registered {customer?.createdAt ? String(customer.createdAt).slice(0, 10) : '-'}
              </span>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <button
              type="button"
              className="btn btn-secondary btn-icon"
              onClick={() => setIsFullScreen(prev => !prev)}
              title={isFullScreen ? "Restore Drawer View" : "Expand to Full Page"}
              style={{ width: '32px', height: '32px' }}
            >
              {isFullScreen ? <Minimize2 size={15} /> : <Maximize2 size={15} />}
            </button>
            <button className="btn btn-secondary btn-icon" onClick={handleCloseDrawer} style={{ width: '32px', height: '32px' }}>
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Drawer Body */}
        <div className="drawer-body">
          {loading ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
              Loading customer 360° profile...
            </div>
          ) : !customer ? (
            <div style={{ textAlign: 'center', padding: '40px', color: 'var(--color-danger)' }}>
              Customer record not found.
            </div>
          ) : (
            <>
              {/* Customer Live Photo Section */}
              <div
                className="card"
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius-md)',
                  padding: '16px',
                  marginBottom: '20px'
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
                  <h4 style={{ fontSize: '0.92rem', color: 'var(--color-gold)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0, fontWeight: 700 }}>
                    <Camera size={16} /> Customer Photograph
                  </h4>
                  {customer.photoUrl && !isCameraOpen && !capturedPreview && (
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      style={{ fontSize: '0.74rem', padding: '2px 8px', color: 'var(--color-danger)', border: '1px solid var(--border-color)' }}
                      onClick={handleRemovePhoto}
                      disabled={savingPhoto}
                    >
                      <Trash2 size={12} /> Remove
                    </button>
                  )}
                </div>

                {/* Camera Error Alert */}
                {cameraError && (
                  <div style={{ background: 'rgba(239, 68, 68, 0.12)', border: '1px solid var(--color-danger)', borderRadius: '6px', padding: '10px 12px', marginBottom: '12px', fontSize: '0.82rem', color: '#fca5a5', display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <AlertTriangle size={16} color="var(--color-danger)" style={{ flexShrink: 0 }} />
                    <span>{cameraError}</span>
                  </div>
                )}

                {/* Active Camera Live View */}
                {isCameraOpen ? (
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <div style={{ position: 'relative', width: '220px', height: '220px', borderRadius: '12px', overflow: 'hidden', border: '2px solid var(--border-color)', background: '#000', boxShadow: '0 0 16px rgba(0, 0, 0, 0.5)' }}>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                      <div style={{ position: 'absolute', top: '8px', right: '8px', display: 'flex', alignItems: 'center', gap: '4px', background: 'rgba(0,0,0,0.6)', padding: '2px 6px', borderRadius: '10px', fontSize: '0.68rem', color: '#22c55e' }}>
                        <span style={{ width: '6px', height: '6px', borderRadius: '50%', background: '#22c55e', display: 'inline-block' }}></span>
                        LIVE
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '10px', width: '100%', justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleCaptureSnapshot}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '7px 16px', fontWeight: 700 }}
                      >
                        <Camera size={14} /> Capture Photo
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={stopCamera}
                        style={{ padding: '7px 14px' }}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : capturedPreview ? (
                  /* Captured Snapshot Preview - Confirm / Retake */
                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '12px' }}>
                    <div style={{ width: '180px', height: '180px', borderRadius: '12px', overflow: 'hidden', border: '2px solid #22c55e', background: '#000', boxShadow: '0 0 16px rgba(34, 197, 94, 0.25)' }}>
                      <img
                        src={capturedPreview}
                        alt="Captured Preview"
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={handleSaveCapturedPhoto}
                        disabled={savingPhoto}
                        style={{ background: 'linear-gradient(135deg, #16A34A 0%, #15803D 100%)', borderColor: '#22c55e', display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 700 }}
                      >
                        <Check size={14} /> {savingPhoto ? 'Saving...' : 'Save Photo'}
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={handleRetake}
                        disabled={savingPhoto}
                        style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                      >
                        <RefreshCw size={13} /> Retake
                      </button>
                      <button
                        type="button"
                        className="btn btn-secondary btn-sm"
                        onClick={() => setCapturedPreview(null)}
                        disabled={savingPhoto}
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : (
                  /* Idle Mode - Display Current Photo & Actions */
                  <div style={{ display: 'flex', alignItems: 'center', gap: '16px', flexWrap: 'wrap' }}>
                    <div style={{ position: 'relative', width: '84px', height: '84px', borderRadius: '12px', overflow: 'hidden', border: '2px solid var(--border-color)', background: 'var(--bg-secondary)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      {customer.photoUrl ? (
                        <img
                          src={customer.photoUrl}
                          alt={customer.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                        />
                      ) : (
                        <User size={38} color="var(--color-gold)" style={{ opacity: 0.6 }} />
                      )}
                    </div>

                    <div style={{ flex: 1, minWidth: '180px' }}>
                      <div style={{ fontSize: '0.82rem', color: 'var(--text-muted)', marginBottom: '8px' }}>
                        {customer.photoUrl ? 'Verified customer photo on file.' : 'No photograph registered yet for this customer.'}
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                        <button
                          type="button"
                          className="btn btn-primary btn-sm"
                          onClick={handleStartCamera}
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '6px 12px' }}
                        >
                          <Camera size={14} /> {customer.photoUrl ? 'Update / Replace Photo' : 'Open Webcam & Capture Photo'}
                        </button>

                        <label
                          className="btn btn-secondary btn-sm"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', padding: '6px 12px', cursor: 'pointer', margin: 0, border: '1px solid var(--border-color)' }}
                        >
                          <Upload size={14} /> Upload File
                          <input
                            type="file"
                            accept="image/*"
                            onChange={handleFileUpload}
                            style={{ display: 'none' }}
                          />
                        </label>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Quick Profile Summary Bar */}
              <div
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid var(--border-color)',
                  borderRadius: 'var(--border-radius-md)',
                  padding: '16px',
                  marginBottom: '20px',
                  display: 'grid',
                  gridTemplateColumns: 'repeat(3, 1fr)',
                  gap: '12px',
                  textAlign: 'center'
                }}
              >
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>VIP Status</span>
                  <strong style={{ color: 'var(--color-gold)', fontSize: '0.9rem' }}>
                    {totalSpent >= 500000 ? '💎 DIAMOND' : totalSpent >= 150000 ? '🪙 GOLD VIP' : '🥈 SILVER'}
                  </strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Lifetime Spend</span>
                  <strong style={{ color: 'var(--color-cream)', fontSize: '1.05rem' }}>
                    ₹{totalSpent.toLocaleString('en-IN')}
                  </strong>
                </div>
                <div>
                  <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Purchases</span>
                  <strong style={{ color: 'var(--text-main)', fontSize: '1.05rem' }}>
                    {purchases.length} Bills
                  </strong>
                </div>
              </div>

              {/* Direct Actions */}
              <div style={{ display: 'flex', gap: '8px', marginBottom: '20px', flexWrap: 'wrap' }}>
                <button
                  className="btn btn-secondary"
                  onClick={() => setIsEditModalOpen(true)}
                  style={{ flex: 1, minWidth: '120px', border: '1px solid var(--border-color)', color: 'var(--color-gold)' }}
                  title="Edit Customer Profile (Birthday, Anniversary Date, Mobile, Address)"
                >
                  <Edit2 size={14} /> Edit Profile
                </button>
                {customer.mobile && (() => {
                  const cleanMobile = customer.mobile.replace(/\D/g, '');
                  const phone = cleanMobile.startsWith('91') ? cleanMobile : (cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile);
                  return (
                    <>
                      <a
                        href={`https://wa.me/${phone}`}
                        target="_blank"
                        rel="noreferrer"
                        className="btn btn-success"
                        style={{ flex: 1, minWidth: '110px' }}
                      >
                        <MessageCircle size={14} /> WhatsApp
                      </a>
                      <a
                        href={`tel:${customer.mobile}`}
                        className="btn btn-secondary"
                        style={{ flex: 1, minWidth: '110px' }}
                      >
                        <Phone size={14} /> Call
                      </a>
                    </>
                  );
                })()}
              </div>

              {/* Contact Information & Metadata */}
              <div
                style={{
                  background: 'var(--bg-card)',
                  borderRadius: 'var(--border-radius-md)',
                  padding: '16px',
                  marginBottom: '20px',
                  border: '1px solid var(--border-color-subtle)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                  fontSize: '0.86rem'
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <Phone size={14} color="var(--color-gold)" />
                  <span style={{ color: 'var(--text-muted)' }}>Mobile:</span>
                  <strong>{customer.mobile || '-'}</strong>
                </div>

                {customer.email && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <Mail size={14} color="var(--color-gold)" />
                    <span style={{ color: 'var(--text-muted)' }}>Email:</span>
                    <span>{customer.email}</span>
                  </div>
                )}

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <MapPin size={14} color="var(--color-gold)" />
                  <span style={{ color: 'var(--text-muted)' }}>Location:</span>
                  <span>{customer.city || 'Solapur'}{customer.village ? ` (Village: ${customer.village})` : ''}</span>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Calendar size={14} color="var(--color-gold)" />
                  <span style={{ color: 'var(--text-muted)' }}>Birthday:</span>
                  {customer.dateOfBirth ? (
                    <>
                      <span style={{ fontWeight: 600 }}>{customer.dateOfBirth}</span>
                      {(() => {
                        const p = parseDayAndMonth(customer.dateOfBirth);
                        if (p && p.year) {
                          const targetYr = getTargetYear(p.month, p.day);
                          const age = targetYr - p.year;
                          if (age > 0) {
                            return (
                              <span className="badge badge-info" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                                🎂 {getOrdinalSuffix(age)} Birthday
                              </span>
                            );
                          }
                        }
                        return null;
                      })()}
                    </>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      Not Recorded{' '}
                      <button
                        onClick={() => setIsEditModalOpen(true)}
                        style={{ background: 'none', border: 'none', color: 'var(--color-gold)', cursor: 'pointer', fontSize: '0.75rem', textDecoration: 'underline', padding: 0 }}
                      >
                        + Add Birthday
                      </button>
                    </span>
                  )}
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                  <Calendar size={14} color="var(--color-gold)" />
                  <span style={{ color: 'var(--text-muted)' }}>Anniversary:</span>
                  {customer.anniversaryDate ? (
                    <>
                      <span style={{ fontWeight: 600 }}>{customer.anniversaryDate}</span>
                      {(() => {
                        const p = parseDayAndMonth(customer.anniversaryDate);
                        if (p) {
                          const targetYr = getTargetYear(p.month, p.day);
                          const num = calculateAnniversaryNumber(p.year, targetYr, customer);
                          const ord = num ? getOrdinalSuffix(num) : '';
                          if (ord) {
                            return (
                              <span className="badge badge-gold" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                                💍 {ord} Anniversary
                              </span>
                            );
                          }
                        }
                        return null;
                      })()}
                    </>
                  ) : (
                    <span style={{ color: 'var(--text-muted)', fontStyle: 'italic', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      Not Recorded{' '}
                      <button
                        onClick={() => setIsEditModalOpen(true)}
                        style={{ background: 'none', border: 'none', color: 'var(--color-gold)', cursor: 'pointer', fontSize: '0.75rem', textDecoration: 'underline', padding: 0 }}
                      >
                        + Add Anniversary
                      </button>
                    </span>
                  )}
                </div>

                {customer.tags && customer.tags.length > 0 && (
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <Tag size={14} color="var(--color-gold)" />
                    <span style={{ color: 'var(--text-muted)' }}>Tags:</span>
                    {customer.tags.map((tag, i) => (
                      <span key={i} className="badge badge-gold" style={{ fontSize: '0.7rem' }}>
                        {tag}
                      </span>
                    ))}
                  </div>
                )}

                {customer.notes && (
                  <div style={{ marginTop: '6px', padding: '10px', background: 'var(--bg-secondary)', borderRadius: 'var(--border-radius-sm)', borderLeft: '3px solid var(--border-color)' }}>
                    <span style={{ fontSize: '0.75rem', color: 'var(--text-muted)', display: 'block' }}>Staff Notes:</span>
                    <p style={{ fontSize: '0.84rem', marginTop: '2px' }}>{customer.notes}</p>
                  </div>
                )}
              </div>

              {/* Tabs Navigation */}
              <div style={{ display: 'flex', borderBottom: '1px solid var(--border-color-subtle)', marginBottom: '16px' }}>
                <button
                  className="btn"
                  style={{
                    background: 'transparent',
                    border: 'none',
                    borderBottom: activeTab === 'purchases' ? '2px solid var(--color-gold)' : 'none',
                    color: activeTab === 'purchases' ? 'var(--color-gold)' : 'var(--text-muted)',
                    borderRadius: 0,
                    padding: '8px 16px',
                    fontWeight: 600
                  }}
                  onClick={() => setActiveTab('purchases')}
                >
                  <ShoppingBag size={14} /> Purchases ({purchases.length})
                </button>
              </div>

              {/* Tab: Purchases History */}
              {activeTab === 'purchases' && (
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px', flexWrap: 'wrap', gap: '8px' }}>
                    <span style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
                      Total Spend: <strong style={{ color: 'var(--color-gold)' }}>₹{totalSpent.toLocaleString('en-IN')}</strong> ({purchases.length} records)
                    </span>
                    <button
                      className="btn btn-primary btn-sm"
                      onClick={() => openRecordPurchaseModal(customer.id)}
                    >
                      <Plus size={13} /> + Record Purchase
                    </button>
                  </div>

                  {purchases.length === 0 ? (
                    <div style={{ textAlign: 'center', padding: '24px', color: 'var(--text-muted)', background: 'var(--bg-card)', borderRadius: 'var(--border-radius-sm)', border: '1px dashed var(--border-color-subtle)' }}>
                      No purchase records found for this customer yet.<br />
                      <button
                        className="btn btn-secondary btn-sm"
                        style={{ marginTop: '10px' }}
                        onClick={() => openRecordPurchaseModal(customer.id)}
                      >
                        <Plus size={12} /> Record First Purchase
                      </button>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {purchases.map(p => {
                        const productTitle = p.productName || (p.items && p.items[0] ? p.items[0].name : '') || p.notes || 'Jewelry Purchase';
                        const categoryTitle = p.category || (p.items && p.items[0] ? p.items[0].category : '');
                        const amountVal = Number(p.amount || p.netTotal || p.totalAmount || 0);

                        return (
                          <div
                            key={p.id}
                            style={{
                              background: 'var(--bg-card)',
                              border: '1px solid var(--border-color-subtle)',
                              borderRadius: 'var(--border-radius-sm)',
                              padding: '12px 14px',
                              display: 'flex',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              gap: '12px'
                            }}
                          >
                            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flex: 1 }}>
                              {p.productImageUrl ? (
                                <img
                                  src={p.productImageUrl}
                                  alt={productTitle}
                                  style={{
                                    width: '44px',
                                    height: '44px',
                                    borderRadius: 'var(--border-radius-sm)',
                                    objectFit: 'cover',
                                    border: '1px solid var(--border-color)',
                                    flexShrink: 0
                                  }}
                                />
                              ) : (
                                <div
                                  style={{
                                    width: '44px',
                                    height: '44px',
                                    borderRadius: 'var(--border-radius-sm)',
                                    background: 'var(--bg-secondary)',
                                    border: '1px solid var(--border-color-subtle)',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    color: 'var(--color-gold)',
                                    fontSize: '1rem',
                                    flexShrink: 0
                                  }}
                                >
                                  💍
                                </div>
                              )}

                              <div>
                                <div style={{ fontWeight: 600, color: 'var(--text-main)', fontSize: '0.92rem' }}>
                                  <span style={{ fontFamily: 'var(--font-mono)', color: 'var(--color-gold)', marginRight: '6px', fontSize: '0.8rem' }}>
                                    {p.id}
                                  </span>
                                  {productTitle}
                                  {categoryTitle && (
                                    <span className="badge badge-gold" style={{ marginLeft: '8px', fontSize: '0.7rem' }}>
                                      {categoryTitle}
                                    </span>
                                  )}
                                </div>
                                <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                                  📅 {p.purchaseDate} {p.notes ? `• ${p.notes}` : ''}
                                </div>
                              </div>
                            </div>

                            <div style={{ textAlign: 'right', display: 'flex', alignItems: 'center', gap: '8px' }}>
                              <strong style={{ color: 'var(--color-gold)', fontSize: '1.05rem', fontFamily: 'var(--font-serif)' }}>
                                ₹{amountVal.toLocaleString('en-IN')}
                              </strong>
                              {setActiveInvoicePurchase && (
                                <button
                                  className="btn btn-secondary btn-sm"
                                  style={{ padding: '4px 8px', color: '#38BDF8', border: '1px solid var(--border-color)', display: 'inline-flex', alignItems: 'center', gap: '4px', fontSize: '0.74rem' }}
                                  title="View Official Tax Invoice Bill"
                                  onClick={() => {
                                    if (onClose) onClose();
                                    setActiveInvoicePurchase(p);
                                    if (setActiveView) setActiveView('purchases');
                                  }}
                                >
                                  <Receipt size={12} /> Bill
                                </button>
                              )}
                              <button
                                className="btn btn-secondary btn-sm"
                                style={{ padding: '4px 6px', color: 'var(--color-danger)' }}
                                title="Delete Purchase Record"
                                onClick={async () => {
                                  if (window.confirm(`Delete purchase record ${p.invoiceNo || p.id}? This will decrease the customer's total spending.`)) {
                                    await removePurchase(p.id);
                                    setPurchases(prev => prev.filter(item => item.id !== p.id));
                                    triggerRefresh();
                                  }
                                }}
                              >
                                <Trash2 size={13} />
                              </button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {isEditModalOpen && customer && (
        <CustomerModal
          customerToEdit={customer}
          isOpen={isEditModalOpen}
          onClose={() => {
            setIsEditModalOpen(false);
            getCustomerById(customerId).then(c => {
              if (c) setCustomer(c);
            });
            triggerRefresh();
          }}
        />
      )}
    </div>
  );
}
