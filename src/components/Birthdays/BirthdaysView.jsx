/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - BIRTHDAYS & ANNIVERSARIES VIEW (BirthdaysView.jsx)
   Official Airtel DLT Registered Templates (Header: AX-KARJEW-S, ₹0.25 / SMS)
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getAllCustomers } from '../../services/customerService.js';
import {
  getUpcomingCelebrations,
  openWhatsAppWish,
  generateWishMessage,
  dispatchCelebrationWishSMS,
  scheduleCelebrationWishSMS,
  hasCelebrationBeenSentThisYear,
  hasCelebrationBeenScheduledThisYear,
  autoScheduleUpcomingCelebrations
} from '../../services/autoWishService.js';
import { queueMessage, DLT_CONFIG, formatFast2SMSScheduleTime } from '../../services/campaignService.js';
import {
  Cake,
  Heart,
  MessageCircle,
  Sparkles,
  Calendar,
  Send,
  CheckCircle2,
  Copy,
  ShieldCheck,
  Clock,
  ExternalLink
} from 'lucide-react';

export default function BirthdaysView() {
  const { refreshKey, setActiveCustomerProfileId, showToast, triggerRefresh, openConfirm, setActiveView } = useCRM();

  const [customers, setCustomers] = useState([]);
  const [celebrations7Days, setCelebrations7Days] = useState([]);
  const [celebrations30Days, setCelebrations30Days] = useState([]);
  const [activeRange, setActiveRange] = useState('7'); // 'today', '7', '30'
  const [selectedMonth, setSelectedMonth] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [sendingSmsKey, setSendingSmsKey] = useState(null);
  const [schedulingSmsKey, setSchedulingSmsKey] = useState(null);
  const [scheduledMap, setScheduledMap] = useState({});

  useEffect(() => {
    async function loadData() {
      try {
        setLoading(true);
        const list = await getAllCustomers();
        setCustomers(list);
        const c7 = getUpcomingCelebrations(list, 7);
        const c30 = getUpcomingCelebrations(list, 30);
        setCelebrations7Days(c7);
        setCelebrations30Days(c30);

        // Load schedule status from settings
        const schedStatus = {};
        for (const c of [...c7, ...c30]) {
          const rec = await hasCelebrationBeenScheduledThisYear(c.customerId, c.type);
          if (rec) schedStatus[`${c.customerId}_${c.type}`] = rec;
        }
        setScheduledMap(schedStatus);

        // Automatically schedule any unscheduled celebrations on Fast2SMS cloud (as entered in CRM)
        autoScheduleUpcomingCelebrations(list, 30).then(async (outcome) => {
          if (outcome && outcome.scheduledCount > 0) {
            showToast(`⏰ Fast2SMS Cloud: Automatically scheduled ${outcome.scheduledCount} upcoming greeting(s) for 10:00 AM!`, 'success');
            // Refresh schedule status map so badges update in real-time
            const updatedSchedStatus = {};
            for (const c of [...c7, ...c30]) {
              const rec = await hasCelebrationBeenScheduledThisYear(c.customerId, c.type);
              if (rec) updatedSchedStatus[`${c.customerId}_${c.type}`] = rec;
            }
            setScheduledMap(updatedSchedStatus);
          }
        }).catch(err => console.warn('[AUTO-SCHEDULE] Background schedule notice:', err));
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadData();
  }, [refreshKey]);

  const activeCelebrations = activeRange === 'today'
    ? celebrations7Days.filter(c => c.isToday)
    : activeRange === '7'
      ? celebrations7Days
      : celebrations30Days;

  const handleQueueAllWishes = async () => {
    const todayWishes = celebrations7Days.filter(c => c.isToday);
    if (todayWishes.length === 0) {
      showToast('No birthday or anniversary celebrations today to queue', 'info');
      return;
    }

    let count = 0;
    for (const celeb of todayWishes) {
      if (celeb.mobile) {
        await queueMessage({
          customerId: celeb.customerId,
          customerName: celeb.customerName,
          mobile: celeb.mobile,
          channel: 'SMS',
          message: generateWishMessage(celeb),
          status: 'PENDING'
        });
        count++;
      }
    }
    showToast(`Queued ${count} official DLT celebration messages into Message Queue!`, 'success');
  };

  const handleSendLiveSms = async (celeb) => {
    const uniqueActionKey = `${celeb.customerId}_${celeb.type}`;
    try {
      setSendingSmsKey(uniqueActionKey);
      const outcome = await dispatchCelebrationWishSMS(celeb);
      if (outcome.success) {
        showToast(`✨ DLT SMS delivered to ${celeb.customerName} via AX-KARJEW-S! Cost: ₹0.25`, 'success');
        triggerRefresh();
      } else {
        showToast(outcome.error || 'Failed to dispatch SMS', 'warning');
      }
    } catch (err) {
      showToast(`SMS error: ${err.message}`, 'error');
    } finally {
      setSendingSmsKey(null);
    }
  };

  const handleScheduleFast2Sms = async (celeb) => {
    const uniqueActionKey = `${celeb.customerId}_${celeb.type}`;
    try {
      setSchedulingSmsKey(uniqueActionKey);
      const outcome = await scheduleCelebrationWishSMS(celeb);
      if (outcome.success) {
        setScheduledMap(prev => ({
          ...prev,
          [uniqueActionKey]: {
            requestId: outcome.res?.request_id || 'OK',
            scheduleTime: outcome.scheduleTimeStr || '10:00 AM'
          }
        }));
        showToast(`⏰ Scheduled on Fast2SMS cloud for ${outcome.scheduleTimeStr} (Req ID: ${outcome.res?.request_id || 'OK'})! Delivers automatically at 10:00 AM.`, 'success');
        if (triggerRefresh) triggerRefresh();
      } else {
        showToast(outcome.error || 'Failed to schedule SMS on Fast2SMS', 'warning');
      }
    } catch (err) {
      showToast(`Scheduling error: ${err.message}`, 'error');
    } finally {
      setSchedulingSmsKey(null);
    }
  };

  const handleScheduleAllUpcoming = async () => {
    // Schedule all unscheduled celebrations in current active view
    const toSchedule = activeCelebrations.filter(c => c.mobile && !scheduledMap[`${c.customerId}_${c.type}`]);
    if (toSchedule.length === 0) {
      showToast('All celebrations with mobile numbers in this view are already scheduled on Fast2SMS!', 'info');
      return;
    }

    const estimatedCost = (toSchedule.length * 0.25).toFixed(2);
    openConfirm(
      'Schedule All on Fast2SMS Cloud',
      `Schedule ${toSchedule.length} upcoming greeting(s) on Fast2SMS Cloud? They will deliver automatically at 10:00 AM on each customer's birthday/anniversary date via registered Airtel DLT template. Total estimated cost: ₹${estimatedCost}.`,
      async () => {
        let successCount = 0;
        let skipCount = 0;
        setLoading(true);
        try {
          for (let i = 0; i < toSchedule.length; i++) {
            const celeb = toSchedule[i];
            if (i > 0) {
              await new Promise(r => setTimeout(r, 350)); // Fast2SMS rate-limit safe delay
            }
            const outcome = await scheduleCelebrationWishSMS(celeb);
            if (outcome.success) {
              successCount++;
              setScheduledMap(prev => ({
                ...prev,
                [`${celeb.customerId}_${celeb.type}`]: {
                  requestId: outcome.res?.request_id || 'OK',
                  scheduleTime: outcome.scheduleTimeStr || '10:00 AM'
                }
              }));
            } else {
              skipCount++;
            }
          }
          showToast(`⏰ Successfully scheduled ${successCount} greetings on Fast2SMS cloud! (${skipCount} skipped)`, 'success');
          if (triggerRefresh) triggerRefresh();
        } catch (err) {
          showToast(`Error during bulk scheduling: ${err.message}`, 'error');
        } finally {
          setLoading(false);
        }
      }
    );
  };

  const unscheduledUpcomingCount = activeCelebrations.filter(c => c.mobile && !scheduledMap[`${c.customerId}_${c.type}`]).length;

  const copyMessage = (celeb) => {
    const text = generateWishMessage(celeb);
    navigator.clipboard.writeText(text);
    showToast('Official DLT greeting message copied to clipboard!', 'info');
  };

  return (
    <div>
      {/* Header Banner */}
      <div className="card-header" style={{ marginBottom: '16px', flexWrap: 'wrap', gap: '12px' }}>
        <div>
          <h2 className="card-title" style={{ fontSize: '1.5rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Cake size={22} color="var(--color-gold)" /> Customer Birthdays & Anniversaries
          </h2>
          <p className="card-subtitle">
            Strengthen customer loyalty by sending timely greetings using registered Airtel DLT templates (Header: AX-KARJEW-S • ₹0.25/SMS).
          </p>
        </div>

        <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
          <button
            className="btn btn-secondary"
            onClick={handleScheduleAllUpcoming}
            disabled={loading || unscheduledUpcomingCount === 0}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              border: unscheduledUpcomingCount > 0 ? '1px solid var(--color-gold)' : '1px solid var(--border-color)',
              color: unscheduledUpcomingCount > 0 ? 'var(--color-gold)' : 'var(--text-muted)',
              background: unscheduledUpcomingCount > 0 ? 'rgba(212, 175, 55, 0.12)' : 'transparent',
              fontWeight: 600,
              cursor: unscheduledUpcomingCount > 0 ? 'pointer' : 'default'
            }}
            title="Schedule upcoming celebrations directly on Fast2SMS cloud to deliver at 10:00 AM on each celebration date (even if PC is closed!)"
          >
            {unscheduledUpcomingCount > 0 ? (
              <>
                <Clock size={15} /> Schedule All ({unscheduledUpcomingCount}) on Fast2SMS Cloud (10:00 AM)
              </>
            ) : (
              <>
                <CheckCircle2 size={15} color="var(--color-success)" /> All Celebrations Scheduled on Fast2SMS
              </>
            )}
          </button>
          <button
            className="btn btn-secondary"
            onClick={() => setActiveView && setActiveView('messages')}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontWeight: 600 }}
            title="Open Message Queue to view scheduled messages in CRM"
          >
            <Clock size={15} color="var(--color-gold)" /> Scheduled Messages
          </button>
          <button className="btn btn-primary" onClick={handleQueueAllWishes}>
            <Send size={15} /> Queue Today's Wishes
          </button>
        </div>
      </div>

      {/* DLT Info Strip */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          flexWrap: 'wrap',
          gap: '10px',
          padding: '8px 14px',
          background: 'var(--bg-secondary)',
          border: '1px solid var(--border-color-subtle)',
          borderRadius: '8px',
          marginBottom: '20px',
          fontSize: '0.8rem',
          color: 'var(--text-muted)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <ShieldCheck size={16} color="var(--color-gold)" />
          <span style={{ fontWeight: 600, color: 'var(--text-main)' }}>Official DLT Compliant:</span>
          <span>Anniversary (ID: <code>1077444700069703713</code> with Anniversary Number)</span>
          <span>•</span>
          <span>Birthday (ID: <code>1077296270060683385</code>)</span>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <span className="badge badge-success" style={{ fontWeight: 700 }}>AX-KARJEW-S</span>
          <span style={{ color: 'var(--color-gold)', fontWeight: 600 }}>₹0.25 / SMS</span>
          <span style={{ color: 'var(--border-color)' }}>|</span>
          <a
            href="https://www.fast2sms.com/app/delivery%20reports/sms/schedule"
            target="_blank"
            rel="noreferrer"
            style={{
              color: 'var(--color-gold)',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              textDecoration: 'none',
              fontSize: '0.75rem',
              fontWeight: 600
            }}
            title="Open Fast2SMS Scheduled Delivery Reports in browser"
          >
            Fast2SMS Cloud Portal <ExternalLink size={12} />
          </a>
        </div>
      </div>

      {/* Stats and Filter Tabs */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '24px' }}>
        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: activeRange === 'today' ? 'var(--color-gold)' : 'var(--border-color-subtle)',
            background: activeRange === 'today' ? 'var(--color-gold-dim)' : 'var(--bg-card)'
          }}
          onClick={() => setActiveRange('today')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Celebrations Today</span>
          <h3 style={{ fontSize: '1.6rem', color: 'var(--color-gold)', margin: '4px 0' }}>
            {celebrations7Days.filter(c => c.isToday).length}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--color-success)' }}>Instant action required</span>
        </div>

        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: activeRange === '7' ? 'var(--color-gold)' : 'var(--border-color-subtle)',
            background: activeRange === '7' ? 'var(--color-gold-dim)' : 'var(--bg-card)'
          }}
          onClick={() => setActiveRange('7')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Next 7 Days</span>
          <h3 style={{ fontSize: '1.6rem', color: 'var(--color-cream)', margin: '4px 0' }}>
            {celebrations7Days.length}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Upcoming greetings</span>
        </div>

        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: activeRange === '30' ? 'var(--color-gold)' : 'var(--border-color-subtle)',
            background: activeRange === '30' ? 'var(--color-gold-dim)' : 'var(--bg-card)'
          }}
          onClick={() => setActiveRange('30')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Next 30 Days</span>
          <h3 style={{ fontSize: '1.6rem', color: 'var(--color-cream)', margin: '4px 0' }}>
            {celebrations30Days.length}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Monthly plan</span>
        </div>
      </div>

      {/* Celebrations Grid / List */}
      <div className="card" style={{ padding: '0' }}>
        <div className="table-container">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Event Type & Milestone</th>
                <th>Event Date (DD/MM)</th>
                <th>Timeline</th>
                <th>Official Airtel DLT Greeting Preview</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {activeCelebrations.length === 0 ? (
                <tr>
                  <td colSpan="6" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    No celebrations found in this time range.
                  </td>
                </tr>
              ) : (
                activeCelebrations.map((c, i) => (
                  <tr key={i}>
                    <td>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                        {c.photoUrl ? (
                          <img src={c.photoUrl} alt={c.customerName || 'Customer'} className="customer-avatar-sm" />
                        ) : (
                          <div className="customer-avatar-sm">
                            {(c.customerName || 'KJ').slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <div>
                          <div
                            style={{ fontWeight: 600, color: 'var(--color-gold)', cursor: 'pointer' }}
                            onClick={() => setActiveCustomerProfileId(c.customerId)}
                          >
                            {c.customerName || 'Valued Customer'}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                            {c.mobile || 'No Mobile'} {c.city ? `• ${c.city}` : ''}
                          </div>
                        </div>
                      </div>
                    </td>

                    <td>
                      <span className={`badge ${c.type === 'BIRTHDAY' ? 'badge-info' : 'badge-gold'}`} style={{ fontWeight: 700, letterSpacing: '0.3px' }}>
                        {c.type === 'BIRTHDAY'
                          ? (c.ageOrdinal ? `🎂 ${c.ageOrdinal} BIRTHDAY` : '🎂 BIRTHDAY')
                          : (c.anniversaryOrdinal ? `💍 ${c.anniversaryOrdinal} ANNIVERSARY` : '💍 ANNIVERSARY')}
                      </span>
                      {c.anniversaryNumber && (
                        <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: '3px' }}>
                          Year {c.anniversaryNumber} Celebration
                        </div>
                      )}
                    </td>

                    <td style={{ fontWeight: 600, color: 'var(--color-cream)' }}>
                      {c.eventDate}
                    </td>

                    <td>
                      {c.isToday ? (
                        <span className="badge badge-success" style={{ fontWeight: 700 }}>
                          🎉 TODAY
                        </span>
                      ) : (
                        <span style={{ color: 'var(--text-secondary)' }}>
                          In {c.daysLeft} days
                        </span>
                      )}
                    </td>

                    <td style={{ maxWidth: '340px' }}>
                      <div style={{ fontSize: '0.8rem', color: 'var(--text-main)', lineHeight: 1.4, wordBreak: 'break-word' }}>
                        {generateWishMessage(c)}
                      </div>
                      <div style={{ display: 'flex', gap: '6px', alignItems: 'center', marginTop: '4px', flexWrap: 'wrap' }}>
                        <span style={{ fontSize: '0.68rem', color: 'var(--color-gold)', background: 'var(--bg-secondary)', padding: '1px 6px', borderRadius: '4px', border: '1px solid var(--border-color-subtle)' }}>
                          ✓ Airtel DLT: {c.type === 'ANNIVERSARY' ? '1077444700069703713' : '1077296270060683385'}
                        </span>
                        <span style={{ fontSize: '0.68rem', color: 'var(--color-success)', fontWeight: 600 }}>
                          ₹0.25 • AX-KARJEW-S
                        </span>
                        {scheduledMap[`${c.customerId}_${c.type}`] && (
                          <span className="badge badge-info" style={{ fontSize: '0.68rem', display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                            <Clock size={10} /> Fast2SMS Cloud: {scheduledMap[`${c.customerId}_${c.type}`].scheduleTime || '10:00 AM'}
                          </span>
                        )}
                      </div>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px', alignItems: 'center' }}>
                        {scheduledMap[`${c.customerId}_${c.type}`] ? (
                          <span
                            className="badge badge-success"
                            style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', padding: '6px 10px', fontSize: '0.74rem' }}
                            title={`Already scheduled on Fast2SMS cloud (Req ID: ${scheduledMap[`${c.customerId}_${c.type}`].requestId || 'OK'}). Fast2SMS will deliver automatically at 10:00 AM.`}
                          >
                            <CheckCircle2 size={12} /> Scheduled
                          </span>
                        ) : (
                          <button
                            className="btn btn-secondary btn-sm"
                            style={{
                              border: '1px solid var(--border-color)',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '4px',
                              padding: '5px 8px',
                              color: 'var(--color-gold)',
                              fontWeight: 600
                            }}
                            onClick={() => handleScheduleFast2Sms(c)}
                            disabled={schedulingSmsKey === `${c.customerId}_${c.type}`}
                            title="Schedule on Fast2SMS cloud to automatically send at 10:00 AM on celebration date (even if PC is shut down!)"
                          >
                            <Clock size={12} /> {schedulingSmsKey === `${c.customerId}_${c.type}` ? 'Scheduling...' : 'Schedule Fast2SMS'}
                          </button>
                        )}
                        <button
                          className="btn btn-primary btn-sm"
                          style={{
                            background: 'linear-gradient(135deg, #d4af37 0%, #aa820a 100%)',
                            color: '#1a1005',
                            fontWeight: 700,
                            border: 'none',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '5px 10px'
                          }}
                          onClick={() => handleSendLiveSms(c)}
                          disabled={sendingSmsKey === `${c.customerId}_${c.type}`}
                          title="Send Immediately via Fast2SMS Header AX-KARJEW-S (Cost: ₹0.25)"
                        >
                          <Send size={12} /> {sendingSmsKey === `${c.customerId}_${c.type}` ? 'Sending...' : 'Send Now'}
                        </button>
                        <button
                          className="btn btn-success btn-sm"
                          onClick={() => openWhatsAppWish(c)}
                          title="Send Direct WhatsApp Greeting"
                          style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                        >
                          <MessageCircle size={13} /> WhatsApp
                        </button>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => copyMessage(c)}
                          title="Copy Official DLT Greeting"
                        >
                          <Copy size={13} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
