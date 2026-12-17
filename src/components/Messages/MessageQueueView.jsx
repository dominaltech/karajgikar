/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - MESSAGE QUEUE (MessageQueueView.jsx)
   Compatible with the local automated SMS / WhatsApp Gateway
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import {
  getAllMessages,
  markMessageStatus,
  removeMessage,
  clearAllMessages,
  getAllCampaigns,
  sendFast2SMSSMS,
  scheduleFast2SMSSMS,
  formatFast2SMSScheduleTime
} from '../../services/campaignService.js';
import {
  MessageSquare,
  Send,
  Trash2,
  Copy,
  CheckCircle,
  Clock,
  AlertCircle,
  ExternalLink,
  RefreshCw,
  Sparkles,
  Filter,
  CheckCheck,
  Calendar,
  X,
  CheckCircle2
} from 'lucide-react';

export default function MessageQueueView() {
  const { refreshKey, triggerRefresh, openConfirm, showToast, setActiveView } = useCRM();

  const [messages, setMessages] = useState([]);
  const [campaigns, setCampaigns] = useState([]);
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterChannel, setFilterChannel] = useState('ALL');
  const [filterCampaign, setFilterCampaign] = useState('ALL');
  const [loading, setLoading] = useState(true);
  const [schedulingMsg, setSchedulingMsg] = useState(null);
  const [scheduleDateVal, setScheduleDateVal] = useState('');
  const [isSubmittingSchedule, setIsSubmittingSchedule] = useState(false);

  useEffect(() => {
    async function loadMessages() {
      try {
        setLoading(true);
        const [msgData, campData] = await Promise.all([
          getAllMessages(),
          getAllCampaigns()
        ]);
        setMessages(msgData || []);
        setCampaigns(campData || []);
      } catch (e) {
        console.error(e);
      } finally {
        setLoading(false);
      }
    }
    loadMessages();
  }, [refreshKey]);

  const handleMarkSent = async (id) => {
    await markMessageStatus(id, 'SENT');
    showToast('Message marked as SENT', 'success');
    triggerRefresh();
  };

  const handleMarkAllPendingSent = async () => {
    const pendingList = messages.filter(m => m.status === 'PENDING');
    if (pendingList.length === 0) {
      showToast('No pending messages in queue', 'info');
      return;
    }

    openConfirm(
      'Mark All Pending as Delivered',
      `Mark all ${pendingList.length} pending SMS & WhatsApp messages as successfully delivered?`,
      async () => {
        for (const msg of pendingList) {
          await markMessageStatus(msg.id, 'SENT');
        }
        showToast(`Marked ${pendingList.length} messages as SENT!`, 'success');
        triggerRefresh();
      }
    );
  };

  const handleDelete = (msg) => {
    openConfirm('Delete Queued Message', 'Are you sure you want to delete this message record?', async () => {
      await removeMessage(msg.id);
      showToast('Message removed', 'success');
      triggerRefresh();
    });
  };

  const handleClearAll = () => {
    openConfirm('Clear All Messages', 'Are you sure you want to completely clear the entire message queue history?', async () => {
      await clearAllMessages();
      showToast('Message queue cleared', 'success');
      triggerRefresh();
    });
  };

  const handleSendViaWhatsApp = async (msg) => {
    const cleanMobile = (msg.mobile || '').replace(/\D/g, '');
    const phone = cleanMobile.startsWith('91') ? cleanMobile : `91${cleanMobile}`;
    const text = encodeURIComponent(msg.message || '');
    window.open(`https://wa.me/${phone}?text=${text}`, '_blank');
    await markMessageStatus(msg.id, 'SENT');
    triggerRefresh();
  };

  const handleSendViaFast2SMS = async (msg) => {
    if (!msg.mobile) {
      showToast('No mobile number for this recipient', 'warning');
      return;
    }
    try {
      const res = await sendFast2SMSSMS(msg.mobile, msg.message);
      if (res && res.return) {
        await markMessageStatus(msg.id, 'SENT');
        showToast(`✨ SMS dispatched to ${msg.mobile} via Fast2SMS!`, 'success');
        triggerRefresh();
      } else {
        showToast(`Fast2SMS notice: ${res.message || res.error || 'Check balance'}`, 'error');
      }
    } catch (e) {
      showToast('Error sending SMS: ' + e.message, 'error');
    }
  };

  const handleOpenScheduleModal = (msg) => {
    setSchedulingMsg(msg);
    const target = new Date();
    target.setDate(target.getDate() + 1);
    target.setHours(10, 0, 0, 0);
    const localIso = new Date(target.getTime() - target.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    setScheduleDateVal(localIso);
  };

  const handleConfirmSchedule = async () => {
    if (!schedulingMsg) return;
    if (!scheduleDateVal) {
      showToast('Please select a valid future date & time', 'warning');
      return;
    }

    const targetDate = new Date(scheduleDateVal);
    if (isNaN(targetDate.getTime()) || targetDate.getTime() <= Date.now() + 60000) {
      showToast('Scheduled time must be at least 2 minutes in the future', 'warning');
      return;
    }

    try {
      setIsSubmittingSchedule(true);
      const scheduleTimeStr = formatFast2SMSScheduleTime(targetDate);
      const res = await scheduleFast2SMSSMS(schedulingMsg.mobile, schedulingMsg.message, scheduleTimeStr);
      if (res && res.return) {
        await markMessageStatus(schedulingMsg.id, 'SCHEDULED', {
          fast2smsRequestId: res.request_id || '',
          scheduledAt: targetDate.toISOString(),
          scheduleTimeStr: scheduleTimeStr
        });
        showToast(`⏰ Scheduled on Fast2SMS cloud for ${scheduleTimeStr}! (Req ID: ${res.request_id || 'OK'})`, 'success');
        setSchedulingMsg(null);
        triggerRefresh();
      } else {
        showToast(`Fast2SMS notice: ${res.message || res.error || 'Check schedule format'}`, 'error');
      }
    } catch (err) {
      showToast('Scheduling error: ' + err.message, 'error');
    } finally {
      setIsSubmittingSchedule(false);
    }
  };

  const copyMessage = (msg) => {
    navigator.clipboard.writeText(msg.message);
    showToast('Message copied to clipboard', 'info');
  };

  const filteredMessages = messages.filter(m => {
    const matchStatus = filterStatus === 'ALL' || m.status === filterStatus;
    const matchChannel = filterChannel === 'ALL' || m.channel === filterChannel;
    const matchCampaign = filterCampaign === 'ALL' || m.campaignId === filterCampaign;
    return matchStatus && matchChannel && matchCampaign;
  });

  const pendingCount = messages.filter(m => m.status === 'PENDING').length;
  const scheduledCount = messages.filter(m => m.status === 'SCHEDULED').length;
  const sentCount = messages.filter(m => m.status === 'SENT').length;

  return (
    <div>
      {/* Header Banner */}
      <div className="card-header" style={{ marginBottom: '20px' }}>
        <div>
          <h2 className="card-title" style={{ fontSize: '1.5rem' }}>
            <MessageSquare size={22} color="var(--color-gold)" /> SMS & WhatsApp Message Queue
          </h2>
          <p className="card-subtitle">
            Gateway queue where outgoing customer campaign texts, birthday wishes, and festival greetings are synchronized.
          </p>
        </div>

        <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
          <button className="btn btn-secondary" onClick={() => setActiveView('festivals')}>
            <Sparkles size={14} /> Festival Schedule
          </button>
          <button className="btn btn-secondary" onClick={() => triggerRefresh()}>
            <RefreshCw size={14} /> Refresh
          </button>
          {pendingCount > 0 && (
            <button className="btn btn-primary" onClick={handleMarkAllPendingSent}>
              <CheckCheck size={14} /> Mark All Pending Sent ({pendingCount})
            </button>
          )}
          <button className="btn btn-secondary" onClick={handleClearAll} style={{ color: 'var(--color-danger)' }}>
            <Trash2 size={14} /> Clear All
          </button>
        </div>
      </div>

      {/* Gateway Live Status Banner */}
      <div
        style={{
          background: 'linear-gradient(135deg, var(--bg-card) 0%, var(--bg-secondary) 100%)',
          border: '1px solid var(--border-color)',
          borderRadius: 'var(--border-radius-md)',
          padding: '16px 20px',
          marginBottom: '20px',
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: '12px'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div style={{ width: '12px', height: '12px', borderRadius: '50%', background: 'var(--color-success)', boxShadow: '0 0 10px var(--color-success)' }}></div>
          <div>
            <strong style={{ color: 'var(--color-gold)', fontSize: '0.95rem' }}>
              SMS & WhatsApp Gateway Integration Active
            </strong>
            <p style={{ fontSize: '0.78rem', color: 'var(--text-secondary)', marginTop: '2px' }}>
              Database: <code>KarajgikarJewellersCRM</code> &bull; Store: <code>messages</code> &bull; Query Index: <code>status = 'PENDING'</code>
            </p>
          </div>
        </div>

        <div style={{ fontSize: '0.84rem', color: 'var(--text-muted)' }}>
          Pending SMS Queue: <strong style={{ color: 'var(--color-warning)', fontSize: '1.1rem' }}>{pendingCount}</strong>
        </div>
      </div>

      {/* Queue Metrics */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '16px', marginBottom: '20px' }}>
        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: filterStatus === 'PENDING' ? 'var(--color-gold)' : 'var(--border-color-subtle)'
          }}
          onClick={() => setFilterStatus(filterStatus === 'PENDING' ? 'ALL' : 'PENDING')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Pending Delivery</span>
          <h3 style={{ fontSize: '1.6rem', color: 'var(--color-warning)', margin: '4px 0' }}>
            {pendingCount}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Awaiting manual or auto dispatch</span>
        </div>

        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: filterStatus === 'SCHEDULED' ? 'var(--color-gold)' : 'var(--border-color-subtle)'
          }}
          onClick={() => setFilterStatus(filterStatus === 'SCHEDULED' ? 'ALL' : 'SCHEDULED')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Scheduled on Cloud</span>
          <h3 style={{ fontSize: '1.6rem', color: '#38BDF8', margin: '4px 0' }}>
            {scheduledCount}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Fast2SMS cloud auto-delivery</span>
        </div>

        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: filterStatus === 'SENT' ? 'var(--color-gold)' : 'var(--border-color-subtle)'
          }}
          onClick={() => setFilterStatus(filterStatus === 'SENT' ? 'ALL' : 'SENT')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Successfully Sent</span>
          <h3 style={{ fontSize: '1.6rem', color: 'var(--color-success)', margin: '4px 0' }}>
            {sentCount}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>Delivered to recipients</span>
        </div>

        <div
          className="card"
          style={{
            cursor: 'pointer',
            borderColor: filterStatus === 'ALL' ? 'var(--color-gold)' : 'var(--border-color-subtle)'
          }}
          onClick={() => setFilterStatus('ALL')}
        >
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Total Messages</span>
          <h3 style={{ fontSize: '1.6rem', color: 'var(--color-cream)', margin: '4px 0' }}>
            {messages.length}
          </h3>
          <span style={{ fontSize: '0.75rem', color: 'var(--text-secondary)' }}>All historical records</span>
        </div>
      </div>

      {/* Filter Toolbar */}
      <div className="card" style={{ padding: '14px 18px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', alignItems: 'center' }}>
          <span style={{ fontSize: '0.82rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '6px' }}>
            <Filter size={14} /> Filter Queue:
          </span>

          {/* Status Filter */}
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '150px', padding: '6px 12px', fontSize: '0.82rem' }}
            value={filterStatus}
            onChange={(e) => setFilterStatus(e.target.value)}
          >
            <option value="ALL">All Statuses ({messages.length})</option>
            <option value="PENDING">⏳ Pending ({pendingCount})</option>
            <option value="SCHEDULED">⏰ Scheduled on Cloud ({scheduledCount})</option>
            <option value="SENT">✅ Sent ({sentCount})</option>
          </select>

          {/* Channel Filter */}
          <select
            className="form-select"
            style={{ width: 'auto', minWidth: '130px', padding: '6px 12px', fontSize: '0.82rem' }}
            value={filterChannel}
            onChange={(e) => setFilterChannel(e.target.value)}
          >
            <option value="ALL">All Channels</option>
            <option value="WHATSAPP">WhatsApp</option>
            <option value="SMS">SMS Gateway</option>
          </select>

          {/* Campaign Filter */}
          {campaigns.length > 0 && (
            <select
              className="form-select"
              style={{ width: 'auto', minWidth: '180px', padding: '6px 12px', fontSize: '0.82rem' }}
              value={filterCampaign}
              onChange={(e) => setFilterCampaign(e.target.value)}
            >
              <option value="ALL">All Broadcast Campaigns</option>
              {campaigns.map(c => (
                <option key={c.id} value={c.id}>
                  {c.title} ({c.recipientCount} msgs)
                </option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Messages Table */}
      <div className="card" style={{ padding: 0 }}>
        <div className="table-container">
          <table className="crm-table">
            <thead>
              <tr>
                <th>Msg ID</th>
                <th>Recipient</th>
                <th>Channel</th>
                <th>Message Content</th>
                <th>Queued At</th>
                <th>Status</th>
                <th style={{ textAlign: 'right' }}>Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredMessages.length === 0 ? (
                <tr>
                  <td colSpan="7" style={{ textAlign: 'center', padding: '40px', color: 'var(--text-muted)' }}>
                    No messages in the queue matching the filter.
                  </td>
                </tr>
              ) : (
                filteredMessages.map(msg => (
                  <tr key={msg.id}>
                    <td style={{ fontFamily: 'var(--font-mono)', fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {msg.id}
                    </td>

                    <td>
                      <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                        {msg.customerName || 'Customer'}
                      </div>
                      <div style={{ fontSize: '0.75rem', color: 'var(--color-gold)' }}>
                        {msg.mobile || '-'}
                      </div>
                    </td>

                    <td>
                      <span className={`badge ${msg.channel === 'WHATSAPP' ? 'badge-success' : 'badge-gold'}`}>
                        {msg.channel || 'WHATSAPP'}
                      </span>
                    </td>

                    <td style={{ maxWidth: '340px' }}>
                      <p style={{ fontSize: '0.82rem', color: 'var(--text-secondary)', lineHeight: '1.4' }}>
                        {msg.message}
                      </p>
                    </td>

                    <td style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                      {msg.status === 'SCHEDULED' && msg.scheduledAt ? (
                        <div>
                          <span style={{ color: '#38BDF8', fontWeight: 600 }}>⏰ {new Date(msg.scheduledAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' })}</span>
                          {msg.fast2smsRequestId && (
                            <div style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Req: {msg.fast2smsRequestId}</div>
                          )}
                        </div>
                      ) : (
                        msg.createdAt ? new Date(msg.createdAt).toLocaleString([], { dateStyle: 'short', timeStyle: 'short' }) : '-'
                      )}
                    </td>

                    <td>
                      <span className={`badge ${msg.status === 'SENT' ? 'badge-success' : msg.status === 'SCHEDULED' ? 'badge-info' : msg.status === 'FAILED' ? 'badge-danger' : 'badge-warning'}`}>
                        {msg.status === 'SCHEDULED' ? '⏰ SCHEDULED' : msg.status}
                      </span>
                    </td>

                    <td style={{ textAlign: 'right' }}>
                      <div style={{ display: 'inline-flex', gap: '6px' }}>
                        <button
                          className="btn btn-secondary btn-sm"
                          onClick={() => copyMessage(msg)}
                          title="Copy Message Text"
                        >
                          <Copy size={13} />
                        </button>
                        {msg.channel === 'WHATSAPP' && (
                          <button
                            className="btn btn-success btn-sm"
                            onClick={() => handleSendViaWhatsApp(msg)}
                            title="Launch WhatsApp Web"
                          >
                            <ExternalLink size={13} /> Send
                          </button>
                        )}
                        {msg.channel === 'SMS' && msg.status === 'PENDING' && (
                          <>
                            <button
                              className="btn btn-secondary btn-sm"
                              onClick={() => handleOpenScheduleModal(msg)}
                              title="Schedule on Fast2SMS cloud (delivers even if PC is off!)"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: '3px', color: 'var(--color-gold)', fontWeight: 600 }}
                            >
                              <Clock size={12} /> Schedule
                            </button>
                            <button
                              className="btn btn-primary btn-sm"
                              onClick={() => handleSendViaFast2SMS(msg)}
                              title="Dispatch SMS immediately via Fast2SMS"
                            >
                              <Send size={13} /> Send SMS
                            </button>
                          </>
                        )}
                        {msg.status === 'PENDING' && (
                          <button
                            className="btn btn-primary btn-sm"
                            onClick={() => handleMarkSent(msg.id)}
                            title="Mark as Sent"
                          >
                            <CheckCircle size={13} />
                          </button>
                        )}
                        <button
                          className="btn btn-secondary btn-sm"
                          style={{ color: 'var(--color-danger)' }}
                          onClick={() => handleDelete(msg)}
                          title="Delete Message"
                        >
                          <Trash2 size={13} />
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

      {/* Fast2SMS Scheduling Modal */}
      {schedulingMsg && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(0, 0, 0, 0.75)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '16px'
          }}
          onClick={() => setSchedulingMsg(null)}
        >
          <div
            className="card"
            style={{
              width: '100%',
              maxWidth: '460px',
              padding: 0,
              border: '1px solid var(--border-color)',
              boxShadow: '0 12px 36px rgba(0,0,0,0.4)',
              background: 'var(--bg-card)'
            }}
            onClick={e => e.stopPropagation()}
          >
            <div className="card-header" style={{ borderBottom: '1px solid var(--border-color)', padding: '14px 18px' }}>
              <h3 className="card-title" style={{ fontSize: '1.1rem', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <Clock size={18} color="var(--color-gold)" /> Schedule SMS on Fast2SMS Cloud
              </h3>
              <button className="btn-icon" onClick={() => setSchedulingMsg(null)} style={{ background: 'transparent', border: 'none', cursor: 'pointer', color: 'var(--text-muted)' }}>
                <X size={18} />
              </button>
            </div>

            <div style={{ padding: '16px 20px' }}>
              <p style={{ fontSize: '0.85rem', color: 'var(--text-secondary)', marginBottom: '12px' }}>
                Recipient: <strong style={{ color: 'var(--text-main)' }}>{schedulingMsg.customerName || 'Customer'}</strong> ({schedulingMsg.mobile})
              </p>

              <div style={{ background: 'var(--bg-secondary)', padding: '10px 14px', borderRadius: '6px', border: '1px solid var(--border-color-subtle)', marginBottom: '14px' }}>
                <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)', display: 'block', marginBottom: '4px' }}>MESSAGE PREVIEW:</span>
                <p style={{ fontSize: '0.82rem', color: 'var(--text-main)', margin: 0, wordBreak: 'break-word', lineHeight: 1.4 }}>
                  {schedulingMsg.message}
                </p>
              </div>

              <div style={{ marginBottom: '14px' }}>
                <label style={{ fontSize: '0.84rem', fontWeight: 600, color: 'var(--text-main)', display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '6px' }}>
                  <Calendar size={14} color="var(--color-gold)" /> Select Dispatch Date & Time (IST):
                </label>
                <input
                  type="datetime-local"
                  className="form-input"
                  value={scheduleDateVal}
                  onChange={e => setScheduleDateVal(e.target.value)}
                  style={{ width: '100%', fontSize: '0.9rem', padding: '8px 12px' }}
                />
              </div>

              <div style={{ display: 'flex', gap: '8px', marginBottom: '14px', flexWrap: 'wrap' }}>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const tmrw = new Date();
                    tmrw.setDate(tmrw.getDate() + 1);
                    tmrw.setHours(10, 0, 0, 0);
                    const iso = new Date(tmrw.getTime() - tmrw.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                    setScheduleDateVal(iso);
                  }}
                >
                  Tomorrow 10:00 AM
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={() => {
                    const in2h = new Date(Date.now() + 2 * 60 * 60 * 1000);
                    const iso = new Date(in2h.getTime() - in2h.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
                    setScheduleDateVal(iso);
                  }}
                >
                  In 2 Hours
                </button>
              </div>

              <div style={{ background: 'rgba(56, 189, 248, 0.1)', padding: '10px 12px', borderRadius: '6px', border: '1px solid rgba(56, 189, 248, 0.25)', fontSize: '0.78rem', color: '#38BDF8', lineHeight: 1.4 }}>
                💡 <strong>Cloud Guarantee:</strong> Once scheduled, Fast2SMS cloud holds this message and delivers it automatically even if your shop's computer is turned off.
              </div>
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', padding: '12px 18px', borderTop: '1px solid var(--border-color)', background: 'var(--bg-secondary)', borderRadius: '0 0 var(--border-radius-md) var(--border-radius-md)' }}>
              <button className="btn btn-secondary" onClick={() => setSchedulingMsg(null)}>
                Cancel
              </button>
              <button
                className="btn btn-primary"
                onClick={handleConfirmSchedule}
                disabled={isSubmittingSchedule}
                style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                <Clock size={15} /> {isSubmittingSchedule ? 'Scheduling...' : 'Confirm Cloud Schedule'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
