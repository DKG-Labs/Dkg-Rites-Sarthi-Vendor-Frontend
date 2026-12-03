import React from 'react';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';

const Sidebar = ({
    sections = [],
    activeItem,
    onItemClick,
    isOpen,
    isCollapsed,
    onToggleCollapse,
    onCloseMobile,
    portalBadge = 'RP',
    portalName = 'Railpad Vendor',
    footerTitle = 'Railpad Vendor',
    footerSubtitle = 'SARTHI Vendor Portal'
}) => {
    return (
        <aside
            className={`vshell-sidebar ${isCollapsed ? 'collapsed' : ''} ${isOpen ? 'mobile-open' : ''}`}
            aria-label={`${portalName} Navigation`}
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
                    onClick={onToggleCollapse}
                    title={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                    aria-label={isCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                >
                    {isCollapsed ? <ChevronRight size={15} /> : <ChevronLeft size={15} />}
                </button>

                <button
                    type="button"
                    className="vshell-mobile-close-btn"
                    onClick={onCloseMobile}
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
                            const isActive = activeItem === item.id;
                            return (
                                <button
                                    key={item.id}
                                    type="button"
                                    onClick={() => onItemClick(item.id)}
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
                    <span className="vshell-footer-label" title={footerSubtitle || portalName}>
                        {portalBadge}
                    </span>
                ) : (
                    <>
                        <span className="vshell-footer-label" title={footerTitle}>
                            {footerTitle}
                        </span>
                        <span title={footerSubtitle}>{footerSubtitle}</span>
                    </>
                )}
            </div>
        </aside>
    );
};

export default Sidebar;
