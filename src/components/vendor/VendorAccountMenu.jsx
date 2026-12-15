import React, { useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

const colors = { ink: '#172033', muted: '#64748b', border: '#dbe5f1', blue: '#2563eb', pale: '#f5f8fc', red: '#b42318' };
const buttonBase = { border: 0, background: 'transparent', font: 'inherit', cursor: 'pointer' };
const labelStyle = { display: 'grid', gap: 6, color: colors.ink, fontSize: 13, fontWeight: 600 };
const inputStyle = { boxSizing: 'border-box', width: '100%', border: `1px solid ${colors.border}`, borderRadius: 8, padding: '10px 12px', font: 'inherit' };

// Same rules as the backend (UserProfileServiceImpl.validatePasswordChange)
const PASSWORD_RULES = [
  { label: 'At least 8 characters', test: p => p.length >= 8 },
  { label: 'One uppercase letter (A-Z)', test: p => /[A-Z]/.test(p) },
  { label: 'One lowercase letter (a-z)', test: p => /[a-z]/.test(p) },
  { label: 'One number (0-9)', test: p => /\d/.test(p) },
  { label: 'One special character (@ $ ! % * ? &)', test: p => /[@$!%*?&]/.test(p) },
  { label: 'Only letters, numbers and @ $ ! % * ? &', test: p => p.length > 0 && /^[A-Za-z\d@$!%*?&]+$/.test(p) }
];

/** Password input with an eye toggle and a focus ring. */
const EyeIcon = ({ off }) => (
  <svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" />
    {off && <path d="M3 3l18 18" />}
  </svg>
);
const PasswordField = ({ label, name, value, onChange, autoComplete, invalid, hint }) => {
  const [show, setShow] = useState(false);
  const [focus, setFocus] = useState(false);
  const ring = invalid ? colors.red : focus ? colors.blue : colors.border;
  return (
    <label style={{ ...labelStyle, gap: 6 }}>
      <span style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 }}>
        {label}{hint}
      </span>
      <span style={{ position: 'relative', display: 'block' }}>
        <input required type={show ? 'text' : 'password'} autoComplete={autoComplete} name={name} value={value} onChange={onChange}
          onFocus={() => setFocus(true)} onBlur={() => setFocus(false)} aria-invalid={invalid || undefined}
          style={{ ...inputStyle, height: 44, padding: '0 46px 0 14px', borderRadius: 10, borderColor: ring, outline: 'none',
            boxShadow: focus ? `0 0 0 3px ${invalid ? 'rgba(180,35,24,.12)' : 'rgba(37,99,235,.12)'}` : 'none', transition: 'box-shadow .15s, border-color .15s', fontWeight: 400 }} />
        <button type="button" onClick={() => setShow(v => !v)} aria-label={show ? `Hide ${label.toLowerCase()}` : `Show ${label.toLowerCase()}`} aria-pressed={show}
          style={{ position: 'absolute', right: 4, top: '50%', transform: 'translateY(-50%)', width: 36, height: 36, display: 'grid', placeItems: 'center', border: 0, borderRadius: 8, background: 'transparent', color: show ? colors.blue : colors.muted, cursor: 'pointer' }}>
          <EyeIcon off={show} />
        </button>
      </span>
    </label>
  );
};

/** Strength bar + rule checklist for the new password. */
const STRENGTH = [
  { label: 'Too weak', color: '#dc2626' }, { label: 'Weak', color: '#ea580c' }, { label: 'Fair', color: '#ca8a04' },
  { label: 'Good', color: '#65a30d' }, { label: 'Strong', color: '#16a34a' }
];
const PasswordRules = ({ checks, empty, sameAsCurrent }) => {
  const met = checks.filter(c => c.ok).length;
  const level = empty ? null : STRENGTH[Math.min(STRENGTH.length - 1, Math.max(0, Math.round((met / checks.length) * (STRENGTH.length - 1))))];
  return (
    <div style={{ display: 'grid', gap: 10, marginTop: -2 }}>
      <div aria-hidden="true" style={{ display: 'grid', gridTemplateColumns: `repeat(${checks.length}, 1fr)`, gap: 4 }}>
        {checks.map((c, i) => <span key={c.label} style={{ height: 4, borderRadius: 4, background: !empty && i < met ? level.color : '#e2e8f0', transition: 'background .2s' }} />)}
      </div>
      <ul aria-label="Password requirements" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '6px 16px', fontSize: 12.5 }}>
        {checks.map(c => (
          <li key={c.label} style={{ display: 'flex', alignItems: 'center', gap: 8, color: c.ok ? '#15803d' : colors.muted, transition: 'color .2s' }}>
            <span aria-hidden="true" style={{ width: 16, height: 16, flex: '0 0 16px', borderRadius: '50%', display: 'grid', placeItems: 'center',
              background: c.ok ? '#dcfce7' : 'transparent', border: `1.5px solid ${c.ok ? '#16a34a' : '#cbd5e1'}`, transition: 'all .2s' }}>
              {c.ok && <svg width="9" height="9" viewBox="0 0 12 12" fill="none" stroke="#16a34a" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M2.5 6.5l2.5 2.5 4.5-5" /></svg>}
            </span>
            <span>{c.label}<span style={{ position: 'absolute', left: -9999 }}>{c.ok ? ' (met)' : ' (not met)'}</span></span>
          </li>
        ))}
      </ul>
      {level && <span style={{ fontSize: 12, fontWeight: 600, color: level.color }}>Strength: {level.label}</span>}
      {sameAsCurrent && <span role="alert" style={{ fontSize: 12, color: colors.red }}>New password must be different from the current password.</span>}
    </div>
  );
};
/* Account menu (same in the ERC, Sleeper and Rail Pad vendor apps) */
const MENU_ICONS = {
  profile: <><circle cx="12" cy="8" r="4" /><path d="M4 20c0-4 3.6-6 8-6s8 2 8 6" /></>,
  password: <><rect x="4" y="11" width="16" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></>,
  logout: <><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" /><path d="m16 17 5-5-5-5" /><path d="M21 12H9" /></>
};
const MenuIcon = ({ name }) => (
  <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">{MENU_ICONS[name]}</svg>
);
const MenuAvatar = ({ name, size }) => (
  <span aria-hidden="true" style={{ width: size, height: size, flex: `0 0 ${size}px`, borderRadius: 10, display: 'grid', placeItems: 'center', background: '#e6f2f0', color: '#0f766e', fontSize: size > 38 ? 16 : 14, fontWeight: 600 }}>{String(name || '?').slice(0, 1).toUpperCase()}</span>
);
const MenuItem = ({ icon, label, onClick, danger }) => {
  const [hover, setHover] = useState(false);
  return (
    <button type="button" role="menuitem" onClick={onClick} onMouseEnter={() => setHover(true)} onMouseLeave={() => setHover(false)} onFocus={() => setHover(true)} onBlur={() => setHover(false)}
      style={{ ...buttonBase, width: '100%', minHeight: 40, padding: '0 10px', display: 'flex', alignItems: 'center', gap: 10, borderRadius: 8, textAlign: 'left', fontSize: 14, color: danger ? colors.red : colors.ink, background: hover ? (danger ? '#fef3f2' : '#f1f5f9') : 'transparent' }}>
      <span style={{ display: 'inline-flex', color: danger ? colors.red : colors.muted }}><MenuIcon name={icon} /></span>{label}
    </button>
  );
};

