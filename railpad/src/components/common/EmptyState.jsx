import React from 'react';
import { PackageOpen } from 'lucide-react';

/**
 * Empty / loading state for lists (FRONTEND_DESIGN_RULES §1.6, §1.10): a muted line icon, what is missing and
 * what the user can do next. `loading` shows skeleton lines in the same box so nothing jumps when data arrives.
 */
const EmptyState = ({ title, hint, icon: Icon = PackageOpen, loading = false }) => (
    <div role={loading ? 'status' : undefined} aria-busy={loading || undefined} style={{
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px',
        textAlign: 'center', padding: '40px 24px', minHeight: '132px', boxSizing: 'border-box', justifyContent: 'center',
        background: '#fff', borderRadius: '12px', border: '1px dashed #cbd5e1', color: '#64748b'
    }}>
        {loading ? (
            <>
                <span className="empty-skel" style={{ width: '40%', maxWidth: 220 }} />
                <span className="empty-skel" style={{ width: '25%', maxWidth: 140 }} />
                <span style={{ position: 'absolute', width: 1, height: 1, overflow: 'hidden', clip: 'rect(0 0 0 0)' }}>Loading</span>
            </>
        ) : (
            <>
                <Icon size={24} strokeWidth={1.5} aria-hidden="true" style={{ color: '#94a3b8', marginBottom: '4px' }} />
                <div style={{ fontWeight: 600, fontSize: '14px', color: '#1e293b' }}>{title}</div>
                {hint && <div style={{ fontSize: '13px' }}>{hint}</div>}
            </>
        )}
        <style>{`
            .empty-skel { display: block; height: 10px; margin: 4px 0; border-radius: 4px;
              background: linear-gradient(90deg, #f1f5f9, #e2e8f0, #f1f5f9); background-size: 200% 100%;
              animation: empty-shimmer 1.2s infinite linear; }
            @keyframes empty-shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
            @media (prefers-reduced-motion: reduce) { .empty-skel { animation: none; } }
        `}</style>
    </div>
);

export default EmptyState;
