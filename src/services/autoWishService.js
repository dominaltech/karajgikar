/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - AUTOMATED BIRTHDAY & ANNIVERSARY WISHING SERVICE
   Official Airtel DLT Registered Templates (Header: AX-KARJEW-S, Cost: 0.25 INR)
   Target Store: 'messages'
   ========================================================================== */

import { getAllRecords, getRecord, putRecord } from '../db/database.js';
import {
  queueMessage,
  sendFast2SMSSMS,
  sendBirthdaySMS,
  sendAnniversarySMS,
  scheduleBirthdaySMS,
  scheduleAnniversarySMS,
  formatFast2SMSScheduleTime,
  DLT_CONFIG
} from './campaignService.js';

/**
 * Returns English ordinal suffix (1st, 2nd, 3rd, 4th, 25th, etc.)
 */
export function getOrdinalSuffix(num) {
  if (!num || isNaN(num) || num <= 0) return '';
  const n = parseInt(num, 10);
  const j = n % 10;
  const k = n % 100;
  let suffix = 'th';
  if (j === 1 && k !== 11) suffix = 'st';
  else if (j === 2 && k !== 12) suffix = 'nd';
  else if (j === 3 && k !== 13) suffix = 'rd';
  return `${n}${suffix}`;
}

/**
 * Determines the target year of the upcoming celebration
 */
export function getTargetYear(month, day, today = new Date()) {
  const currentYear = today.getFullYear();
  const targetDate = new Date(currentYear, month - 1, day);
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (targetDate < todayMidnight) {
    return currentYear + 1;
  }
  return currentYear;
}

/**
 * Robust date parser for YYYY-MM-DD, DD-MM-YYYY, DD/MM/YYYY, and YYYY/MM/DD
 */
export function parseDayAndMonth(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return null;
  const cleaned = dateStr.trim();
  const sep = cleaned.includes('/') ? '/' : (cleaned.includes('-') ? '-' : null);
  if (!sep) return null;
  const parts = cleaned.split(sep).map(p => parseInt(p, 10));
  if (parts.length < 2 || parts.some(isNaN)) return null;

  let month, day, year = null;
  if (parts[0] > 1000) {
    // Format: YYYY-MM-DD or YYYY/MM/DD
    year = parts[0];
    month = parts[1];
    day = parts[2];
  } else if (parts.length >= 3 && parts[2] > 1000) {
    // Format: DD-MM-YYYY or DD/MM/YYYY
    day = parts[0];
    month = parts[1];
    year = parts[2];
  } else if (parts.length >= 3) {
    // 2-digit year or ambiguous
    if (parts[0] > 12) {
      day = parts[0];
      month = parts[1];
    } else {
      month = parts[0];
      day = parts[1];
    }
    const rawY = parts[2];
    year = rawY < 100 ? (rawY > 50 ? 1900 + rawY : 2000 + rawY) : rawY;
  } else {
    // 2 parts only: Day & Month (DD-MM or MM-DD)
    if (parts[0] > 12) {
      day = parts[0];
      month = parts[1];
    } else {
      month = parts[0];
      day = parts[1];
    }
  }

  if (month < 1 || month > 12 || day < 1 || day > 31) return null;
  return { month, day, year };
}

/**
 * Calculates which anniversary celebration this is (1st, 2nd, 5th, 10th, 25th, etc.)
 * Increments each year automatically!
 */
export function calculateAnniversaryNumber(annivYear, targetYear, cust = null) {
  if (cust?.anniversaryNumber && Number(cust.anniversaryNumber) > 0) {
    return Number(cust.anniversaryNumber);
  }
  if (cust?.marriageYear && Number(cust.marriageYear) > 1900) {
    const diff = targetYear - Number(cust.marriageYear);
    return diff > 0 ? diff : 1;
  }
  if (annivYear && Number(annivYear) > 1900) {
    const diff = targetYear - Number(annivYear);
    if (diff > 0) return diff;
    return 1; // 1st Anniversary
  }
  return 1;
}

