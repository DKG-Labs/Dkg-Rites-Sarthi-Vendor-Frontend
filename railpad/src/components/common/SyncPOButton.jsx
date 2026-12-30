import React, { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import SyncPOModal from './SyncPOModal';

/**
 * SyncPOButton Component for Rail Pad
 * 
 * Reusable trigger button that opens the SyncPOModal.
 */
const SyncPOButton = ({ onSuccess, onError, vendorCode, plantId }) => {
    const [isModalOpen, setIsModalOpen] = useState(false);

    const handleSyncSuccess = (result) => {
        if (onSuccess) onSuccess(result);
    };

    // Primary action: solid accent, line icon, sentence case (FRONTEND_DESIGN_RULES §1.2 / §1.4 / §1.9)
    const buttonStyle = {
        height: '40px',
        padding: '0 16px',
        borderRadius: '8px',
        fontSize: '13px',
        fontWeight: 600,
        border: '1px solid #2563eb',
        cursor: 'pointer',
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        color: '#fff',
        background: '#2563eb',
        whiteSpace: 'nowrap'
    };

    return (
        <>
            <button
                type="button"
                className="sync-btn"
                onClick={() => setIsModalOpen(true)}
                style={buttonStyle}
                title="Fetch the latest POs from IREPS"
            >
                <RefreshCw size={16} strokeWidth={1.5} aria-hidden="true" />
                <span>Sync PO</span>
            </button>

            <SyncPOModal 
                isOpen={isModalOpen} 
                onClose={() => setIsModalOpen(false)} 
                onSuccess={handleSyncSuccess}
                vendorCode={vendorCode}
                plantId={plantId}
            />

            <style>
                {`
                    .sync-btn { transition: background-color 150ms cubic-bezier(0.2, 0, 0, 1), transform 100ms cubic-bezier(0.2, 0, 0, 1); }
                    .sync-btn:hover { background: #1d4ed8 !important; border-color: #1d4ed8 !important; }
                    .sync-btn:active { transform: scale(0.98); }
                    .sync-btn:focus-visible { outline: none; box-shadow: 0 0 0 3px rgba(59, 130, 246, 0.25); }
                    @media (prefers-reduced-motion: reduce) { .sync-btn { transition: none; } .sync-btn:active { transform: none; } }
                `}
            </style>
        </>
    );
};

export default SyncPOButton;
