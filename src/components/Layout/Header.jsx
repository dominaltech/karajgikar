import React from 'react';
import { useCRM } from '../../context/CRMContext.jsx';
import { AVAILABLE_LANGUAGES } from '../../services/i18nService.js';
import { Sun, Moon, Plus, Menu, Globe, ShoppingBag, Lock, MapPin } from 'lucide-react';

export default function Header() {
  const {
    theme,
    toggleTheme,
    language,
    setLanguage,
    t,
    setMobileMenuOpen,
    openRecordPurchaseModal,
    lockApp,
    pinProtectionEnabled,
    tallyStatus,
    syncTallyBills
  } = useCRM();

  return (
    <header className="header">
      <div className="header-left">
        <button
          className="btn btn-secondary btn-icon mobile-menu-trigger"
          onClick={() => setMobileMenuOpen(prev => !prev)}
          title="Toggle Navigation Menu"
        >
          <Menu size={18} />
        </button>

        {/* Official Brand Logo */}
        <img
          src="/assets/logo.png"
          alt="Karajgikar Jewellers Logo"
          className="header-brand-logo"
        />

        <div className="header-shop-info">
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
            <h1 className="header-shop-title" style={{ fontFamily: 'var(--font-serif)', letterSpacing: '0.5px' }}>
              Karajgikar Jewellers
            </h1>
            <span
              style={{
                fontSize: '0.68rem',
                padding: '2px 7px',
                borderRadius: '4px',
                background: 'var(--color-gold-dim)',
                color: 'var(--color-gold)',
                border: '1px solid var(--border-color)',
                fontWeight: 700,
                letterSpacing: '0.8px',
                textTransform: 'uppercase'
              }}
            >
              ESTD. 1958
            </span>
          </div>
          <span className="header-shop-address" style={{ display: 'flex', alignItems: 'center', gap: '4px', marginTop: '2px' }}>
            <MapPin size={11} color="var(--color-gold)" style={{ flexShrink: 0 }} />
            274,East mangalwar peth,warad complex,saraf bazar solapur-413002
          </span>
        </div>
      </div>

      <div className="header-actions">
        {/* Multi-language Selector */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: 'var(--bg-card)', padding: '2px 8px', borderRadius: 'var(--border-radius-sm)', border: '1px solid var(--border-color)' }}>
          <Globe size={14} color="var(--color-gold)" />
          <select
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            className="form-select"
            style={{ padding: '4px 6px', fontSize: '0.82rem', width: 'auto', fontWeight: 600, border: 'none', background: 'transparent' }}
          >
            {AVAILABLE_LANGUAGES.map(lang => (
              <option key={lang.code} value={lang.code}>
                {lang.nativeName} ({lang.label})
              </option>
            ))}
          </select>
        </div>

        {/* Tally Live Sync Badge & Trigger */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={syncTallyBills}
          title={
            tallyStatus.agentOnline
              ? (tallyStatus.tallyOnline
                ? `Connected to Tally Prime${tallyStatus.activeCompany ? ` (${tallyStatus.activeCompany})` : ''}${tallyStatus.tallyLatencyMs ? ` • ${tallyStatus.tallyLatencyMs}ms` : ''} — Click to sync now`
                : `Sync Server Running — Tally Standby${tallyStatus.lastError ? `: ${tallyStatus.lastError}` : ' (Check System Logs)'} — Click to retry`)
              : 'Tally Sync Agent Offline (Click to check)'
          }
          style={{
            borderColor: (tallyStatus.agentOnline && tallyStatus.tallyOnline)
              ? 'var(--color-success)'
              : (tallyStatus.agentOnline ? 'var(--color-warning, #f59e0b)' : 'var(--border-color)'),
            background: (tallyStatus.agentOnline && tallyStatus.tallyOnline)
              ? 'rgba(34, 197, 94, 0.12)'
              : (tallyStatus.agentOnline ? 'rgba(245, 158, 11, 0.10)' : 'var(--bg-card)'),
            color: 'var(--text-main)'
          }}
        >
          <span
            style={{
              width: '7px',
              height: '7px',
              borderRadius: '50%',
              background: (tallyStatus.agentOnline && tallyStatus.tallyOnline)
                ? 'var(--color-success)'
                : (tallyStatus.agentOnline ? 'var(--color-warning, #f59e0b)' : 'var(--text-muted)'),
              display: 'inline-block'
            }}
          ></span>
          <span style={{ fontSize: '0.8rem', fontWeight: 600 }}>
            {(tallyStatus.agentOnline && tallyStatus.tallyOnline)
              ? 'Tally Live 🟢'
              : (tallyStatus.agentOnline ? 'Tally Standby 🟡' : 'Tally Sync')}
          </span>
        </button>

        {/* Theme Toggle Button */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={toggleTheme}
          title="Toggle Light / Dark Mode"
          style={{ border: '1px solid var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)' }}
        >
          {theme === 'dark' ? <Sun size={14} color="var(--color-gold)" /> : <Moon size={14} color="var(--color-gold)" />}
          <span style={{ fontSize: '0.8rem' }}>
            {theme === 'dark' ? t('theme_light') : t('theme_dark')}
          </span>
        </button>

        {/* Lock Terminal Button */}
        <button
          className="btn btn-secondary btn-sm"
          onClick={lockApp}
          title="Lock Terminal & Protect Showroom Console"
          style={{ borderColor: 'var(--border-color)', background: 'var(--bg-card)', color: 'var(--text-main)' }}
        >
          <Lock size={14} color="var(--color-gold)" />
          <span style={{ fontSize: '0.8rem' }}>Lock</span>
        </button>

        {/* Quick Add Purchase */}
        <button
          className="btn btn-primary btn-sm"
          onClick={() => openRecordPurchaseModal(null)}
          style={{ fontWeight: 700 }}
          title="Record New Jewelry Purchase"
        >
          <ShoppingBag size={14} />
          <span>+ Purchase</span>
        </button>
      </div>
    </header>
  );
}