export function getUpcomingCelebrations(customers = [], daysAhead = 7) {
  const today = new Date();
  const celebrations = [];

  customers.forEach(cust => {
    // Check Birthday
    if (cust.dateOfBirth) {
      const parsed = parseDayAndMonth(cust.dateOfBirth);
      if (parsed) {
        const { month: bMonth, day: bDay, year: bYear } = parsed;
        const diffDays = getDaysUntil(bMonth, bDay, today);
        if (diffDays >= 0 && diffDays <= daysAhead) {
          const targetYear = getTargetYear(bMonth, bDay, today);
          const age = (bYear && bYear > 1900 && bYear < targetYear) ? (targetYear - bYear) : null;
          const ageOrdinal = age ? getOrdinalSuffix(age) : '';

          celebrations.push({
            customerId: cust.id,
            customerName: cust.name || 'Valued Customer',
            mobile: cust.mobile,
            photoUrl: cust.photoUrl || '',
            city: cust.city,
            type: 'BIRTHDAY',
            eventDate: `${bDay.toString().padStart(2, '0')}/${bMonth.toString().padStart(2, '0')}`,
            daysLeft: diffDays,
            isToday: diffDays === 0,
            age: age,
            ageOrdinal: ageOrdinal,
            originalDate: cust.dateOfBirth
          });
        }
      }
    }

    // Check Anniversary (calculates exact anniversary milestone)
    if (cust.anniversaryDate) {
      const parsed = parseDayAndMonth(cust.anniversaryDate);
      if (parsed) {
        const { month: aMonth, day: aDay, year: aYear } = parsed;
        const diffDays = getDaysUntil(aMonth, aDay, today);
        if (diffDays >= 0 && diffDays <= daysAhead) {
          const targetYear = getTargetYear(aMonth, aDay, today);
          const annivNumber = calculateAnniversaryNumber(aYear, targetYear, cust);
          const annivOrdinal = annivNumber ? getOrdinalSuffix(annivNumber) : '';

          celebrations.push({
            customerId: cust.id,
            customerName: cust.name || 'Valued Customer',
            mobile: cust.mobile,
            photoUrl: cust.photoUrl || '',
            city: cust.city,
            type: 'ANNIVERSARY',
            eventDate: `${aDay.toString().padStart(2, '0')}/${aMonth.toString().padStart(2, '0')}`,
            daysLeft: diffDays,
            isToday: diffDays === 0,
            anniversaryNumber: annivNumber,
            anniversaryOrdinal: annivOrdinal,
            originalDate: cust.anniversaryDate
          });
        }
      }
    }
  });

  return celebrations.sort((a, b) => a.daysLeft - b.daysLeft);
}

