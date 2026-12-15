import {
    generateSystemRailpadAnnexurePDF,
    getCandidateBaseUrls,
    getRailpadAuthToken,
} from './railpadAnnexureGenerator.js';
import { isAzureBlobUrl, fetchStoredFile } from '../services/storedFileService';

/**
 * Downloads RailPad Annexures for a completed call:
 * 1. Uploaded IE Annexures (/ic-annexures/list?moduleType=RAILPAD)
 * 2. Generated Case Letter / Annexure (/case-letter/info)
 * 3. System-generated Process Annexure-A (RPP-*) or Final Inspection Annexure (RPF-*)
 */
export const generateRailpadAnnexurePDF = async (call, shouldDownload = true) => {
    if (!call) {
        throw new Error('No call details provided.');
    }

    const rawCallNo = call.callNo || call.call_no || call.requestId || call.inspectionCallNo || '';
    if (!rawCallNo) {
        throw new Error('Call Number not found.');
    }

    const cleanCallNo = String(rawCallNo).trim();

    const candidateKeys = Array.from(new Set([
        cleanCallNo,
        call.callNo,
        call.call_no,
        call.requestId,
        call.inspectionCallNo,
        call.icNumber,
        call.icNo,
        call.ic_number,
        cleanCallNo.startsWith('RPP-') ? cleanCallNo.replace('RPP-', 'ER-') : null,
        cleanCallNo.startsWith('RPP-') ? cleanCallNo.replace('RPP-', 'EP-') : null,
        cleanCallNo.startsWith('ER-') ? cleanCallNo.replace('ER-', 'RPP-') : null,
    ].filter(Boolean).map(s => String(s).trim())));

    const token = getRailpadAuthToken();
    const headers = {
        'Accept': 'application/json',
        ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    };
    const downloadHeaders = token ? { 'Authorization': `Bearer ${token}` } : {};
    const baseUrls = getCandidateBaseUrls();

    let docData = null;
    let matchedCallNo = cleanCallNo;
    let matchedBase = baseUrls[0];

    // 1. Check /api/ic-annexures/list (explicit IE manual annexure uploads)
    for (const bUrl of baseUrls) {
        for (const k of candidateKeys) {
            try {
                const listRes = await fetch(`${bUrl}/ic-annexures/list?callNo=${encodeURIComponent(k)}&moduleType=RAILPAD`, { headers });
                if (listRes.ok) {
                    const listJson = await listRes.json();
                    const docs = listJson?.data || listJson?.responseData || (Array.isArray(listJson) ? listJson : []);
                    if (Array.isArray(docs) && docs.length > 0 && docs[0]) {
                        const first = docs[0];
                        const rawDocId = first.id || first.documentId;
                        docData = {
                            source: 'ic-annexures',
                            id: rawDocId,
                            blobUrl: first.blobUrl || first.fileUrl || (rawDocId ? `${bUrl}/ic-annexures/download/${rawDocId}` : null),
                            originalFileName: first.originalFileName || first.fileName || `Annexure_${k}.pdf`,
                        };
                        matchedCallNo = k;
                        matchedBase = bUrl;
                        break;
                    }
                }
            } catch {
                // continue trying next candidate
            }
        }
        if (docData) break;
    }

    // 2. Fallback: Check /api/case-letter/info (saved Railpad Annexures / Case Letters)
    if (!docData) {
        for (const bUrl of baseUrls) {
            for (const k of candidateKeys) {
                try {
                    const res = await fetch(`${bUrl}/case-letter/info/${encodeURIComponent(k)}`, { headers });
                    if (res.ok) {
                        const json = await res.json();
                        if (json && json.exists && json.data) {
                            docData = {
                                ...json.data,
                                source: 'case-letter',
                            };
                            matchedCallNo = k;
                            matchedBase = bUrl;
                            break;
                        }
                    }
                } catch {
                    // continue trying next candidate
                }
            }
            if (docData) break;
        }
    }

    // Download/open uploaded file if found
    if (docData) {
        const finalFileName = docData.originalFileName || `Annexure_${matchedCallNo.replace(/[/\\?%*:|"<>]/g, '_')}.pdf`;
        const dlUrls = docData.source === 'ic-annexures'
            ? [
                docData.id ? `${matchedBase}/ic-annexures/download/${docData.id}` : null,
                docData.blobUrl,
            ].filter((v, i, a) => Boolean(v) && a.indexOf(v) === i)
            : [
                `${matchedBase}/case-letter/download/${encodeURIComponent(matchedCallNo)}`,
                `${matchedBase}/case-letter/view/${encodeURIComponent(matchedCallNo)}`,
            ].filter(Boolean);

        for (const dlUrl of dlUrls) {
            try {
                const resp = await fetch(dlUrl, { method: 'GET', headers: downloadHeaders });
                if (resp.ok) {
                    const blob = await resp.blob();
                    if (blob && blob.size > 0) {
                        const objUrl = window.URL.createObjectURL(blob);
                        if (shouldDownload) {
                            const a = document.createElement('a');
                            a.href = objUrl;
                            a.download = finalFileName;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            try {
                                window.open(objUrl, '_blank');
                            } catch {
                                // ignore popup blocker
                            }
                            setTimeout(() => window.URL.revokeObjectURL(objUrl), 5000);
                        }
                        return { success: true, blob, fileName: finalFileName, url: objUrl };
                    }
                }
            } catch {
                // try next URL
            }
        }

        // Azure links are private now: read through the backend and hand back a local object URL
        if (isAzureBlobUrl(docData.blobUrl)) {
            try {
                const blob = await fetchStoredFile(docData.blobUrl);
                const objUrl = window.URL.createObjectURL(new Blob([blob], { type: 'application/pdf' }));
                if (shouldDownload) {
                    const link = document.createElement('a');
                    link.href = objUrl;
                    link.download = finalFileName;
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                }
                return { success: true, blob, fileName: finalFileName, url: objUrl };
            } catch {
                // not readable: generate the annexure from system data below
            }
        } else if (docData.blobUrl && !String(docData.blobUrl).includes('/ic-annexures/download/')) {
            if (shouldDownload) {
                const link = document.createElement('a');
                link.href = docData.blobUrl;
                link.download = finalFileName;
                link.target = '_blank';
                link.rel = 'noopener noreferrer';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);
            }
            return { success: true, fileName: finalFileName, url: docData.blobUrl };
        }
    }

    // 3. System fallback: generate Process Annexure-A (RPP-*) or Final Inspection Annexure (RPF-*) from backend data
    try {
        return await generateSystemRailpadAnnexurePDF(call, cleanCallNo, shouldDownload);
    } catch (genErr) {
        console.error('Failed to generate system RailPad Annexure PDF:', genErr);
        throw new Error(`Annexure could not find for call no : ${cleanCallNo}`);
    }
};
