/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - CAMPAIGN & MESSAGE QUEUE SERVICE
   ========================================================================== */

import { getAllRecords, putRecord, getRecord, deleteRecord, clearStore } from '../db/database.js';

export async function getAllMessages() {
  const messages = await getAllRecords('messages');
  return messages.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function queueMessage(data) {
  const id = data.id || `MSG-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
  const now = new Date().toISOString();

  const record = {
    id: id,
    customerId: data.customerId || '',
    customerName: data.customerName || 'Customer',
    mobile: data.mobile || '',
    channel: data.channel || 'WHATSAPP', // SMS or WHATSAPP
    message: data.message || '',
    status: data.status || 'PENDING', // PENDING, SENT, FAILED
    campaignId: data.campaignId || '',
    scheduledAt: data.scheduledAt || now,
    createdAt: now,
    sentAt: null
  };

  await putRecord('messages', record);
  return record;
}

export async function markMessageStatus(id, status, extra = null) {
  const record = await getRecord('messages', id);
  if (!record) return null;

  record.status = status;
  if (status === 'SENT') {
    record.sentAt = new Date().toISOString();
  }
  if (extra) {
    if (typeof extra === 'string') {
      record.error = extra;
    } else {
      Object.assign(record, extra);
    }
  }

  await putRecord('messages', record);
  return record;
}

export async function removeMessage(id) {
  return await deleteRecord('messages', id);
}

export async function clearAllMessages() {
  return await clearStore('messages');
}

export async function broadcastCampaign({ title, messageTemplate, targetAudience, customers = [], channel = 'WHATSAPP' }) {
  const campaignId = `CAMP-${Date.now()}`;
  const now = new Date().toISOString();

  let targetCustomers = [...customers];

  if (targetAudience === 'VIP_DIAMOND') {
    targetCustomers = targetCustomers.filter(c => c.tier === 'DIAMOND');
  } else if (targetAudience === 'VIP_GOLD') {
    targetCustomers = targetCustomers.filter(c => c.tier === 'GOLD' || c.tier === 'DIAMOND');
  } else if (targetAudience === 'SOLAPUR_ONLY') {
    targetCustomers = targetCustomers.filter(c => (c.city || '').toLowerCase().includes('solapur'));
  }

  let queuedCount = 0;
  for (const cust of targetCustomers) {
    if (!cust.mobile) continue;

    // Personalize template
    const personalizedText = messageTemplate
      .replace(/{customer_name}/g, cust.name || 'Valued Customer')
      .replace(/{shop_name}/g, 'Karajgikar Jewellers')
      .replace(/{city}/g, cust.city || 'Solapur');

    await queueMessage({
      customerId: cust.id,
      customerName: cust.name,
      mobile: cust.mobile,
      channel: channel,
      message: personalizedText,
      campaignId: campaignId,
      status: 'PENDING'
    });
    queuedCount++;
  }

  // Save campaign record
  await putRecord('campaigns', {
    id: campaignId,
    title: title,
    targetAudience: targetAudience,
    channel: channel,
    recipientCount: queuedCount,
    status: 'QUEUED',
    createdAt: now
  });

  return { campaignId, queuedCount };
}

export async function getAllCampaigns() {
  const campaigns = await getAllRecords('campaigns');
  return (campaigns || []).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
}

export async function deleteCampaign(id) {
  return await deleteRecord('campaigns', id);
}

// =============================================================================
// AIRTEL DLT APPROVED TEMPLATES & SENDER ID CONFIGURATION
// Header: KARJEW
// =============================================================================
export const DLT_CONFIG = {
  senderId: 'KARJEW',
  templates: {
    thankYou: {
      id: '1077379820060728135',
      name: 'Karajgikar jewellers Thank you SMS',
      type: 'Service Implicit',
      format: (name) => `Dear ${name || 'Customer'}, thank you for shopping with Karajgikar Jewellers! We look forward to serving you again. Visit us soon! - Karajgikar Jewellers, Solapur`
    },
    anniversary: {
      id: '1077444700069703713',
      name: 'Karajgikar Jewellers Anniversary Wishes',
      type: 'Promotional',
      format: (name) => `Dear ${name || 'Customer'}, wishing you a very Happy Anniversary! May your journey together be filled with love and happiness. - Karajgikar Jewellers, Solapur`
    },
    birthday: {
      id: '1077296270060683385',
      name: 'Karajgikar Jewellers Birthday Wishes',
      type: 'Promotional',
      format: (name) => `Dear ${name || 'Customer'}, wishing you a very Happy Birthday! May your day be filled with joy and happiness. - Karajgikar Jewellers, Solapur.`
    },
    festival: {
      id: '1077080110059255976',
      name: 'Karajgikar Jewellers Festival Wishes',
      type: 'Promotional',
      format: (festName) => `Wishing you a Happy ${festName || 'Festival'}! May this special occasion bring happiness, prosperity and success to you and your family. Best wishes from Karajgikar Jewellers, Solapur.`
    }
  }
};

/**
 * Dispatch an SMS directly via local Fast2SMS bridge (with automatic DLT + Quick route fallback)
 */
export async function sendFast2SMSSMS(numbers, message, dltOptions = null) {
  const origin = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) ? window.location.origin : 'http://localhost:5173';
  try {
    const res = await fetch(`${origin}/api/fast2sms/send`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ numbers, message, ...dltOptions })
    });
    return await res.json();
  } catch (err) {
    fetch(`${origin}/api/logs/client`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        level: 'ERROR',
        category: 'SMS',
        code: 'CLIENT_SMS_FETCH_ERROR',
        message: `Browser failed to reach local SMS bridge (${origin}): ${err.message}`,
        hint: 'Ensure Karajgikar Jewellers CRM server is running on port 5173 and not blocked by firewall.'
      })
    }).catch(() => { });
    return { return: false, error: err.message };
  }
}

/**
 * Deduplication helper for invoice / bill Thank You SMS
 */
export async function hasBillSMSSent(billId) {
  if (!billId) return false;
  try {
    const key = `bill_sms_sent_${billId}`;
    const rec = await getRecord('settings', key);
    return !!rec;
  } catch (e) {
    return false;
  }
}

export async function markBillSMSSent(billId) {
  if (!billId) return;
  try {
    const key = `bill_sms_sent_${billId}`;
    await putRecord('settings', { key, billId, sentAt: new Date().toISOString() });
  } catch (e) { }
}

/**
 * High-level DLT Dispatch Helpers
 */
export async function sendThankYouSMS(mobile, customerName, billNumber = null, extraOptions = {}) {
  if (billNumber) {
    const alreadySent = await hasBillSMSSent(billNumber);
    if (alreadySent) {
      console.log(`[DLT SMS] Invoice SMS already sent for bill #${billNumber}, skipping duplicate.`);
      return { return: false, duplicate: true };
    }
  }

  const t = DLT_CONFIG.templates.thankYou;
  const name = customerName || 'Valued Customer';
  const fullText = t.format(name);
  const res = await sendFast2SMSSMS(mobile, fullText, {
    sender_id: DLT_CONFIG.senderId,
    template_id: t.id,
    variables_values: name,
    billNumber: billNumber,
    autoSms: Boolean(extraOptions && extraOptions.autoSms)
  });

  if (res && res.return && billNumber) {
    await markBillSMSSent(billNumber);
  }
  return res;
}

