import React from 'react';
import './AnnexureHeader.css';

// Product line in the header: ELASTIC RAIL CLIP MK-III / MK-V / ERC-J from the call when known, else the combined default
const GENERIC_ERC_PRODUCT = 'ELASTIC RAIL CLIP MK-III/MK-V';
const ercTypeOfCall = (call) => {
  if (!call) return '';
  const text = [call.erc_type, call.ercType, call.type_of_erc, call.typeOfErc, call.product_type, call.productType, call.item_description, call.itemDescription]
    .filter(Boolean).join(' ').toUpperCase();
  // Same names as the ITP's ERC_DRAWING keys: MK-III, MK-V, ERC-J (J type)
  const found = [
    /MK\s*-?\s*(III|3)(?![A-Z0-9])/.test(text) && 'MK-III',
    /MK\s*-?\s*(V|5)(?![A-Z0-9])/.test(text) && 'MK-V',
    /(ERC\s*-?\s*J|(^|[^A-Z])J\s*-?\s*TYPE)(?![A-Z0-9])/.test(text) && 'ERC-J',
  ].filter(Boolean);
  return found.length === 1 ? found[0] : '';
};
const headerProductName = (productName, call) => {
  const bare = ercTypeOfCall({ product_type: productName });
  if (bare && /^\s*(ERC\s*-?\s*)?(MK\s*-?\s*(III|V|3|5)|J\s*-?\s*TYPE|J)\s*$/i.test(productName || '')) return `ELASTIC RAIL CLIP ${bare}`;
  if (productName && productName !== GENERIC_ERC_PRODUCT) return productName;
  const type = ercTypeOfCall(call);
  return type ? `ELASTIC RAIL CLIP ${type}` : (productName || call?.product_type || GENERIC_ERC_PRODUCT);
};

/**
 * AnnexureHeader - Compact header component matching reference image
 * Displays RITES logo, company info, and document details in a table format
 * Plus title and subtitle sections below header
 *
 * Props:
 * - docNo: Document number (default: "QA/WR/MECH")
 * - issueNo: Issue number
 * - pageNo: Page number (e.g., "14 of 18")
 * - effectiveDate: Effective date
 * - preparedBy: Prepared by (default: "KEM")
 * - checkedBy: Checked by (default: "CSR")
 * - approvedBy: Approved by (default: "GM(I)/WR")
 * - title: Main title (e.g., "Stage Inspection for Raw material")
 * - subtitle: Left subtitle (e.g., "Test Result- Chemical Analysis")
 * - annexureNumber: Annexure number (e.g., "Annexure-I")
 * - annexureCode: Annexure code (e.g., "IRST-31-2025")
 * - additionalInfo: Additional info line (optional, e.g., "Dimensions (in mm)")
 * - note: Note text (optional, e.g., "Note: Tolerance as per specified...")
 */
const AnnexureHeader = ({
  docNo = 'QA/WR/MECH',
  issueNo = '',
  pageNo = '1 of 18',
  effectiveDate = '',
  preparedBy = 'KEM',
  checkedBy = 'CSR',
  approvedBy = 'GM(I)/WR',
  title = '',
  subtitle = '',
  annexureNumber = '',
  annexureCode = '',
  additionalInfo = '',
  note = '',
  selectedCall = null,
  productName = '',
  callNo = '',
  extraInfo = null
}) => {
   return (
     <>
       {/* HEADER TABLE */}
       <table className="annexure-header-table">
         <tbody>
           <tr>
             {/* LEFT: Logo Cell */}
              <td className="header-logo-cell">
                <div className="header-logo-box">
                  <img src="/login-assets/riteslogo.png" alt="RITES" className="header-logo-img" />
                  <div className="header-company-info">
                    <div className="header-hindi-name">राइट्स लिमिटेड</div>
                    <div className="header-hindi-division">(गुणवत्ता आश्वासन प्रभाग)</div>
                    <div className="header-english-info">RITES LTD (QA DIVISION)</div>
                  </div>
                </div>
              </td>
 
             <td className="header-center-cell">
               <div className="header-title">INSPECTION & TEST PLAN</div>
               <div className="header-product">{headerProductName(productName, selectedCall)}</div>
               
               {/* New Highlighted Info Box (Yellow part from requirement) */}
               {extraInfo && (
                 <div className="header-extra-highlight">
                   {Object.entries(extraInfo).map(([key, value]) => (
                     <div key={key} className="extra-item">
                        <span className="extra-key">{key}:</span>
                        <span className="extra-value">{value}</span>
                     </div>
                   ))}
                 </div>
               )}
             </td>
 
             {/* RIGHT: Document Details Cell */}
             <td className="header-info-cell">
               <div className="header-info-line">DOC. NO: {docNo}</div>
               <div className="header-info-line">ISSUE NO: {issueNo}</div>
               <div className="header-info-line">PAGE NO: {pageNo}</div>
               <div className="header-info-line">EFFECTIVE DATE: {effectiveDate}</div>
               <div className="header-info-line">APPROVED BY: {approvedBy}</div>
             </td>
           </tr>
         </tbody>
       </table>

      {/* TITLE SECTION (if provided) */}
      {title && (
        <div className="annexure-main-title-section">
          <h2 className="annexure-main-title">{title}</h2>
        </div>
      )}

      {/* SUBTITLE AND ANNEXURE INFO SECTION */}
      {(subtitle || annexureNumber || additionalInfo) && (
        <div className="annexure-subtitle-row">
          <div className="annexure-subtitle-left">
            {subtitle}
            {additionalInfo && <div className="annexure-additional-info">{additionalInfo}</div>}
          </div>
          <div className="annexure-subtitle-right">
            {annexureNumber && <div className="annexure-number">{annexureNumber}</div>}
            {annexureCode && <div className="annexure-code">{annexureCode}</div>}
          </div>
        </div>
      )}


      {/* NOTE SECTION (if provided) */}
      {note && (
        <div className="annexure-note-section">
          {note}
        </div>
      )}
    </>
  );
};

export default AnnexureHeader;

