import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Menu, X } from 'lucide-react';
import { getStoredUser, getActiveRole } from '../../services/authService';
import { getBaseUrl } from '../../services/apiConfig';
import VendorAccountMenu from './VendorAccountMenu';
import '../../styles/vendorShell.css';

const VendorPortalLayout = ({
  sections = [],
  activeId,
  onSelect,
  quickStats = [],
  portalBadge = 'ERC',
  portalName = 'ERC Vendor',
  children,
}) => {
  const [isMobileOpen, setIsMobileOpen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(() => {
    try {
      return localStorage.getItem('erc_sidebar_collapsed') === 'true';
    } catch {
      return false;
    }
  });
  const [, setSyncTick] = useState(0);

  useEffect(() => {
    const onUpdated = () => setSyncTick((tick) => tick + 1);
    window.addEventListener('sarthi:vendor-profile-updated', onUpdated);
    return () => window.removeEventListener('sarthi:vendor-profile-updated', onUpdated);
  }, []);

  const toggleCollapse = () => {
    setIsCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('erc_sidebar_collapsed', String(next));
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  const user = getStoredUser();
  const activeRole = getActiveRole();

  const handleLogout = () => {
    localStorage.clear();
    sessionStorage.clear();
    window.location.href = '/login';
  };

  const checkIsVendorRole = (role) => typeof role === 'string' && role.toLowerCase().includes('vendor');
  const isVendor =
    checkIsVendorRole(activeRole) ||
    (user?.roleName &&
      (Array.isArray(user.roleName)
        ? user.roleName.some(checkIsVendorRole)
        : checkIsVendorRole(user.roleName)));

  const fallbackRole = Array.isArray(user?.roleName)
    ? user.roleName.find(checkIsVendorRole)
    : typeof user?.roleName === 'string'
    ? user.roleName
        .split(',')
        .map((r) => r.trim())
        .find(checkIsVendorRole)
    : '';
  const effectiveRole = activeRole || fallbackRole;
  const resolvedVendorType =
    effectiveRole === 'Sleeper Vendor'
      ? 'sleeper'
      : effectiveRole === 'Rail Vendor' || effectiveRole === 'Railpad Vendor'
      ? 'railpad'
      : 'erc';

  const displayRole = isVendor
    ? effectiveRole === 'Vendor'
      ? 'ERC Vendor'
      : effectiveRole === 'Rail Vendor'
      ? 'Railpad Vendor'
      : effectiveRole || 'ERC Vendor'
    : effectiveRole || 'ERC Vendor';

  const displayName = user?.vendorName || displayRole;
  const vendorCode = user?.vendorCode || user?.userName || '';

  const activeItemMeta = useMemo(() => {
    for (const sec of sections) {
      const found = (sec.items || []).find((item) => item.id === activeId);
      if (found) return { ...found, sectionLabel: sec.label };
    }
    return {
      label: activeId === 'raise-call' ? 'Raising Inspection Call' : 'Dashboard',
      subtitle: activeId === 'raise-call' ? 'Auto-fetched PO Data & call details' : '',
      sectionLabel: 'Operations',
    };
  }, [sections, activeId]);

  const handleSelectItem = (id) => {
    onSelect(id);
    setIsMobileOpen(false);
  };

  return (
    <div className="vshell-root">
      {isMobileOpen && (
        <div
          className="vshell-overlay"
          onClick={() => setIsMobileOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        className={`vshell-sidebar ${isCollapsed ? 'collapsed' : ''} ${
          isMobileOpen ? 'mobile-open' : ''
        }`}
        aria-label="ERC Vendor Navigation"
      >
        <div className="vshell-sidebar-header">
          <div className="vshell-portal-brand">
            <span className="vshell-portal-badge">{portalBadge}</span>
            {!isCollapsed && (
              <div className="vshell-portal-meta">
                <span className="vshell-portal-title">{portalName}</span>
              </div>
            )}
          </div>

          <button
            type="button"
            className="vshell-collapse-btn"
            onClick={toggleCollapse}
            title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
          </button>

          <button
            type="button"
            className="vshell-mobile-close-btn"
            onClick={() => setIsMobileOpen(false)}
            aria-label="Close navigation menu"
          >
            <X size={16} />
          </button>
        </div>

        <nav className="vshell-sidebar-nav">
          {sections.map((section, sIdx) => (
            <div key={section.label || sIdx} className="vshell-section">
              {isCollapsed ? (
                sIdx > 0 && <div className="vshell-section-divider" />
              ) : (
                <div className="vshell-section-label">{section.label}</div>
              )}

              {section.items.map((item) => {
                const Icon = item.icon;
                const isActive = activeId === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => handleSelectItem(item.id)}
                    className={`vshell-nav-item ${isActive ? 'active' : ''}`}
                    title={
                      isCollapsed
                        ? `${item.label}${item.subtitle ? ` — ${item.subtitle}` : ''}`
                        : item.subtitle || item.label
                    }
                  >
                    <span className="vshell-nav-icon">
                      {Icon && <Icon size={17} strokeWidth={2.1} />}
                      {isCollapsed && item.count !== undefined && (
                        <span className="vshell-nav-micro-count">{item.count}</span>
                      )}
                    </span>

                    {!isCollapsed && (
                      <>
                        <span className="vshell-nav-text">
                          <span className="vshell-nav-title">{item.label}</span>
                          {item.subtitle && (
                            <span className="vshell-nav-sub">{item.subtitle}</span>
                          )}
                        </span>

                        <span className="vshell-nav-right">
                          {item.underDevelopment && (
                            <span className="vshell-nav-dev">Dev</span>
                          )}
                          {item.count !== undefined && (
                            <span className="vshell-nav-count">{item.count}</span>
                          )}
                        </span>
                      </>
                    )}
                  </button>
                );
              })}
            </div>
          ))}
        </nav>

        <div className="vshell-sidebar-footer">
          {isCollapsed ? (
            <span className="vshell-footer-label" title={vendorCode || portalName}>
              {portalBadge}
            </span>
          ) : (
            <>
              <span className="vshell-footer-label" title={displayName}>
                {displayName}
              </span>
              <span>
                {vendorCode ? `Vendor ID: ${vendorCode}` : 'SARTHI Vendor Portal'}
              </span>
            </>
          )}
        </div>
      </aside>

      <div className="vshell-main">
        <header className="vshell-header">
          <div className="vshell-header-left">
            <button
              type="button"
              className="vshell-mobile-menu-btn"
              onClick={() => setIsMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu size={19} />
            </button>

            <div className="vshell-brand">
              <img
                src="/sarthi-logo.png"
                alt="SARTHI Logo"
                className="vshell-brand-logo"
              />
              <div className="vshell-brand-text">
                <div className="vshell-brand-title-row">
                  <span className="vshell-brand-title">SARTHI</span>
                </div>
                <span className="vshell-brand-subtitle">
                  System for Automated Review, Tracking &amp; Holistic Inspection
                </span>
              </div>
            </div>
          </div>

          <div className="vshell-header-right">
            <VendorAccountMenu
              apiBaseUrl={getBaseUrl()}
              vendorType={resolvedVendorType}
              vendorName={displayName}
              vendorCode={vendorCode}
              roleLabel={displayRole}
              idLabel="ID"
              onLogout={handleLogout}
            />
          </div>
        </header>

        <main className="vshell-content">
          <div className="vshell-context-bar">
            <div className="vshell-breadcrumb">
              <span className="vshell-breadcrumb-root">{portalName}</span>
              <span className="vshell-breadcrumb-sep">
                <ChevronRight size={14} />
              </span>
              <span className="vshell-breadcrumb-current">{activeItemMeta.label}</span>
              {activeItemMeta.subtitle && (
                <span className="vshell-breadcrumb-desc">{activeItemMeta.subtitle}</span>
              )}
            </div>

            {quickStats.length > 0 && (
              <div className="vshell-quick-pills">
                {quickStats.map((stat) => (
                  <button
                    key={stat.id}
                    type="button"
                    onClick={() => handleSelectItem(stat.id)}
                    className={`vshell-quick-pill ${activeId === stat.id ? 'active' : ''}`}
                  >
                    <span>{stat.label}</span>
                    <span className="vshell-quick-pill-count">{stat.count}</span>
                  </button>
                ))}
              </div>
            )}
          </div>

          {children}
        </main>
      </div>
    </div>
  );
};

export default VendorPortalLayout;