const getAuthToken = () => sessionStorage.getItem('token') || sessionStorage.getItem('authToken')
  || localStorage.getItem('authToken') || localStorage.getItem('token')
  || localStorage.getItem('railpad_token') || localStorage.getItem('sleeper_token');

const syncLocalVendorCache = (vendorType, fullProfile, details) => {
  try {
    const liveName = details?.companyName || fullProfile?.fullName;
    if (liveName && !String(liveName).startsWith(':')) {
      if (localStorage.getItem('vendorName') !== null || vendorType !== 'railpad') localStorage.setItem('vendorName', liveName);
      if (sessionStorage.getItem('vendorName') !== null) sessionStorage.setItem('vendorName', liveName);
      if (vendorType === 'railpad' || localStorage.getItem('railpad_vendorName') !== null) {
        localStorage.setItem('railpad_vendorName', liveName);
      }
      ['localStorage', 'sessionStorage'].forEach(storeName => {
        const storage = storeName === 'localStorage' ? localStorage : sessionStorage;
        const rawUser = storage.getItem('user');
        if (!rawUser) return;
        const parsed = JSON.parse(rawUser);
        storage.setItem('user', JSON.stringify({
          ...parsed,
          vendorName: liveName,
          fullName: liveName,
          email: details?.email || fullProfile?.emailAddress || parsed.email,
          mobileNumber: details?.mobileNumber || fullProfile?.registeredMobileNumber || parsed.mobileNumber
        }));
      });
    }
    if (Array.isArray(details?.plants)) {
      if (vendorType === 'railpad') {
        const railId = localStorage.getItem('railpad_selectedPlantId');
        const railJson = localStorage.getItem('selectedRailPlant');
        const parsedRail = railJson ? (() => { try { return JSON.parse(railJson); } catch { return null; } })() : null;
        const matchId = railId || parsedRail?.plantId;
        const matched = details.plants.find(p => (matchId && p.plantId === matchId) || (parsedRail?.id && p.id === parsedRail.id));
        if (matched) {
          localStorage.setItem('railpad_selectedPlantName', matched.plantName || matched.plantId || '');
          if (parsedRail) {
            localStorage.setItem('selectedRailPlant', JSON.stringify({
              ...parsedRail,
              plantName: matched.plantName,
              rio: matched.rio,
              plantPincode: matched.pinCode,
              zonalRailway: matched.zonalRailway,
              contactPerson: matched.contactPerson,
              contactPersonNumber: matched.contactPersonNumber,
              plantAddress: matched.plantAddress,
              status: matched.status
            }));
          }
        }
      } else if (vendorType === 'sleeper') {
        const sleeperJson = localStorage.getItem('selectedPlant');
        const parsedSleeper = sleeperJson ? (() => { try { return JSON.parse(sleeperJson); } catch { return null; } })() : null;
        const matched = parsedSleeper && details.plants.find(p => (parsedSleeper.plantId && p.plantId === parsedSleeper.plantId) || (parsedSleeper.id && p.id === parsedSleeper.id));
        if (matched) {
          localStorage.setItem('selectedPlant', JSON.stringify({
            ...parsedSleeper,
            plantName: matched.plantName,
            rio: matched.rio,
            plantPincode: matched.pinCode,
            zonalRailway: matched.zonalRailway,
            contactPerson: matched.contactPerson,
            contactPersonNumber: matched.contactPersonNumber,
            plantAddress: matched.plantAddress
          }));
        }
      }
    }
    window.dispatchEvent(new CustomEvent('sarthi:vendor-profile-updated', { detail: { vendorType, profile: fullProfile, details } }));
  } catch {
    // Storage sync is best-effort and must not break UI flows.
  }
};

const statusBadgeStyle = value => {
  const isInactive = String(value || '').toLowerCase() === 'inactive';
  return {
    display: 'inline-block',
    padding: '4px 10px',
    borderRadius: 8,
    background: isInactive ? '#fee2e2' : '#dcfce7',
    color: isInactive ? '#b91c1c' : '#15803d',
    fontSize: 12,
    fontWeight: 700
  };
};

