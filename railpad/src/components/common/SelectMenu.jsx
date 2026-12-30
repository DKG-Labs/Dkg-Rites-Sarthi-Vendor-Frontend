import React, { Children, isValidElement, useCallback, useEffect, useId, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Check, ChevronDown, Search } from 'lucide-react';
import './SelectMenu.css';

/**
 * Styled drop-in for a native <select> (FRONTEND_DESIGN_RULES §1.4, §1.9): light menu, keyboard support,
 * a search box once the list is longer than SEARCH_AFTER, and native `required` validation.
 *
 * Use it exactly like <select>: <SelectMenu value onChange={(e) => …e.target.value} required disabled name className style>
 *   <option value="">Select</option>{list.map(…<option …/>)}</SelectMenu>
 * or with options={[{ value, label }]} and onChange receiving the same event-like object { target: { value, name } }.
 * `className` / `style` go on the closed control (so .form-select etc. still size it); `width` sets the wrapper width.
 * The open list is portalled to <body> with fixed position, so modals / scrolling tables never clip it; it opens
 * upwards when there is not enough room below and follows the control on scroll / resize.
 */
const SEARCH_AFTER = 8;

const textOf = (node) => {
    if (node == null || typeof node === 'boolean') return '';
    if (typeof node === 'string' || typeof node === 'number') return String(node);
    if (Array.isArray(node)) return node.map(textOf).join('');
    if (isValidElement(node)) return textOf(node.props.children);
    return '';
};

const collectOptions = (children, out = []) => {
    Children.forEach(children, (child) => {
        if (!isValidElement(child)) return;
        if (child.type === 'option') {
            const { value, children: label, disabled } = child.props;
            out.push({ value: value !== undefined ? String(value) : textOf(label), label, text: textOf(label), disabled: !!disabled });
        } else if (child.props?.children) {
            collectOptions(child.props.children, out); // fragments / wrappers
        }
    });
    return out;
};

