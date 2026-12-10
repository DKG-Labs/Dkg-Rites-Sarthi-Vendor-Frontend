import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import { cellValue, columnLabel } from './scadaUtils';

// Same exports as the Sleeper-Dashboard SCADA monitor; Excel is written as an HTML table (.xls) because this app has no xlsx package.

const toTable = (stage, columns, rows) => ({
    head: columns.map((c) => columnLabel(stage, c)),
    body: rows.map((r) => columns.map((c) => cellValue(c, r[c]))),
});

const esc = (v) => String(v ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const exportScadaExcel = ({ title, stage, columns, rows, fileName }) => {
    const { head, body } = toTable(stage, columns, rows);
    const html = `<html><head><meta charset="utf-8"></head><body>
<table border="1"><tr><th colspan="${head.length}">${esc(title)}</th></tr>
<tr>${head.map((h) => `<th>${esc(h)}</th>`).join('')}</tr>
${body.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('\n')}
</table></body></html>`;
    const url = URL.createObjectURL(new Blob([html], { type: 'application/vnd.ms-excel' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${fileName}.xls`;
    a.click();
    URL.revokeObjectURL(url);
};

export const exportScadaPdf = ({ title, stage, columns, rows, fileName }) => {
    const { head, body } = toTable(stage, columns, rows);
    const doc = new jsPDF({ orientation: 'landscape', unit: 'pt', format: 'a3' });
    doc.setFontSize(13);
    doc.text(title, 30, 30);
    autoTable(doc, {
        head: [head], body, startY: 44, margin: { left: 30, right: 30 },
        styles: { fontSize: 7, cellPadding: 3 }, headStyles: { fillColor: [236, 253, 245], textColor: [22, 101, 52] },
    });
    doc.save(`${fileName}.pdf`);
};
