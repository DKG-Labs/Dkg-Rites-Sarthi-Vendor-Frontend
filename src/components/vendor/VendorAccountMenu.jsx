import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';

const colors = { ink: '#172033', muted: '#64748b', border: '#dbe5f1', blue: '#2563eb', pale: '#f5f8fc', red: '#b42318' };
const buttonBase = { border: 0, background: 'transparent', font: 'inherit', cursor: 'pointer' };
const labelStyle = { display: 'grid', gap: 6, color: colors.ink, fontSize: 13, fontWeight: 600 };
const inputStyle = { boxSizing: 'border-box', width: '100%', border: `1px solid ${colors.border}`, borderRadius: 8, padding: '10px 12px', font: 'inherit' };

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
  const [view, setView] = useState('');
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);
  const [transactionId, setTransactionId] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [form, setForm] = useState({ currentPassword: '', newPassword: '', otp: '' });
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
    setForm({ currentPassword: '', newPassword: '', otp: '' });
    setProfileAction('');
  };
  const updateForm = event => setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  const requestOtp = async event => {
    event.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const result = await request('/change-password/request-otp', 'POST', {
        currentPassword: form.currentPassword,
        newPassword: form.newPassword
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
        transactionId,
        otp: form.otp
      });
      setNotice('Password updated successfully.');
      setOtpSent(false);
      setTransactionId('');
      setForm({ currentPassword: '', newPassword: '', otp: '' });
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
  return (
    <div style={{ position: 'relative' }}>
      <button type="button" aria-expanded={menuOpen} aria-haspopup="menu" onClick={() => setMenuOpen(open => !open)}
        style={{ ...buttonBase, display: 'flex', alignItems: 'center', gap: 10, padding: 6, textAlign: 'left', color: colors.ink }}>
        <span style={{ width: 42, height: 42, flex: '0 0 42px', borderRadius: '50%', display: 'grid', placeItems: 'center', background: colors.ink, color: '#fff', fontWeight: 700 }}>{name.slice(0, 1).toUpperCase()}</span>
        <span style={{ minWidth: 0, display: 'grid', gap: 3 }}>
          <strong style={{ fontSize: 14, maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</strong>
          <small style={{ color: colors.muted, fontSize: 12 }}>{roleLabel} · {idLabel}: {code}</small>
        </span>
        <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke={colors.muted} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round"><path d="m6 9 6 6 6-6" /></svg>
      </button>

      {menuOpen && <div role="menu" style={{ position: 'absolute', zIndex: 30, right: 0, top: 'calc(100% + 6px)', width: 270, padding: 10, border: `1px solid ${colors.border}`, borderRadius: 12, background: '#fff', boxShadow: '0 14px 34px rgba(15,23,42,.18)' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '8px 6px 12px', borderBottom: `1px solid ${colors.border}` }}>
          <span style={{ width: 40, height: 40, borderRadius: '50%', display: 'grid', placeItems: 'center', background: colors.ink, color: '#fff', fontWeight: 700 }}>{name.slice(0, 1).toUpperCase()}</span>
          <span style={{ minWidth: 0 }}><strong style={{ display: 'block', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', fontSize: 14 }}>{name}</strong><small style={{ color: colors.muted }}>{roleLabel} · {idLabel}: {code}</small></span>
        </div>
        {[['profile', 'View Profile'], ['password', 'Change Password']].map(([key, label]) => (
          <button key={key} type="button" role="menuitem" onClick={() => openView(key)} style={{ ...buttonBase, width: '100%', padding: '12px 8px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', borderBottom: `1px solid ${colors.border}`, color: colors.ink }}>
            <span aria-hidden="true" style={{ color: '#0f766e', width: 20 }}>{key === 'profile' ? '◉' : '▣'}</span>{label}<span style={{ marginLeft: 'auto', color: '#94a3b8' }}>›</span>
          </button>
        ))}
        <button type="button" role="menuitem" onClick={() => { setMenuOpen(false); onLogout?.(); }} style={{ ...buttonBase, width: '100%', padding: '12px 8px', display: 'flex', alignItems: 'center', gap: 12, textAlign: 'left', color: colors.red }}>
          <span aria-hidden="true" style={{ width: 20 }}>⇥</span>Logout<span style={{ marginLeft: 'auto', color: '#94a3b8' }}>›</span>
        </button>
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
                ].map(action => <button key={action.key} type="button" onClick={() => { if (action.key === 'edit') startProfileEdit(); else if (action.key === 'view') showCompleteProfile(); else confirmDeactivateAccount(); }} style={{ minHeight: 128, padding: 14, display: 'grid', justifyItems: 'center', alignContent: 'center', gap: 8, border: `1px solid ${action.border}`, borderRadius: 13, background: action.background, color: action.foreground, cursor: 'pointer' }}>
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
                <label style={labelStyle}>Current password<input required type="password" autoComplete="current-password" name="currentPassword" value={form.currentPassword} onChange={updateForm} style={inputStyle} /></label>
                <label style={labelStyle}>New password<input required type="password" autoComplete="new-password" name="newPassword" value={form.newPassword} onChange={updateForm} style={inputStyle} /></label>
              </>}
              {otpSent && <label style={labelStyle}>OTP<input required inputMode="numeric" autoComplete="one-time-code" name="otp" value={form.otp} onChange={updateForm} placeholder={!registeredMobile || notice.toLowerCase().includes('temporarily unavailable') ? '123456' : ''} style={inputStyle} /></label>}
            </div>
            {notice && <p role="status" style={{ color: '#15803d', fontSize: 13 }}>{notice}</p>}
            {error && <p role="alert" style={{ color: colors.red, fontSize: 13 }}>{error}</p>}
            <button type="submit" disabled={busy} style={{ marginTop: 16, padding: '11px 16px', border: 0, borderRadius: 9, background: colors.blue, color: '#fff', font: 'inherit', fontWeight: 700, cursor: 'pointer' }}>{busy ? 'Please wait…' : otpSent ? 'Verify OTP & Change Password' : 'Send OTP'}</button>
          </form>}
        </section>
      </div>, document.body)}
    </div>
  );
};

export default VendorAccountMenu;