const SelectMenu = ({
    options, children, value, onChange, name, id, required = false, disabled = false,
    ariaLabel, placeholder = 'Select', className = '', style, width, title, onOpenChange,
}) => {
    const [open, setOpen] = useState(false);
    const [active, setActive] = useState(0);
    const [query, setQuery] = useState('');
    const [pos, setPos] = useState(null);
    const rootRef = useRef(null);
    const menuRef = useRef(null);
    const triggerRef = useRef(null);
    const searchRef = useRef(null);
    const listId = useId();

    const all = useMemo(() => (options
        ? options.map((o) => ({ value: String(o.value), label: o.label, text: textOf(o.label), disabled: !!o.disabled }))
        : collectOptions(children)), [options, children]);
    const current = value == null ? '' : String(value);
    const selected = all.find((o) => o.value === current);
    const searchable = all.length > SEARCH_AFTER;
    const shown = useMemo(() => {
        const q = query.trim().toLowerCase();
        return q ? all.filter((o) => o.text.toLowerCase().includes(q)) : all;
    }, [all, query]);

    useEffect(() => {
        if (!open) return undefined;
        const close = (e) => {
            if (rootRef.current?.contains(e.target) || menuRef.current?.contains(e.target)) return;
            setOpen(false);
        };
        document.addEventListener('mousedown', close);
        return () => document.removeEventListener('mousedown', close);
    }, [open]);
    useEffect(() => { if (open && searchable) searchRef.current?.focus(); }, [open, searchable]);
    useEffect(() => { onOpenChange?.(open); }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

    // Place the floating list under (or above) the control; right-align near the screen's right edge
    const place = useCallback(() => {
        const rect = triggerRef.current?.getBoundingClientRect();
        if (!rect) return;
        const vw = window.innerWidth, vh = window.innerHeight, gap = 4, edge = 8;
        const below = vh - rect.bottom - gap - edge;
        const above = rect.top - gap - edge;
        const up = below < 220 && above > below;
        const room = up ? above : below;
        const searchH = searchable ? 44 : 0;
        setPos({
            up,
            top: up ? undefined : rect.bottom + gap,
            bottom: up ? vh - rect.top + gap : undefined,
            left: rect.left + 260 > vw ? undefined : rect.left,
            right: rect.left + 260 > vw ? Math.max(edge, vw - rect.right) : undefined,
            minWidth: rect.width,
            listMax: Math.max(120, Math.min(260, room - searchH - 8)),
        });
    }, [searchable]);
    useLayoutEffect(() => { if (open) place(); }, [open, place]);
    useEffect(() => {
        if (!open) return undefined;
        window.addEventListener('resize', place);
        window.addEventListener('scroll', place, true); // capture: any scrolling ancestor (modal body, table)
        return () => { window.removeEventListener('resize', place); window.removeEventListener('scroll', place, true); };
    }, [open, place]);

    const openMenu = () => {
        if (disabled) return;
        setQuery('');
        setActive(Math.max(0, all.findIndex((o) => o.value === current)));
        setOpen(true);
    };
    const close = () => { setOpen(false); triggerRef.current?.focus(); };
    const pick = (o) => {
        if (!o || o.disabled) return;
        if (onChange && o.value !== current) onChange({ target: { value: o.value, name }, currentTarget: { value: o.value, name } });
        close();
    };

    const onKeyDown = (e) => {
        if (!open) {
            if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) { e.preventDefault(); openMenu(); }
            return;
        }
        if (e.key === 'Escape') { e.preventDefault(); close(); }
        else if (e.key === 'ArrowDown') { e.preventDefault(); setActive((i) => Math.min(shown.length - 1, i + 1)); }
        else if (e.key === 'ArrowUp') { e.preventDefault(); setActive((i) => Math.max(0, i - 1)); }
        else if (e.key === 'Enter') { e.preventDefault(); pick(shown[active]); }
        else if (e.key === ' ' && !searchable) { e.preventDefault(); pick(shown[active]); }
        else if (e.key === 'Tab') setOpen(false);
    };

    return (
        <div className={`sm-root${disabled ? ' is-disabled' : ''}`} ref={rootRef} style={width ? { width } : undefined}>
            <button type="button" ref={triggerRef} id={id} title={title}
                className={`sm-trigger${open ? ' is-open' : ''} ${className}`.trim()} style={style}
                aria-haspopup="listbox" aria-expanded={open} aria-controls={listId} aria-label={ariaLabel}
                disabled={disabled} onClick={() => (open ? setOpen(false) : openMenu())} onKeyDown={onKeyDown}>
                <span className={`sm-value${selected && selected.value !== '' ? '' : ' is-placeholder'}`}>
                    {selected ? selected.label : placeholder}
                </span>
                <ChevronDown size={16} strokeWidth={1.5} aria-hidden="true" className="sm-chevron" />
            </button>
            {/* Keeps native form validation for `required` (the button itself cannot be required) */}
            {required && (
                <input className="sm-required" tabIndex={-1} aria-hidden="true" required name={name}
                    value={current} onChange={() => {}} onFocus={() => triggerRef.current?.focus()} />
            )}
            {open && pos && createPortal(
                <div ref={menuRef} className={`sm-menu${pos.up ? ' is-up' : ''}`} onKeyDown={onKeyDown}
                    style={{ top: pos.top, bottom: pos.bottom, left: pos.left, right: pos.right, minWidth: pos.minWidth }}>
                    {searchable && (
                        <div className="sm-search">
                            <Search size={16} strokeWidth={1.5} aria-hidden="true" />
                            <input ref={searchRef} type="text" value={query} placeholder="Search" aria-label="Search options"
                                onChange={(e) => { setQuery(e.target.value); setActive(0); }} />
                        </div>
                    )}
                    <ul role="listbox" id={listId} aria-label={ariaLabel} style={{ maxHeight: pos.listMax }}>
                        {shown.length === 0 && <li className="sm-empty">No matches</li>}
                        {shown.map((o, i) => (
                            <li key={`${o.value}-${i}`} role="option" aria-selected={o.value === current} aria-disabled={o.disabled || undefined}
                                className={`sm-option${i === active ? ' is-active' : ''}${o.value === current ? ' is-selected' : ''}${o.disabled ? ' is-disabled' : ''}`}
                                onMouseEnter={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => pick(o)}>
                                <span>{o.label}</span>
                                {o.value === current && <Check size={16} strokeWidth={1.5} aria-hidden="true" />}
                            </li>
                        ))}
                    </ul>
                </div>,
                document.body
            )}
        </div>
    );
};

export default SelectMenu;
