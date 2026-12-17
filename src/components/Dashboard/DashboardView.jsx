/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - DASHBOARD VIEW (DashboardView.jsx)
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getAllCustomers } from '../../services/customerService.js';
import { getAllPurchases } from '../../services/purchaseService.js';
import { getUpcomingCelebrations, openWhatsAppWish } from '../../services/autoWishService.js';
import {
  Users,
  Cake,
  MessageCircle,
  Sparkles
} from 'lucide-react';

export default function DashboardView() {
  const {
    t,
    refreshKey,
    setActiveView,
    showToast
  } = useCRM();

  const [stats, setStats] = useState({
    customersCount: 0,
    purchasesCount: 0,
    wishesCount: 0
  });

  const [upcomingCelebrations, setUpcomingCelebrations] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function loadDashboardData() {
      try {
        setLoading(true);
        const customers = await getAllCustomers();
        const purchases = await getAllPurchases();
        const celebrations = getUpcomingCelebrations(customers, 7);

        setStats({
          customersCount: customers.length,
          purchasesCount: purchases.length,
          wishesCount: celebrations.length
        });

        setUpcomingCelebrations(celebrations);
      } catch (err) {
        console.error('Error loading dashboard:', err);
      } finally {
        setLoading(false);
      }
    }
    loadDashboardData();
  }, [refreshKey]);

  return (
    <div>
      {/* Welcome Banner */}
      <div style={{ marginBottom: '24px' }}>
        <h2 className="card-title" style={{ fontSize: '1.6rem', color: 'var(--text-main)' }}>
          {t('dash_title')}
        </h2>
        <p className="card-subtitle" style={{ fontSize: '0.9rem' }}>
          {t('dash_subtitle')}
        </p>
      </div>

      {/* Metric Stat Cards */}
      <div className="stats-grid" style={{ gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))' }}>
        <div className="stat-card" onClick={() => setActiveView('customers')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon">
            <Users size={26} />
          </div>
          <div className="stat-info">
            <span className="stat-label">{t('stat_customers')}</span>
            <span className="stat-value">{loading && stats.customersCount === 0 ? '...' : stats.customersCount}</span>
            <span className="stat-sub">{t('stat_sub_customers')}</span>
          </div>
        </div>

        <div className="stat-card" onClick={() => setActiveView('birthdays')} style={{ cursor: 'pointer' }}>
          <div className="stat-icon">
            <Cake size={26} />
          </div>
          <div className="stat-info">
            <span className="stat-label">{t('stat_wishes')}</span>
            <span className="stat-value">{loading && stats.wishesCount === 0 ? '...' : stats.wishesCount}</span>
            <span className="stat-sub">{t('stat_sub_wishes')}</span>
          </div>
        </div>
      </div>

      {/* Upcoming Celebrations Section */}
      <div style={{ marginBottom: '28px' }}>
        <div className="card" style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="card-header">
            <div>
              <h3 className="card-title">
                <Cake size={18} color="var(--color-gold)" /> {t('upcoming_celebrations_title')}
              </h3>
              <p className="card-subtitle">{t('upcoming_celebrations_sub')}</p>
            </div>
            <button className="btn btn-secondary btn-sm" onClick={() => setActiveView('birthdays')}>
              View All
            </button>
          </div>

          <div style={{ flex: 1 }}>
            {upcomingCelebrations.length === 0 ? (
              <div style={{ textAlign: 'center', padding: '36px 16px', color: 'var(--text-muted)' }}>
                <Sparkles size={36} color="var(--color-gold)" style={{ margin: '0 auto 10px', display: 'block' }} />
                <strong>{t('no_celebrations_title')}</strong>
                <p style={{ fontSize: '0.82rem', marginTop: '4px' }}>{t('no_celebrations_sub')}</p>
              </div>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                {upcomingCelebrations.slice(0, 5).map(c => (
                  <div
                    key={`${c.customerId}-${c.type}`}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '12px',
                      background: 'var(--bg-tertiary)',
                      borderRadius: 'var(--border-radius-sm)',
                      borderLeft: c.isToday ? '3px solid var(--color-success)' : '3px solid var(--border-color)'
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      {c.photoUrl ? (
                        <img src={c.photoUrl} alt={c.customerName || 'Customer'} className="customer-avatar-sm" />
                      ) : (
                        <div className="customer-avatar-sm">
                          {(c.customerName || 'KJ').slice(0, 2).toUpperCase()}
                        </div>
                      )}
                      <div>
                        <div style={{ fontWeight: 600, color: 'var(--text-main)' }}>
                          {c.customerName || 'Valued Customer'}
                          <span className={`badge ${c.type === 'BIRTHDAY' ? 'badge-info' : 'badge-gold'}`} style={{ marginLeft: '8px' }}>
                            {c.type}
                          </span>
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
                          {c.isToday ? <strong style={{ color: 'var(--color-success)' }}>🎉 TODAY!</strong> : `In ${c.daysLeft} days (${c.eventDate})`}
                        </div>
                      </div>
                    </div>

                    <button
                      className="btn btn-success btn-sm"
                      onClick={() => openWhatsAppWish(c)}
                      title="Send WhatsApp Greeting"
                    >
                      <MessageCircle size={14} /> Wish
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
