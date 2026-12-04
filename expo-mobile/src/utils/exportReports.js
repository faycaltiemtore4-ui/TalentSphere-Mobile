import { Alert, Share } from 'react-native';
import * as Print from 'expo-print';
import * as Sharing from 'expo-sharing';
import * as FileSystem from 'expo-file-system/legacy';

function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export async function exportToCSV(filename, headers, rows) {
  const escapeCell = (val) => {
    const s = val === null || val === undefined ? '' : String(val);
    return `"${s.replace(/"/g, '""')}"`;
  };
  const csv = '\uFEFF' + [headers.map(escapeCell).join(';'), ...rows.map((r) => r.map(escapeCell).join(';'))].join('\r\n');

  try {
    const uri = `${FileSystem.cacheDirectory}${filename}`;
    await FileSystem.writeAsStringAsync(uri, csv, { encoding: FileSystem.EncodingType.UTF8 });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'text/csv', dialogTitle: filename });
    } else {
      await Share.share({ message: csv, title: filename });
    }
  } catch (e) {
    Alert.alert('Erreur export CSV', e.message || 'Impossible de générer le CSV');
  }
}

export async function exportToPDF({ title, subtitle, filename, headers, rows }) {
  const ths = headers.map((h) => `<th>${escapeHtml(h)}</th>`).join('');
  const trs = rows
    .map((r) => `<tr>${r.map((c) => `<td>${escapeHtml(c)}</td>`).join('')}</tr>`)
    .join('');

  const html = `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body { font-family: Helvetica, Arial, sans-serif; padding: 24px; color: #1B2430; }
          h1 { color: #1E6FEB; margin: 0 0 4px; font-size: 22px; }
          h2 { margin: 0 0 6px; font-size: 16px; }
          p { color: #6B7684; font-size: 12px; margin: 0 0 16px; }
          table { width: 100%; border-collapse: collapse; font-size: 11px; }
          th { background-color: #1E6FEB; color: #fff; text-align: left; padding: 8px; }
          td { border-bottom: 1px solid #E1E5EB; padding: 7px 8px; }
          tr:nth-child(even) td { background-color: #F4F6FA; }
        </style>
      </head>
      <body>
        <h1>TalentSphere</h1>
        <h2>${escapeHtml(title)}</h2>
        ${subtitle ? `<p>${escapeHtml(subtitle)}</p>` : ''}
        <table>
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs}</tbody>
        </table>
      </body>
    </html>
  `;

  try {
    const { uri } = await Print.printToFileAsync({ html });
    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: filename });
    } else {
      await Print.printAsync({ html });
    }
  } catch (e) {
    Alert.alert('Erreur export PDF', e.message || 'Impossible de générer le PDF');
  }
}
