import React, { useEffect, useRef, useState } from 'react';
import './ProgressButton.css';

/**
 * Button with SARTHI micro-interactions (FRONTEND_DESIGN_RULES §1.9):
 * Press Down, Button to Progress (spinner + busy label, width kept, disabled while running) and
 * Load to Check (tick for ~1 s after a successful run). `onClick` may return a Promise; a rejected
 * Promise ends the progress without the tick (the caller shows the error toast).
 */
const ProgressButton = ({ onClick, busyLabel = 'Please wait…', doneLabel = 'Done', disabled, className = '', children, ...rest }) => {
    const [state, setState] = useState('idle'); // idle | busy | done
    const timer = useRef(null);
    useEffect(() => () => clearTimeout(timer.current), []);

    const run = async (e) => {
        if (state !== 'idle') return;
        setState('busy');
        try {
            const ok = await onClick?.(e);
            if (ok === false) { setState('idle'); return; }
            setState('done');
            timer.current = setTimeout(() => setState('idle'), 1000);
        } catch {
            setState('idle');
        }
    };

    return (
        <button type="button" {...rest} className={`pbtn ${className} is-${state}`}
            disabled={disabled || state !== 'idle'} aria-busy={state === 'busy'} onClick={run}>
            <span className="pbtn-label">{children}</span>
            {state !== 'idle' && (
                <span className="pbtn-overlay" aria-live="polite">
                    {state === 'busy' ? <span className="pbtn-spinner" aria-hidden="true" /> : <span className="pbtn-check" aria-hidden="true">✓</span>}
                    {state === 'busy' ? busyLabel : doneLabel}
                </span>
            )}
        </button>
    );
};

export default ProgressButton;
