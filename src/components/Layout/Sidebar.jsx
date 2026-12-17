/* ==========================================================================
   KARAJGIKAR JEWELLERS CRM - SIDEBAR NAVIGATION (Sidebar.jsx)
   ========================================================================== */

import React, { useState, useEffect } from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { getAllMessages } from '../../services/campaignService.js';
import {
  LayoutDashboard,
  Users,
  ShoppingBag,
  Cake,
  Sparkles,
  UserX,
  MessageSquare,
  FileWarning,
  Settings,
  ChevronLeft,
  ChevronRight
} from 'lucide-react';

export default function Sidebar() {
  const {
    activeView,
    setActiveView,
    sidebarCollapsed,
    setSidebarCollapsed,
    mobileMenuOpen,
    setMobileMenuOpen,
    tallyStatus,
    refreshKey,
    t
  } = useCRM();

  const [pendingMsgCount, setPendingMsgCount] = useState(0);

  useEffect(() => {
    async function loadPending() {
      try {
        const msgs = await getAllMessages();
        const pending = (msgs || []).filter(m => m.status === 'PENDING').length;
        setPendingMsgCount(pending);
      } catch (e) {
        // ignore
      }
    }
    loadPending();
  }, [refreshKey]);

  const errorAlertCount = Number(tallyStatus?.errorLogCount || 0) + (!tallyStatus?.tallyOnline && tallyStatus?.agentOnline ? 1 : 0);

  const menuItems = [
    { id: 'dashboard', label: t('nav_dashboard'), icon: LayoutDashboard },
    { id: 'customers', label: t('nav_customers'), icon: Users },
    { id: 'purchases', label: t('nav_purchases'), icon: ShoppingBag },
    { id: 'birthdays', label: t('nav_birthdays'), icon: Cake },
    { id: 'festivals', label: t('nav_festivals'), icon: Sparkles },
    { id: 'inactive', label: t('nav_inactive'), icon: UserX },
    { id: 'messages', label: t('nav_messages'), icon: MessageSquare, badge: pendingMsgCount },
    { id: 'logs', label: t('nav_logs'), icon: FileWarning, badge: errorAlertCount },
    { id: 'settings', label: t('nav_settings'), icon: Settings },
  ];

  const handleNavClick = (viewId) => {
    setActiveView(viewId);
    setMobileMenuOpen(false);
  };

  return (
    <aside className={`sidebar ${sidebarCollapsed ? 'collapsed' : ''} ${mobileMenuOpen ? 'mobile-open' : ''}`}>
      {/* Sidebar Header (Adjusted with Toggle, shop name moved to main header) */}
      <div
        className="sidebar-header"
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: sidebarCollapsed ? 'center' : 'space-between',
          padding: sidebarCollapsed ? '0' : '0 16px'
        }}
      >
        {!sidebarCollapsed && (
          <span
            style={{
              fontSize: '0.74rem',
              fontWeight: 700,
              letterSpacing: '1.5px',
              color: 'var(--text-muted)',
              textTransform: 'uppercase'
            }}
          >
            CRM Console
          </span>
        )}
        <button
          className="sidebar-toggle-btn"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? 'Expand Navigation' : 'Collapse Navigation'}
          style={{ width: '32px', height: '32px' }}
        >
          {sidebarCollapsed ? <ChevronRight size={16} /> : <ChevronLeft size={16} />}
        </button>
      </div>

      {/* Navigation Links */}
      <ul className="sidebar-menu">
        {menuItems.map(item => {
          const Icon = item.icon;
          const isActive = activeView === item.id;
          return (
            <li
              key={item.id}
              className={`sidebar-item ${isActive ? 'active' : ''}`}
              onClick={() => handleNavClick(item.id)}
              title={sidebarCollapsed ? item.label : undefined}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <Icon size={20} />
                {!sidebarCollapsed && <span>{item.label}</span>}
              </div>
              {!sidebarCollapsed && item.badge > 0 && (
                <span
                  style={{
                    background: 'var(--color-gold)',
                    color: 'var(--text-dark)',
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 7px',
                    borderRadius: '10px'
                  }}
                >
                  {item.badge}
                </span>
              )}
            </li>
          );
        })}
      </ul>

      {/* Sidebar Footer with Collapse Button */}
      <div className="sidebar-footer">
        <button
          className="sidebar-toggle-btn"
          onClick={() => setSidebarCollapsed(!sidebarCollapsed)}
          title={sidebarCollapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
        >
          {sidebarCollapsed ? <ChevronRight size={18} /> : <ChevronLeft size={18} />}
        </button>
      </div>
    </aside>
  );
}