const renderFieldGrid = rows => (
  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: '12px 24px' }}>
    {rows.map(([label, value]) => (
      <div key={label}>
        <div style={{ marginBottom: 4, color: colors.muted, fontSize: 11, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase' }}>{label}</div>
        <div style={{ color: colors.ink, fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>
          {value !== undefined && value !== null && String(value).trim() !== '' ? value : '-'}
        </div>
      </div>
    ))}
  </div>
);

const VendorAccountMenu = ({ apiBaseUrl, vendorType = 'erc', vendorName, vendorCode, roleLabel, idLabel = 'ID', plantLabel, onLogout, onProfileSync }) => {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef(null);
  useEffect(() => {
    if (!menuOpen) return undefined;
    const close = event => {
      if (event.type === 'keydown' ? event.key === 'Escape' : !menuRef.current?.contains(event.target)) setMenuOpen(false);
    };
    document.addEventListener('mousedown', close);
    document.addEventListener('keydown', close);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', close); };
  }, [menuOpen]);
  const [view, setView] = useState('');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', confirmPassword: '', otp: '' });
  const [profileAction, setProfileAction] = useState('');
  const [registrationDetails, setRegistrationDetails] = useState(null);
  const [registrationRoleName, setRegistrationRoleName] = useState('');
  const registeredMobile = profile?.registeredMobileNumber
    && String(profile.registeredMobileNumber).trim().toLowerCase() !== 'null';

  const request = useCallback(async (path, method, body) => {
    const token = getAuthToken();
    if (!token) throw new Error('Your session has expired. Please sign in again.');
    const response = await fetch(`${apiBaseUrl}/v1/profile${path}`, {
      method: method || 'GET',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json', Authorization: token.startsWith('Bearer ') ? token : `Bearer ${token}` },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const result = await response.json().catch(() => null);
    if (!response.ok) throw new Error(result?.message || result?.responseStatus?.message || `Request failed (${response.status}).`);
    return result?.responseData;
  }, [apiBaseUrl]);

  const loadVendorState = useCallback(async ({ silent = false } = {}) => {
    const fallbackRoleLabel = vendorType === 'railpad' ? 'Railpad Vendor' : vendorType === 'sleeper' ? 'Sleeper Vendor' : 'ERC Vendor';
    try {
      const [fullProfile, vendorResult] = await Promise.all([
        request(''),
        request(`/vendor-details?type=${encodeURIComponent(vendorType)}`)
      ]);
      if (fullProfile) setProfile(fullProfile);
      if (vendorResult?.details) {
        setRegistrationDetails(vendorResult.details);
        setRegistrationRoleName(vendorResult.roleName || fallbackRoleLabel);
      } else if (!silent) {
        throw new Error('The server returned no vendor registration details.');
      }
      if (fullProfile || vendorResult?.details) {
        syncLocalVendorCache(vendorType, fullProfile, vendorResult?.details);
        onProfileSync?.({ profile: fullProfile, details: vendorResult?.details });
      }
      return { fullProfile, vendorResult };
    } catch (err) {
      if (!silent) throw err;
      return null;
    }
  }, [request, vendorType, onProfileSync]);

  useEffect(() => {
    if (!getAuthToken()) return undefined;
    loadVendorState({ silent: true });
    const handleFocus = () => loadVendorState({ silent: true });
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [loadVendorState]);

  useEffect(() => {
    if (!view) return undefined;
    let active = true;
    const loader = view === 'profile'
      ? loadVendorState({ silent: false })
      : request('').then(data => { if (active) setProfile(data); });
    Promise.resolve(loader)
      .catch(err => { if (active) setError(err.message || 'Unable to load your profile.'); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [view, loadVendorState, request]);

  useEffect(() => {
    if (!view) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const closeOnEscape = event => { if (event.key === 'Escape') setView(''); };
    window.addEventListener('keydown', closeOnEscape);
    return () => {
      window.removeEventListener('keydown', closeOnEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [view]);

  const openView = nextView => {
    setMenuOpen(false);
    setView(nextView);
    setError('');
    setNotice('');
    setLoading(true);
    setOtpSent(false);
    setTransactionId('');
    setForm({ currentPassword: '', newPassword: '', confirmPassword: '', otp: '' });
    setProfileAction('');
  };
  const updateForm = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const passwordChecks = PASSWORD_RULES.map(rule => ({ label: rule.label, ok: rule.test(form.newPassword) }));
  const passwordStrong = passwordChecks.every(c => c.ok);
  const passwordsMatch = form.confirmPassword.length > 0 && form.newPassword === form.confirmPassword;
  const sameAsCurrent = form.newPassword.length > 0 && form.newPassword === form.currentPassword;
  const canRequestOtp = form.currentPassword.length > 0 && passwordStrong && passwordsMatch && !sameAsCurrent;
  const requestOtp = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await request('/change-password/request-otp', 'POST', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword
      });
      if (!result?.transactionId) throw new Error('The server did not return an OTP request. Please try again.');
      setTransactionId(result.transactionId);
      setOtpSent(true);
      setNotice(registeredMobile ? result.noticeMessage || 'OTP sent to your registered mobile.' : '');
    } catch (err) {
      setError(err.message || 'Unable to request OTP.');
    } finally {
      setBusy(false);
    }
  };
  const changePassword = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await request('/change-password', 'POST', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
        confirmPassword: form.confirmPassword,
        transactionId,
        otp: form.otp
      });
      setNotice('Password updated successfully.');
      setOtpSent(false);
      setTransactionId('');
      setForm({ currentPassword: '', newPassword: '', confirmPassword: '', otp: '' });
    } catch (err) {
      setError(err.message || 'Unable to change password.');
    } finally {
      setBusy(false);
    }
  };
  const startProfileEdit = async () => {
    setProfileAction('edit');
    setError('');
    setNotice('');
    setRegistrationDetails(null);
    setBusy(true);
    try {
      const result = await request(`/vendor-details?type=${encodeURIComponent(vendorType)}`);
      if (!result?.details) throw new Error('The server returned no vendor registration details.');
      setRegistrationDetails(result.details);
      setRegistrationRoleName(result.roleName || registrationRole);
    } catch (err) {
      setProfileAction('');
      setError(err.message || 'Unable to load vendor registration details.');
    } finally {
      setBusy(false);
    }
  };
  const showCompleteProfile = async () => {
    setProfileAction('view');
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const [fullProfile, vendorResult] = await Promise.all([
        request(''),
        request(`/vendor-details?type=${encodeURIComponent(vendorType)}`)
      ]);
      if (!fullProfile || !vendorResult?.details) throw new Error('The server returned incomplete profile details.');
      setProfile(fullProfile);
      setRegistrationDetails(vendorResult.details);
      setRegistrationRoleName(vendorResult.roleName || registrationRole);
    } catch (err) {
      setProfileAction('');
      setError(err.message || 'Unable to load your profile details.');
    } finally {
      setBusy(false);
    }
  };
  const saveProfile = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const updatedDetails = await request(`/vendor-details/${vendorType}`, 'PUT', registrationDetails);
      setRegistrationDetails(updatedDetails);
      const refreshedProfile = await request('').catch(() => null);
      if (refreshedProfile) setProfile(refreshedProfile);
      syncLocalVendorCache(vendorType, refreshedProfile || profile, updatedDetails);
      onProfileSync?.({ profile: refreshedProfile || profile, details: updatedDetails });
      setProfileAction('');
      setNotice('Vendor details updated successfully.');
    } catch (err) {
      setError(err.message || 'Unable to update your profile.');
    } finally {
      setBusy(false);
    }
  };
  const deactivateAccount = async () => {
    setError('');
    setBusy(true);
    try {
      await request('/account', 'DELETE');
      setView('');
      onLogout?.();
    } catch (err) {
      setError(err.message || 'Unable to deactivate your account.');
    } finally {
      setBusy(false);
    }
  };
  const confirmDeactivateAccount = () => {
    if (window.confirm(`Are you sure you want to delete the account for ${name} (${code})?\n\nThis will deactivate your sign-in. Your vendor and inspection records will be retained.`)) {
      deactivateAccount();
    }
  };
  const updateRegistrationField = (field, value) => setRegistrationDetails(current => ({ ...current, [field]: value }));
  const updateRegistrationItem = (key, index, field, value) => setRegistrationDetails(current => ({
    ...current,
    [key]: current[key].map((item, itemIndex) => itemIndex === index ? { ...item, [field]: value } : item)
  }));
  const addRegistrationPlant = () => setRegistrationDetails(current => ({
    ...current,
    plants: [...(current.plants || []), { status: 'Active' }]
  }));
  const removeNewRegistrationPlant = index => setRegistrationDetails(current => ({
    ...current,
    plants: (current.plants || []).filter((plant, plantIndex) => plantIndex !== index)
  }));
  const registrationRole = vendorType === 'railpad' ? 'Railpad Vendor' : vendorType === 'sleeper' ? 'Sleeper Vendor' : 'ERC Vendor';
  const renderRegistrationInput = (label, name, value, onChange, readOnly = false, type = 'text') => (
    <label key={name} style={labelStyle}>{label}
      <input type={type} step={type === 'number' ? 'any' : undefined} value={value ?? ''} readOnly={readOnly} onChange={event => onChange(type === 'number' && event.target.value === '' ? null : event.target.value)}
        style={{ ...inputStyle, background: readOnly ? '#f1f5f9' : '#fff', color: readOnly ? colors.muted : colors.ink }} />
    </label>
  );
  const renderRegistrationStatus = (label, name, value, onChange) => (
    <label key={name} style={labelStyle}>{label}
      <select value={value || 'Active'} onChange={event => onChange(event.target.value)} style={{ ...inputStyle, background: '#fff', color: colors.ink }}>
        <option value="Active">Active</option><option value="Inactive">Inactive</option>
      </select>
    </label>
  );

  const name = registrationDetails?.companyName || profile?.fullName || vendorName || 'Vendor';
  const code = registrationDetails?.vendorCode || profile?.employeeCode || profile?.employeeNumber || vendorCode || profile?.loginId || '-';
  const email = registrationDetails?.email || profile?.emailAddress || '-';
  const vendorUnits = vendorType === 'erc'
    ? registrationDetails?.units || []
    : registrationDetails && (registrationDetails.unitName || registrationDetails.unitPinCode || registrationDetails.poiCode)
      ? [{
        unitName: registrationDetails.unitName,
        pinCode: registrationDetails.unitPinCode,
        cin: registrationDetails.cin,
        address: registrationDetails.unitAddress,
        district: registrationDetails.unitDistrict,
        state: registrationDetails.unitState,
        poiCode: registrationDetails.poiCode
      }]
      : [];
  const vendorPlants = registrationDetails?.plants || [];
  const firstContactPhone = (vendorType === 'erc' ? vendorUnits : vendorPlants)
    .map(item => item.contactPersonNumber)
    .find(num => typeof num === 'string' && num.trim()) || '';
  const liveMobile = registrationDetails?.mobileNumber || profile?.registeredMobileNumber || firstContactPhone || '-';
  const liveRoles = profile?.assignedRoles || registrationRoleName || roleLabel || registrationRole;
  const vendorRegionRecords = vendorType === 'erc' ? vendorUnits : vendorPlants;
  const vendorRegion = [...new Set(vendorRegionRecords
    .map(record => record.rio)
    .filter(region => typeof region === 'string' && region.trim())
    .map(region => region.trim()))].join(', ') || profile?.region || '-';
  const details = [
    ['Company / firm name', name],
    ['Vendor code', code],
    ['Role(s)', liveRoles],
    ['Email', email],
    ['Mobile number', liveMobile],
    ...(vendorRegion && vendorRegion !== '-' ? [['Region', vendorRegion]] : []),
    ...(vendorType === 'erc' && registrationDetails?.vendorAddress ? [['Vendor address', registrationDetails.vendorAddress]] : []),
    ['Registered units', vendorUnits.length],
    ...(vendorType === 'erc' ? [] : [['Manufacturing plants', vendorPlants.length]])
  ];
  const fullProfileDetails = [
    ['Vendor / company name', name],
    ['Vendor code', code],
    ['Username', profile?.loginId || code],
    ['Short name', profile?.shortName || code],
    ['Email', email],
    ['Mobile number', liveMobile],
    ['Alternate mobile', profile?.alternateMobileNumber],
    ['Region', vendorRegion],
    ['Role(s)', liveRoles],
    ...(vendorType === 'erc' ? [['Vendor address', registrationDetails?.vendorAddress]] : []),
    ['Designation', profile?.designation],
    ['Discipline', profile?.discipline],
    ['Employment type', profile?.employmentType]
  ];
  const menuMeta = `${roleLabel} · ${idLabel}: ${code}`;
  return (
    <div ref={menuRef} style={{ position: 'relative' }}>
      <button type="button" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen(open => !open)}
        style={{ ...buttonBase, display: 'flex', alignItems: 'center', gap: 10, padding: '6px 10px 6px 6px', borderRadius: 12, border: `1px solid ${menuOpen ? colors.border : 'transparent'}`, background: menuOpen ? colors.pale : 'transparent', textAlign: 'left', color: colors.ink }}>
        <MenuAvatar name={name} size={36} />
        <span style={{ minWidth: 0, display: 'grid', gap: 2 }}>
          <strong style={{ fontSize: 14, fontWeight: 600, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</strong>
          <small style={{ color: colors.muted, fontSize: 12, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{menuMeta}</small>
        </span>
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ flex: '0 0 16px', transform: menuOpen ? 'rotate(180deg)' : 'none', transition: 'transform .15s' }}><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {menuOpen && <div role="menu" style={{ position: 'absolute', zIndex: 30, right: 0, top: 'calc(100% + 8px)', width: 'min(288px, calc(100vw - 24px))', boxSizing: 'border-box', padding: 6, border: `1px solid ${colors.border}`, borderRadius: 12, background: '#fff', boxShadow: '0 12px 32px rgba(15,23,42,.12)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '10px 10px 12px' }}>
          <MenuAvatar name={name} size={40} />
          <span style={{ minWidth: 0, display: 'grid', gap: 2 }}>
            <strong title={name} style={{ fontSize: 14, fontWeight: 600, color: colors.ink, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</strong>
            <small style={{ fontSize: 12, color: colors.muted, overflowWrap: 'anywhere' }}>{menuMeta}</small>
          </span>
        </div>
        <div style={{ height: 1, margin: '0 4px 6px', background: colors.border }} />
        <MenuItem icon="profile" label="View profile" onClick={() => { openView('profile'); showCompleteProfile(); }} />
        <MenuItem icon="password" label="Change password" onClick={() => openView('password')} />
        <div style={{ height: 1, margin: '6px 4px', background: colors.border }} />
        <MenuItem icon="logout" label="Log out" danger onClick={() => { setMenuOpen(false); onLogout?.(); }} />
      </div>}

      {view && createPortal(<div onMouseDown={event => { if (event.target === event.currentTarget) setView(''); }}
        style={{ position: 'fixed', inset: 0, zIndex: 1000, display: 'grid', placeItems: 'center', padding: 16, background: 'rgba(15,23,42,.5)' }}>
        <section role="dialog" aria-modal="true" aria-labelledby="vendor-profile-heading"
          style={{ boxSizing: 'border-box', width: profileAction === 'view' ? 'min(720px, calc(100vw - 32px))' : 'min(900px, calc(100vw - 32px))', maxHeight: 'calc(100vh - 32px)', overflowY: 'auto', padding: profileAction === 'view' ? 22 : 24, borderRadius: 18, background: '#fff', boxShadow: '0 24px 70px rgba(15,23,42,.24)' }}>
          <header style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: profileAction === 'view' ? 14 : 22 }}>
            <span style={{ width: 50, height: 50, flex: '0 0 50px', display: 'grid', placeItems: 'center', borderRadius: 14, background: '#e0f2fe', color: '#0369a1', fontSize: 20, fontWeight: 700 }}>{name.slice(0, 1).toUpperCase()}</span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <h2 id="vendor-profile-heading" style={{ margin: 0, color: colors.ink, fontSize: 19 }}>{view === 'profile' ? profileAction === 'view' ? profile?.fullName || name : `Vendor Details - ${code}` : 'Change Password'}</h2>
              <p style={{ margin: '4px 0 0', color: colors.muted, fontSize: 14, overflowWrap: 'anywhere' }}>{view === 'profile' && profileAction === 'view' ? 'Complete User Profile' : email}</p>
            </div>
            <button type="button" aria-label="Close" onClick={() => setView('')} style={{ ...buttonBase, padding: 6, color: colors.muted, fontSize: 22 }}>×</button>
          </header>

          {loading && <p style={{ color: colors.muted }}>Loading profile…</p>}
          {error && <p role="alert" style={{ color: colors.red }}>{error}</p>}

          {view === 'profile' && !loading && !error && <>
            {!profileAction && <div style={{ padding: 18, border: `1px solid ${colors.border}`, borderRadius: 14, background: colors.pale }}>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '14px 18px' }}>
                {details.map(([label, value]) => <div key={label}>
                  <div style={{ marginBottom: 6, color: colors.muted, fontSize: 11, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase' }}>{label}</div>
                  <div style={{ color: colors.ink, fontSize: 14, fontWeight: 600, overflowWrap: 'anywhere' }}>{value}</div>
                </div>)}
                <div>
                  <div style={{ marginBottom: 6, color: colors.muted, fontSize: 11, fontWeight: 700, letterSpacing: '.04em', textTransform: 'uppercase' }}>Status</div>
                  <span style={statusBadgeStyle(registrationDetails?.status || profile?.userStatus || 'ACTIVE')}>{registrationDetails?.status || profile?.userStatus || 'ACTIVE'}</span>
                </div>
              </div>
            </div>}

            {profileAction === 'view' && <div style={{ marginTop: 12, padding: 18, border: `1px solid ${colors.border}`, borderRadius: 14, background: colors.pale, display: 'grid', gap: 16 }}>
              {busy || (!profile && !registrationDetails) ? <p role="status" style={{ color: colors.muted }}>Loading user profile…</p> : <>
                <div style={{ display: 'grid', gap: 12 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                    <strong style={{ color: colors.ink, fontSize: 15 }}>Account &amp; Vendor Information</strong>
                    <span style={statusBadgeStyle(registrationDetails?.status || profile?.userStatus || 'ACTIVE')}>{registrationDetails?.status || profile?.userStatus || 'ACTIVE'}</span>
                  </div>
                  {renderFieldGrid(fullProfileDetails)}
                </div>

                {vendorUnits.length > 0 && <div style={{ display: 'grid', gap: 10 }}>
                  <strong style={{ color: colors.blue, fontSize: 14 }}>Registered Unit(s)</strong>
                  {vendorUnits.map((unit, idx) => (
                    <div key={unit.id || unit.poiCode || idx} style={{ padding: 14, borderRadius: 10, background: '#fff', border: `1px solid ${colors.border}`, display: 'grid', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ color: colors.ink, fontSize: 13 }}>
                          {vendorType === 'erc' ? `Unit ${idx + 1}: ${unit.unitName || '-'}` : 'Registered Office / Unit'}
                          {unit.poiCode ? ` · POI: ${unit.poiCode}` : ''}
                        </strong>
                        {unit.status && <span style={statusBadgeStyle(unit.status)}>{unit.status}</span>}
                      </div>
                      {renderFieldGrid(vendorType === 'erc' ? [
                        ['Unit / office name', unit.unitName],
                        ['POI code', unit.poiCode],
                        ['Pin code', unit.pinCode],
                        ['CIN', unit.cin],
                        ['District', unit.district],
                        ['State', unit.state],
                        ['Registered address', unit.address],
                        ['Contact person', unit.contactPerson],
                        ['Contact number', unit.contactPersonNumber],
                        ['IBS vendor code', unit.ibsVendorCode],
                        ['RIO', unit.rio],
                        ['Latitude', unit.latitude],
                        ['Longitude', unit.longitude]
                      ] : [
                        ['Unit / office name', unit.unitName],
                        ['POI code', unit.poiCode],
                        ['Pin code', unit.pinCode],
                        ['CIN', unit.cin],
                        ['District', unit.district],
                        ['State', unit.state],
                        ['Registered office address', unit.address]
                      ])}
                    </div>
                  ))}
                </div>}

                {vendorPlants.length > 0 && <div style={{ display: 'grid', gap: 10 }}>
                  <strong style={{ color: colors.blue, fontSize: 14 }}>Manufacturing Plant(s)</strong>
                  {vendorPlants.map((plant, idx) => (
                    <div key={plant.id || plant.plantId || idx} style={{ padding: 14, borderRadius: 10, background: '#fff', border: `1px solid ${colors.border}`, display: 'grid', gap: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong style={{ color: colors.ink, fontSize: 13 }}>Plant {idx + 1}: {plant.plantName || '-'}</strong>
                        <span style={statusBadgeStyle(plant.status || 'Active')}>{plant.status || 'Active'}</span>
                      </div>
                      {renderFieldGrid([
                        ['Plant name', plant.plantName],
                        ['Plant ID', plant.plantId],
                        ['IBS vendor code', plant.ibsVendorCode],
                        ['Plant address', plant.plantAddress],
                        ['Plant pin code', plant.pinCode],
                        ['Zonal railway', plant.zonalRailway],
                        ['RIO', plant.rio],
                        ['Contact person', plant.contactPerson],
                        ['Contact number', plant.contactPersonNumber],
                        ['Latitude', plant.latitude],
                        ['Longitude', plant.longitude]
                      ])}
                    </div>
                  ))}
                </div>}
              </>}
              <div style={{ margin: '4px -18px -18px', padding: '14px 18px', display: 'flex', justifyContent: 'flex-end', borderTop: `1px solid ${colors.border}` }}>
                <button type="button" onClick={() => setView('')} style={{ padding: '10px 18px', border: 0, borderRadius: 8, background: '#64748b', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>Close</button>
              </div>
            </div>}

            {profileAction === 'edit' && !registrationDetails && busy && <p role="status" style={{ color: colors.muted }}>Loading your vendor details…</p>}
            {profileAction === 'edit' && registrationDetails && <form onSubmit={saveProfile} style={{ display: 'grid', gap: 14, marginTop: 14, padding: 16, border: `1px solid ${colors.border}`, borderRadius: 12 }}>
              <strong style={{ color: colors.ink }}>Edit {registrationRole} details</strong>
              <p style={{ margin: '-8px 0 0', color: colors.muted, fontSize: 12 }}>Update your registered company, unit, and plant information. Vendor code and account status cannot be changed here.</p>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(230px, 1fr))', gap: 12 }}>
                {renderRegistrationInput('Role', 'role', registrationRoleName || registrationRole, () => {}, true)}
                {renderRegistrationInput('Vendor code', 'vendorCode', registrationDetails.vendorCode, () => {}, true)}
                {renderRegistrationInput('Company / firm name', 'companyName', registrationDetails.companyName, value => updateRegistrationField('companyName', value))}
                {renderRegistrationInput('Email address', 'email', registrationDetails.email, value => updateRegistrationField('email', value))}
                {renderRegistrationInput('Account status', 'status', registrationDetails.status, () => {}, true)}
                {vendorType === 'erc' && renderRegistrationInput('Vendor address', 'vendorAddress', registrationDetails.vendorAddress, value => updateRegistrationField('vendorAddress', value))}
              </div>
              {vendorType === 'erc' && (registrationDetails.units || []).map((unit, index) => <fieldset key={unit.id || index} style={{ minWidth: 0, margin: 0, padding: 14, border: `1px solid ${colors.border}`, borderRadius: 10 }}>
                <legend style={{ padding: '0 6px', color: colors.blue, fontWeight: 700 }}>Registered unit {index + 1}{unit.poiCode ? ` · ${unit.poiCode}` : ''}</legend>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                  {[
                    ['Unit / office name', 'unitName'], ['Registered pin code', 'pinCode'], ['CIN', 'cin'],
                    ['District', 'district'], ['State', 'state'], ['Registered address', 'address'],
                    ['Contact person', 'contactPerson'], ['Contact person number', 'contactPersonNumber'],
                    ['IBS vendor code', 'ibsVendorCode'], ['RIO', 'rio']
                  ].map(([label, key]) => renderRegistrationInput(label, `${index}-${key}`, unit[key], value => updateRegistrationItem('units', index, key, value), false, key === 'contactPersonNumber' ? 'tel' : 'text'))}
                  {renderRegistrationInput('POI code', `${index}-poiCode`, unit.poiCode, () => {}, true)}
                  {renderRegistrationInput('Latitude', `${index}-latitude`, unit.latitude, value => updateRegistrationItem('units', index, 'latitude', value), false, 'number')}
                  {renderRegistrationInput('Longitude', `${index}-longitude`, unit.longitude, value => updateRegistrationItem('units', index, 'longitude', value), false, 'number')}
                  {renderRegistrationStatus('Unit status', `${index}-status`, unit.status, value => updateRegistrationItem('units', index, 'status', value))}
                </div>
              </fieldset>)}
              {vendorType !== 'erc' && <>
                <fieldset style={{ minWidth: 0, margin: 0, padding: 14, border: `1px solid ${colors.border}`, borderRadius: 10 }}>
                  <legend style={{ padding: '0 6px', color: colors.blue, fontWeight: 700 }}>Registered unit details{registrationDetails.poiCode ? ` · POI: ${registrationDetails.poiCode}` : ''}</legend>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                    {[
                      ['Unit / office name', 'unitName'], ['Registered pin code', 'unitPinCode'], ['CIN', 'cin'],
                      ['District', 'unitDistrict'], ['State', 'unitState'], ['Registered office address', 'unitAddress']
                    ].map(([label, key]) => renderRegistrationInput(label, key, registrationDetails[key], value => updateRegistrationField(key, value)))}
                    {renderRegistrationInput('POI code', 'poiCode', registrationDetails.poiCode, () => {}, true)}
                  </div>
                </fieldset>
                  <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
                    <button type="button" onClick={addRegistrationPlant} style={{ padding: '9px 12px', border: `1px solid ${colors.border}`, borderRadius: 8, background: '#fff', color: colors.blue, fontWeight: 700, cursor: 'pointer' }}>+ Add another plant</button>
                  </div>
                {(registrationDetails.plants || []).map((plant, index) => <fieldset key={plant.id || index} style={{ minWidth: 0, margin: 0, padding: 14, border: `1px solid ${colors.border}`, borderRadius: 10 }}>
                  <legend style={{ padding: '0 6px', color: colors.blue, fontWeight: 700 }}>Manufacturing plant {index + 1} · {plant.plantName || '-'}</legend>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12 }}>
                    {[
                        ['Plant name', 'plantName', 'text'], ['Plant ID', 'plantId', 'text'], ['IBS vendor code', 'ibsVendorCode', 'text'],
                        ['Plant address', 'plantAddress', 'text'], ['Plant pin code', 'pinCode', 'text'], ['RIO', 'rio', 'text'],
                        ['Zonal railway', 'zonalRailway', 'text'], ['Contact person', 'contactPerson', 'text'],
                        ['Contact person number', 'contactPersonNumber', 'tel'], ['Latitude', 'latitude', 'number'], ['Longitude', 'longitude', 'number']
                      ].map(([label, key, type]) => renderRegistrationInput(label, `${index}-${key}`, plant[key], value => updateRegistrationItem('plants', index, key, value), false, type))}
                      {vendorType === 'railpad' && renderRegistrationStatus('Plant status', `${index}-plant-status`, plant.status, value => updateRegistrationItem('plants', index, 'status', value))}
                  </div>
                    {!plant.id && <button type="button" onClick={() => removeNewRegistrationPlant(index)} style={{ ...buttonBase, marginTop: 10, color: colors.red, fontWeight: 700 }}>Remove new plant</button>}
                </fieldset>)}
              </>}
              <p style={{ margin: 0, color: colors.muted, fontSize: 12 }}>Role, vendor code, and account status are read-only. Passwords are not displayed; use Change Password to update your password.</p>
              {error && <p role="alert" style={{ color: colors.red, margin: 0 }}>{error}</p>}
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" onClick={() => { setProfileAction(''); loadVendorState({ silent: true }); }} style={{ ...buttonBase, padding: '10px 14px', border: `1px solid ${colors.border}`, borderRadius: 8 }}>Cancel</button>
                <button type="submit" disabled={busy} style={{ padding: '10px 14px', border: 0, borderRadius: 8, background: colors.blue, color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{busy ? 'Saving…' : 'Update vendor'}</button>
              </div>
            </form>}

            {!profileAction && <div style={{ marginTop: 20 }}>
              <h3 style={{ margin: '0 0 12px', fontSize: 15, color: colors.ink }}>⚡ Actions</h3>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 12 }}>
                {[
                  { key: 'view', title: 'View', subtitle: 'View vendor details', icon: 'view', foreground: '#15803d', background: '#ecfdf5', border: '#a7f3d0' },
                  { key: 'edit', title: 'Edit', subtitle: 'Update vendor details', icon: 'edit', foreground: colors.blue, background: '#eff6ff', border: '#bfdbfe' },
                  { key: 'delete', title: 'Delete', subtitle: 'Deactivate account', icon: 'delete', foreground: colors.red, background: '#fef2f2', border: '#fecaca' }
                ].filter(action => action.key === 'view').map(action => <button key={action.key} type="button" onClick={() => { if (action.key === 'edit') startProfileEdit(); else if (action.key === 'view') showCompleteProfile(); else confirmDeactivateAccount(); }} style={{ minHeight: 128, padding: 14, display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 8, border: `1px solid ${action.border}`, borderRadius: 13, background: action.background, color: action.foreground, cursor: 'pointer' }}>
                  <span style={{ width: 42, height: 42, display: 'grid', placeItems: 'center', borderRadius: '50%', border: `1px solid ${action.border}`, background: '#fff' }}>
                    <svg aria-hidden="true" width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                      {action.icon === 'view' && <><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12Z" /><circle cx="12" cy="12" r="3" /></>}
                      {action.icon === 'edit' && <><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z" /></>}
                      {action.icon === 'delete' && <><path d="M3 6h18" /><path d="M8 6V4h8v2" /><path d="m19 6-1 14H6L5 6" /><path d="M10 11v5M14 11v5" /></>}
                    </svg>
                  </span>
                  <strong>{action.title}</strong><small style={{ color: colors.muted, textAlign: 'center' }}>{action.subtitle}</small>
                </button>)}
              </div>
            </div>}
            {notice && <p role="status" style={{ color: '#15803d', fontSize: 13 }}>{notice}</p>}
          </>}

          {view === 'password' && !loading && <form onSubmit={otpSent ? changePassword : requestOtp}>
            <p style={{ color: colors.muted, fontSize: 13 }}>{!otpSent ? 'Enter your current password and choose a new password.' : !registeredMobile ? 'No mobile number is registered. Enter default OTP 123456.' : notice.toLowerCase().includes('temporarily unavailable') ? 'SMS is temporarily unavailable. Enter default OTP 123456.' : 'Enter the OTP sent to your registered mobile.'}</p>
            <div style={{ display: 'grid', gap: 12 }}>
              {!otpSent && <>
                <PasswordField label="Current password" name="currentPassword" autoComplete="current-password" value={form.currentPassword} onChange={updateForm} />
                <PasswordField label="New password" name="newPassword" autoComplete="new-password" value={form.newPassword} onChange={updateForm}
                  invalid={form.newPassword.length > 0 && (!passwordStrong || sameAsCurrent)} />
                <PasswordRules checks={passwordChecks} empty={!form.newPassword} sameAsCurrent={sameAsCurrent} />
                <PasswordField label="Confirm new password" name="confirmPassword" autoComplete="new-password" value={form.confirmPassword} onChange={updateForm}
                  invalid={form.confirmPassword.length > 0 && !passwordsMatch} />
                {form.confirmPassword.length > 0 && <span role={passwordsMatch ? 'status' : 'alert'} style={{ fontSize: 12, marginTop: -4, color: passwordsMatch ? '#15803d' : colors.red }}>{passwordsMatch ? '✓ Passwords match' : 'Passwords do not match'}</span>}
              </>}
              {otpSent && <label style={labelStyle}>OTP<input required inputMode="numeric" autoComplete="one-time-code" name="otp" value={form.otp} onChange={updateForm} placeholder={!registeredMobile || notice.toLowerCase().includes('temporarily unavailable') ? '123456' : ''} style={inputStyle} /></label>}
            </div>
            {notice && <p role="status" style={{ color: '#15803d', fontSize: 13 }}>{notice}</p>}
            {error && <p role="alert" style={{ color: colors.red, fontSize: 13 }}>{error}</p>}
            <button type="submit" disabled={busy || (!otpSent && !canRequestOtp)} style={{ marginTop: 20, width: '100%', height: 46, padding: '0 16px', border: 0, borderRadius: 10, boxShadow: busy || (!otpSent && !canRequestOtp) ? 'none' : '0 1px 2px rgba(37,99,235,.25)', background: colors.blue, color: '#fff', font: 'inherit', fontWeight: 700, cursor: busy || (!otpSent && !canRequestOtp) ? 'not-allowed' : 'pointer', opacity: busy || (!otpSent && !canRequestOtp) ? 0.6 : 1, minHeight: 44 }}>{busy ? 'Please wait…' : otpSent ? 'Verify OTP & Change Password' : 'Send OTP'}</button>
          </form>}
        </section>
      </div>, document.body)}
    </div>
  );
};

export default VendorAccountMenu;
