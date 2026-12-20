/**
 * Download the current family as PDF or Excel (name, birth, death, sun).
 * No contact fields.
 */

import { jsPDF } from 'jspdf';
import * as XLSX from 'xlsx';
import { formatWhen } from './store.js';
import { computeChart, isChartable } from './astrology.js';

function exportRows(people) {
  return people.map((p) => {
    const birth = formatWhen(p.birthDate, p.birthPrecision) || '';
    const death = formatWhen(p.deathDate, p.deathPrecision) || '';
    let sun = '';
    if (isChartable(p)) {
      const c = computeChart(p);
      if (c?.sun?.sign) sun = c.sun.sign;
    }
    return {
      name: p.name || '',
      birth,
      death,
      sun,
    };
  });
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.rel = 'noopener';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

/** @param {object[]} people */
export function downloadFamilyPdf(people) {
  const rows = exportRows(people);
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 48;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();
  const usable = pageW - margin * 2;
  let y = margin;

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(16);
  doc.text('Kin & Sky — Family list', margin, y);
  y += 22;
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);
  doc.setTextColor(100);
  doc.text(`${rows.length} people · name, birth, death, sun · ${new Date().toISOString().slice(0, 10)}`, margin, y);
  doc.setTextColor(0);
  y += 18;

  const col = {
    name: margin,
    birth: margin + usable * 0.42,
    death: margin + usable * 0.64,
    sun: margin + usable * 0.86,
  };

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text('Name', col.name, y);
  doc.text('Birth', col.birth, y);
  doc.text('Death', col.death, y);
  doc.text('Sun', col.sun, y);
  y += 6;
  doc.setDrawColor(180);
  doc.line(margin, y, pageW - margin, y);
  y += 14;

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9);

  for (const row of rows) {
    if (y > pageH - margin) {
      doc.addPage();
      y = margin;
      doc.setFont('helvetica', 'bold');
      doc.setFontSize(10);
      doc.text('Name', col.name, y);
      doc.text('Birth', col.birth, y);
      doc.text('Death', col.death, y);
      doc.text('Sun', col.sun, y);
      y += 6;
      doc.line(margin, y, pageW - margin, y);
      y += 14;
      doc.setFont('helvetica', 'normal');
      doc.setFontSize(9);
    }
    const nameLines = doc.splitTextToSize(row.name || '—', usable * 0.4);
    doc.text(nameLines, col.name, y);
    doc.text(row.birth || '—', col.birth, y);
    doc.text(row.death || '—', col.death, y);
    doc.text(row.sun || '—', col.sun, y);
    y += Math.max(14, nameLines.length * 12);
  }

  const blob = doc.output('blob');
  triggerDownload(blob, 'kin-and-sky-family.pdf');
}

/** @param {object[]} people */
export function downloadFamilyExcel(people) {
  const rows = exportRows(people).map((r) => ({
    Name: r.name,
    Birth: r.birth,
    Death: r.death,
    Sun: r.sun,
  }));
  const sheet = XLSX.utils.json_to_sheet(rows.length ? rows : [{ Name: '', Birth: '', Death: '', Sun: '' }]);
  sheet['!cols'] = [{ wch: 32 }, { wch: 16 }, { wch: 16 }, { wch: 12 }];
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Family');
  const out = XLSX.write(book, { bookType: 'xlsx', type: 'array' });
  triggerDownload(
    new Blob([out], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    }),
    'kin-and-sky-family.xlsx'
  );
}