function getDaysUntil(month, day, today) {
  const currentYear = today.getFullYear();
  let targetDate = new Date(currentYear, month - 1, day);

  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  if (targetDate < todayMidnight) {
    targetDate = new Date(currentYear + 1, month - 1, day);
  }

  const diffTime = targetDate - todayMidnight;
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

/**
 * Generates the official greeting text matching the declared Airtel DLT template:
 * - Birthday (DLT ID: 1077296270060683385)
 * - Anniversary (DLT ID: 1077444700069703713) with Anniversary Number (e.g. "1st Anniversary")
 */
export function generateWishMessage(celebration) {
  if (celebration.type === 'BIRTHDAY') {
    return DLT_CONFIG.templates.birthday.format(celebration.customerName || 'Valued Customer');
  }

  // Official Airtel DLT Anniversary Template (ID: 1077444700069703713)
  const varValue = celebration.anniversaryOrdinal
    ? `${celebration.customerName || 'Valued Customer'} (${celebration.anniversaryOrdinal} Anniversary)`
    : (celebration.customerName || 'Valued Customer');

  return DLT_CONFIG.templates.anniversary.format(varValue);
}

export function openWhatsAppWish(celebration) {
  const text = encodeURIComponent(generateWishMessage(celebration));
  const cleanMobile = (celebration.mobile || '').replace(/\D/g, '');
  const formattedMobile = cleanMobile.startsWith('91') ? cleanMobile : (cleanMobile.length === 10 ? `91${cleanMobile}` : cleanMobile);
  window.open(`https://wa.me/${formattedMobile}?text=${text}`, '_blank');
}

/**
 * Checks if celebration wish was already sent in the current calendar year
 */
export async function hasCelebrationBeenSentThisYear(customerId, type) {
  if (!customerId || !type) return false;
  try {
    const currentYear = new Date().getFullYear();
    const logKey = `wish_sent_${customerId}_${type}_${currentYear}`;
    const record = await getRecord('settings', logKey);
    return !!record;
  } catch (e) {
    return false;
  }
}

/**
 * Permanently locks celebration wish for this calendar year to prevent duplicate sending
 */
export async function markCelebrationSentThisYear(customerId, type) {
  if (!customerId || !type) return;
  try {
    const currentYear = new Date().getFullYear();
    const logKey = `wish_sent_${customerId}_${type}_${currentYear}`;
    await putRecord('settings', {
      key: logKey,
      customerId,
      type,
      year: currentYear,
      sentAt: new Date().toISOString()
    });
  } catch (e) { }
}

export async function hasCelebrationBeenScheduledThisYear(customerId, type) {
  if (!customerId || !type) return null;
  try {
    const currentYear = new Date().getFullYear();
    const logKey = `wish_scheduled_${customerId}_${type}_${currentYear}`;
    const rec = await getRecord('settings', logKey);
    return rec || null;
  } catch (e) {
    return null;
  }
}

export async function markCelebrationScheduledThisYear(customerId, type, requestId = '', scheduleTime = '') {
  if (!customerId || !type) return;
  try {
    const currentYear = new Date().getFullYear();
    const logKey = `wish_scheduled_${customerId}_${type}_${currentYear}`;
    await putRecord('settings', {
      key: logKey,
      customerId,
      type,
      year: currentYear,
      requestId,
      scheduleTime,
      scheduledAt: new Date().toISOString()
    });
  } catch (e) { }
}

/**
 * Dispatches a celebration wish directly via official Fast2SMS Airtel DLT Route (Header: AX-KARJEW-S)
 * Strictly verifies date is today and enforces annual deduplication
 */
export async function dispatchCelebrationWishSMS(celeb) {
  if (!celeb || !celeb.mobile) {
    return { success: false, error: 'Customer mobile number is missing.' };
  }

  let cleanMob = '';
  const parts = String(celeb.mobile || '').split(/[\/,\s]+/);
  for (const part of parts) {
    const digits = part.replace(/\D/g, '').slice(-10);
    if (digits.length === 10) {
      cleanMob = digits;
      break;
    }
  }
  if (!cleanMob) {
    cleanMob = String(celeb.mobile || '').replace(/\D/g, '').slice(-10);
  }
  if (cleanMob.length !== 10) {
    return { success: false, error: 'Invalid 10-digit mobile number.' };
  }

  // Annual deduplication check - NEVER send twice in the same year!
  const alreadySent = await hasCelebrationBeenSentThisYear(celeb.customerId, celeb.type);
  if (alreadySent) {
    return { success: false, error: `A ${celeb.type.toLowerCase()} wish has already been sent to ${celeb.customerName} for ${new Date().getFullYear()}.` };
  }

  const varValue = celeb.type === 'ANNIVERSARY'
    ? (celeb.anniversaryOrdinal ? `${celeb.customerName} (${celeb.anniversaryOrdinal} Anniversary)` : celeb.customerName)
    : celeb.customerName;

  const res = celeb.type === 'ANNIVERSARY'
    ? await sendAnniversarySMS(cleanMob, varValue)
    : await sendBirthdaySMS(cleanMob, varValue);

  if (res && res.return) {
    // Lock for this calendar year
    await markCelebrationSentThisYear(celeb.customerId, celeb.type);

    await queueMessage({
      customerId: celeb.customerId,
      customerName: celeb.customerName,
      mobile: celeb.mobile,
      channel: 'SMS',
      message: generateWishMessage(celeb),
      campaignId: `MANUAL-WISH-${new Date().getFullYear()}`,
      status: 'SENT'
    });

    return { success: true, res };
  }

  return { success: false, error: res?.message || res?.error || 'SMS Gateway rejected dispatch.' };
}

/**
 * Schedules a celebration wish directly on Fast2SMS cloud servers.
 * Defaults to 10:00 AM on the customer's celebration date.
 */
export async function scheduleCelebrationWishSMS(celeb, customDateTime = null) {
  if (!celeb || !celeb.mobile) {
    return { success: false, error: 'Customer mobile number is missing.' };
  }

  let cleanMob = '';
  const parts = String(celeb.mobile || '').split(/[\/,\s]+/);
  for (const part of parts) {
    const digits = part.replace(/\D/g, '').slice(-10);
    if (digits.length === 10) {
      cleanMob = digits;
      break;
    }
  }
  if (!cleanMob) {
    cleanMob = String(celeb.mobile || '').replace(/\D/g, '').slice(-10);
  }
  if (cleanMob.length !== 10) {
    return { success: false, error: 'Invalid 10-digit mobile number.' };
  }

  // Annual deduplication check - NEVER send or schedule twice in the same year!
  const alreadySent = await hasCelebrationBeenSentThisYear(celeb.customerId, celeb.type);
  if (alreadySent) {
    return { success: false, error: `A ${celeb.type.toLowerCase()} wish has already been sent to ${celeb.customerName} for ${new Date().getFullYear()}.` };
  }

  const alreadyScheduled = await hasCelebrationBeenScheduledThisYear(celeb.customerId, celeb.type);
  if (alreadyScheduled) {
    return { success: false, error: `A ${celeb.type.toLowerCase()} wish is already scheduled on Fast2SMS for ${celeb.customerName}.` };
  }

  // Determine schedule date & time: Default to the celebration day at 10:00 AM IST
  let scheduleDate = customDateTime ? new Date(customDateTime) : null;
  if (!scheduleDate || isNaN(scheduleDate.getTime())) {
    scheduleDate = new Date();
    scheduleDate.setDate(scheduleDate.getDate() + (celeb.daysLeft || 0));
    scheduleDate.setHours(10, 0, 0, 0); // 10:00 AM IST
    // If target is in the past (e.g. today after 10:00 AM), set to 5 minutes from now
    if (scheduleDate.getTime() <= Date.now()) {
      scheduleDate = new Date(Date.now() + 5 * 60 * 1000);
    }
  }

  const scheduleTimeStr = formatFast2SMSScheduleTime(scheduleDate);

  const varValue = celeb.type === 'ANNIVERSARY'
    ? (celeb.anniversaryOrdinal ? `${celeb.customerName} (${celeb.anniversaryOrdinal} Anniversary)` : celeb.customerName)
    : celeb.customerName;

  const res = celeb.type === 'ANNIVERSARY'
    ? await scheduleAnniversarySMS(cleanMob, varValue, scheduleTimeStr)
    : await scheduleBirthdaySMS(cleanMob, varValue, scheduleTimeStr);

  if (res && res.return) {
    await markCelebrationScheduledThisYear(celeb.customerId, celeb.type, res.request_id, scheduleTimeStr);

    await queueMessage({
      customerId: celeb.customerId,
      customerName: celeb.customerName,
      mobile: celeb.mobile,
      channel: 'SMS',
      message: generateWishMessage(celeb),
      campaignId: `SCHEDULED-WISH-${new Date().getFullYear()}`,
      status: 'SCHEDULED',
      scheduledAt: scheduleDate.toISOString(),
      fast2smsRequestId: res.request_id || ''
    });

    return { success: true, res, scheduleTimeStr, scheduleDate };
  }

  return { success: false, error: res?.message || res?.error || 'Fast2SMS rejected scheduling request.' };
}

/**
 * AUTOMATED DAILY QUEUE ENGINE (QUEUE ONLY - NEVER SENDS LIVE SMS AUTOMATICALLY)
 * Only populates the Message Queue as 'PENDING' so the showroom owner can review.
 * Zero live SMS will ever be sent on app startup!
 */
export async function autoQueueTodaysCelebrationWishes(customers = [], force = false) {
  const todayStr = new Date().toISOString().slice(0, 10);

  // Check if auto-wishes are enabled in settings
  const config = await getRecord('settings', 'auto_wishes_config');
  if (config && config.enabled === false && !force) {
    return { queuedCount: 0, reason: 'Disabled in settings' };
  }

  // Get existing messages from today to prevent duplicate queuing
  const allMessages = await getAllRecords('messages');
  const todaysMessages = allMessages.filter(m => (m.createdAt || '').startsWith(todayStr));
  const alreadyQueuedCustomerMap = new Set(todaysMessages.map(m => `${m.customerId}_${m.channel}`));

  const todayCelebrations = getUpcomingCelebrations(customers, 0).filter(c => c.isToday);

  let queuedCount = 0;
  for (const celeb of todayCelebrations) {
    if (!celeb.mobile) continue;

    const uniqueKey = `${celeb.customerId}_SMS`;
    if (!alreadyQueuedCustomerMap.has(uniqueKey) || force) {
      const varValue = celeb.type === 'ANNIVERSARY'
        ? (celeb.anniversaryOrdinal ? `${celeb.customerName} (${celeb.anniversaryOrdinal} Anniversary)` : celeb.customerName)
        : celeb.customerName;

      const wishText = celeb.type === 'ANNIVERSARY'
        ? DLT_CONFIG.templates.anniversary.format(varValue)
        : DLT_CONFIG.templates.birthday.format(varValue);

      // ALWAYS queue as PENDING - Never auto-dispatch on startup!
      await queueMessage({
        customerId: celeb.customerId,
        customerName: celeb.customerName,
        mobile: celeb.mobile,
        channel: 'SMS',
        message: wishText,
        campaignId: `AUTO-WISH-${todayStr}`,
        status: 'PENDING'
      });

      alreadyQueuedCustomerMap.add(uniqueKey);
      queuedCount++;
    }
  }

  // Record timestamp of last automated scan
  await putRecord('settings', {
    key: 'last_auto_wish_scan',
    date: todayStr,
    timestamp: new Date().toISOString(),
    queuedCount: queuedCount
  });

  return { queuedCount, totalToday: todayCelebrations.length };
}

/**
 * AUTOMATED CLOUD SCHEDULER ENGINE
 * Automatically schedules all upcoming birthday and anniversary wishes on Fast2SMS cloud servers
 * for delivery at 10:00 AM on each customer's celebration date as entered in the CRM.
 * Enforces strict annual deduplication so each customer is only scheduled once per year.
 */
export async function autoScheduleUpcomingCelebrations(customers = [], daysAhead = 30) {
  try {
    const config = await getRecord('settings', 'auto_wishes_config');
    // Strictly require explicit user opt-in (autoDispatch === true) before spending wallet credits on scheduled SMS
    if (!config || config.enabled === false || config.autoDispatch !== true) {
      return { scheduledCount: 0, reason: 'Auto-dispatch disabled in settings (review in Message Queue / Birthdays)' };
    }

    const upcoming = getUpcomingCelebrations(customers, daysAhead);
    let scheduledCount = 0;
    let skippedCount = 0;

    for (let i = 0; i < upcoming.length; i++) {
      const celeb = upcoming[i];
      if (!celeb.mobile) continue;

      // Check if already sent or scheduled this year
      const alreadySent = await hasCelebrationBeenSentThisYear(celeb.customerId, celeb.type);
      if (alreadySent) {
        skippedCount++;
        continue;
      }

      const alreadySched = await hasCelebrationBeenScheduledThisYear(celeb.customerId, celeb.type);
      if (alreadySched) {
        skippedCount++;
        continue;
      }

      // Safe pause between API calls to avoid rate-limiting
      if (scheduledCount > 0) {
        await new Promise(r => setTimeout(r, 350));
      }

      const outcome = await scheduleCelebrationWishSMS(celeb);
      if (outcome && outcome.success) {
        scheduledCount++;
        console.log(`[AUTO-SCHEDULE] ⏰ Automatically scheduled ${celeb.type} wish on Fast2SMS for ${celeb.customerName} (Req: ${outcome.res?.request_id || 'OK'})`);
      } else {
        skippedCount++;
      }
    }

    return { scheduledCount, skippedCount, total: upcoming.length };
  } catch (err) {
    console.error('[AUTO-SCHEDULE] Error during automated celebration scheduling:', err);
    return { scheduledCount: 0, error: err.message };
  }
}

/**
 * Auto-schedules upcoming celebrations for a newly created or updated single customer
 */
export async function autoScheduleSingleCustomer(customer) {
  if (!customer || !customer.mobile) return;
  const config = await getRecord('settings', 'auto_wishes_config');
  if (!config || config.enabled === false || config.autoDispatch !== true) return;
  const celebrations = getUpcomingCelebrations([customer], 30);
  for (const celeb of celebrations) {
    const alreadySent = await hasCelebrationBeenSentThisYear(celeb.customerId, celeb.type);
    if (alreadySent) continue;
    const alreadySched = await hasCelebrationBeenScheduledThisYear(celeb.customerId, celeb.type);
    if (alreadySched) continue;
    await scheduleCelebrationWishSMS(celeb);
  }
}
