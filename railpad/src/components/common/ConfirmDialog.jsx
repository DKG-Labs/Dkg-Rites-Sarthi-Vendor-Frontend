import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, Info } from 'lucide-react';

/**
 * Styled confirmation (FRONTEND_DESIGN_RULES §1.4) — never window.confirm.
 * Title as a short question, the record it acts on, a clear action label and Cancel. `onConfirm` may return a
 * Promise: the button shows "Please wait…" and stays disabled until it settles. Esc / backdrop cancel.
 */
const ConfirmDialog = ({ open, title, message, detail, confirmLabel = 'Confirm', tone = 'danger', onConfirm, onCancel }) => {
    const [busy, setBusy] = useState(false);
    const confirmRef = useRef(null);

    useEffect(() => {
        if (!open) return undefined;
        setBusy(false);
        confirmRef.current?.focus();
        const onKey = (e) => { if (e.key === 'Escape' && !busy) onCancel?.(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    if (!open) return null;
    const danger = tone === 'danger';
    const Icon = danger ? AlertTriangle : Info;

    const confirm = async () => {
        setBusy(true);
        try { await onConfirm?.(); } finally { setBusy(false); }
    };

    return createPortal(
        <div className="cdlg-backdrop" onClick={() => !busy && onCancel?.()}>
            <div className="cdlg" role="alertdialog" aria-modal="true" aria-labelledby="cdlg-title" onClick={e => e.stopPropagation()}>
                <div className="cdlg-body">
                    <span className={`cdlg-icon ${danger ? 'is-danger' : 'is-info'}`}><Icon size={18} strokeWidth={1.5} aria-hidden="true" /></span>
                    <div>
                        <h3 id="cdlg-title">{title}</h3>
                        {message && <p>{message}</p>}
                        {detail && <p className="cdlg-detail">{detail}</p>}
                    </div>
                </div>
                <div className="cdlg-foot">
                    <button type="button" className="btn-secondary" onClick={onCancel} disabled={busy}>Cancel</button>
                    <button type="button" ref={confirmRef} className={`btn-primary ${danger ? 'cdlg-danger' : ''}`} onClick={confirm} disabled={busy}>
                        {busy ? 'Please wait…' : confirmLabel}
                    </button>
                </div>
            </div>
            <style>{`
                .cdlg-backdrop { position: fixed; inset: 0; z-index: 100000; display: flex; align-items: center; justify-content: center; padding: 16px;
                  background: rgba(15, 23, 42, 0.35); backdrop-filter: blur(2px); animation: cdlg-fade 150ms cubic-bezier(0.2, 0, 0, 1); }
                .cdlg { width: 100%; max-width: 440px; background: #fff; border-radius: 14px; box-shadow: 0 10px 30px rgba(15, 23, 42, 0.12);
                  animation: cdlg-pop 200ms cubic-bezier(0.2, 0, 0, 1); }
                .cdlg-body { display: flex; gap: 12px; padding: 20px 20px 12px; }
                .cdlg-icon { width: 36px; height: 36px; border-radius: 10px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
                .cdlg-icon.is-danger { background: #fef2f2; color: #dc2626; } .cdlg-icon.is-info { background: #eff6ff; color: #2563eb; }
                .cdlg h3 { margin: 6px 0 4px; font-size: 16px; font-weight: 600; color: #1e293b; }
                .cdlg p { margin: 0; font-size: 13px; color: #64748b; line-height: 1.5; }
                .cdlg .cdlg-detail { margin-top: 6px; color: #334155; font-weight: 500; }
                .cdlg-foot { display: flex; justify-content: flex-end; gap: 8px; padding: 12px 20px 20px; }
                .cdlg-danger { background: #dc2626 !important; } .cdlg-danger:hover:not(:disabled) { background: #b91c1c !important; }
                @keyframes cdlg-fade { from { opacity: 0; } to { opacity: 1; } }
                @keyframes cdlg-pop { from { opacity: 0; transform: scale(0.95); } to { opacity: 1; transform: scale(1); } }
                @media (max-width: 480px) { .cdlg-foot { flex-direction: column-reverse; } .cdlg-foot button { width: 100%; } }
                @media (prefers-reduced-motion: reduce) { .cdlg-backdrop, .cdlg { animation: none; } }
            `}</style>
        </div>,
        document.body
    );
};

export default ConfirmDialog;