export async function sendAnniversarySMS(mobile, customerName) {
  const t = DLT_CONFIG.templates.anniversary;
  const name = customerName || 'Valued Customer';
  const fullText = t.format(name);
  return await sendFast2SMSSMS(mobile, fullText, {
    sender_id: DLT_CONFIG.senderId,
    template_id: t.id,
    variables_values: name
  });
}

export async function sendBirthdaySMS(mobile, customerName) {
  const t = DLT_CONFIG.templates.birthday;
  const name = customerName || 'Valued Customer';
  const fullText = t.format(name);
  return await sendFast2SMSSMS(mobile, fullText, {
    sender_id: DLT_CONFIG.senderId,
    template_id: t.id,
    variables_values: name
  });
}

export async function sendFestivalSMS(mobile, festivalName) {
  const t = DLT_CONFIG.templates.festival;
  const fest = festivalName || 'Festive Season';
  const fullText = t.format(fest);
  return await sendFast2SMSSMS(mobile, fullText, {
    sender_id: DLT_CONFIG.senderId,
    template_id: t.id,
    variables_values: fest
  });
}

/**
 * Converts a JS Date or date string to Fast2SMS schedule_time format: "DD-MM-YYYY-HH-MM"
 */
export function formatFast2SMSScheduleTime(dateInput) {
  if (!dateInput) return null;
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return null;

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');

  return `${day}-${month}-${year}-${hours}-${minutes}`;
}

/**
 * Schedule an SMS on Fast2SMS cloud servers
 */
export async function scheduleFast2SMSSMS(numbers, message, scheduleDateTime, dltOptions = null) {
  const scheduleTimeStr = typeof scheduleDateTime === 'string' && scheduleDateTime.includes('-') && scheduleDateTime.length >= 16
    ? scheduleDateTime
    : formatFast2SMSScheduleTime(scheduleDateTime);

  return await sendFast2SMSSMS(numbers, message, {
    ...dltOptions,
    schedule_time: scheduleTimeStr
  });
}

export async function scheduleBirthdaySMS(mobile, customerName, scheduleDateTime) {
  const t = DLT_CONFIG.templates.birthday;
  const name = customerName || 'Valued Customer';
  const fullText = t.format(name);
  return await scheduleFast2SMSSMS(mobile, fullText, scheduleDateTime, {
    sender_id: DLT_CONFIG.senderId,
    template_id: t.id,
    variables_values: name
  });
}

export async function scheduleAnniversarySMS(mobile, customerName, scheduleDateTime) {
  const t = DLT_CONFIG.templates.anniversary;
  const name = customerName || 'Valued Customer';
  const fullText = t.format(name);
  return await scheduleFast2SMSSMS(mobile, fullText, scheduleDateTime, {
    sender_id: DLT_CONFIG.senderId,
    template_id: t.id,
    variables_values: name
  });
}

/**
 * Get current Fast2SMS wallet balance
 */
export async function getFast2SMSBalance() {
  try {
    const origin = (typeof window !== 'undefined' && window.location && window.location.origin && window.location.origin.startsWith('http')) ? window.location.origin : 'http://localhost:5173';
    const res = await fetch(`${origin}/api/fast2sms/balance`);
    return await res.json();
  } catch (err) {
    return { return: false, error: err.message };
  }
}
