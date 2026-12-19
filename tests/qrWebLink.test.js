import { describe, it, expect } from 'vitest';
import { normalizeQrWebBase, isQrToken, qrFromWebUrl, qrWebLink } from '../src/utils/qrWebLink';

describe('normalizeQrWebBase — assainissement de l’URL publique des QR', () => {
  it('accepte les HTTPS propres', () => {
    expect(normalizeQrWebBase('https://talentsphere-desktop.onrender.com')).toBe(
      'https://talentsphere-desktop.onrender.com'
    );
  });

  it('retire le slash final et les chemins inutiles', () => {
    expect(normalizeQrWebBase('https://app.com/')).toBe('https://app.com');
    expect(normalizeQrWebBase('https://app.com/scan///')).toBe('https://app.com/scan');
  });

  it('refuse HTTP sauf loopback explicitement autorisé', () => {
    expect(normalizeQrWebBase('http://app.com')).toBe('');
    expect(normalizeQrWebBase('http://localhost:3000')).toBe('');
    expect(normalizeQrWebBase('http://localhost:3000', true)).toBe('http://localhost:3000');
    expect(normalizeQrWebBase('http://127.0.0.1:3000', true)).toBe('http://127.0.0.1:3000');
  });

  it('refuse identifiants, query, hash et retours ligne (injection)', () => {
    expect(normalizeQrWebBase('https://user:pass@app.com')).toBe('');
    expect(normalizeQrWebBase('https://app.com?x=1')).toBe('');
    expect(normalizeQrWebBase('https://app.com#frag')).toBe('');
    expect(normalizeQrWebBase('https://app.com\n#qr=vol')).toBe('');
    expect(normalizeQrWebBase('pas une url')).toBe('');
    expect(normalizeQrWebBase('')).toBe('');
  });
});

describe('isQrToken — validation des tokens QR', () => {
  it('accepte les formats TSQR et TSEMP', () => {
    expect(isQrToken('TSQR|ent123|site456')).toBe(true);
    expect(isQrToken('TSEMP|ent123|emp789|EMP-A')).toBe(true);
  });

  it('refuse tout le reste', () => {
    expect(isQrToken('TSQR')).toBe(false);
    expect(isQrToken('XSQR|a|b')).toBe(false);
    expect(isQrToken('TSQR|a\nb')).toBe(false);
    expect(isQrToken('x'.repeat(500))).toBe(false);
    expect(isQrToken(null)).toBe(false);
    expect(isQrToken(123)).toBe(false);
  });
});

describe('qrWebLink — construction du lien encodé dans le QR', () => {
  const token = 'TSQR|653f2a|b1c2';

  it('construit un lien avec le token en fragment (jamais envoyé au serveur)', () => {
    const link = qrWebLink(token, 'https://talentsphere-desktop.onrender.com');
    expect(link).toBe(
      'https://talentsphere-desktop.onrender.com/#qr=' + encodeURIComponent(token)
    );
    expect(link).toContain('#qr=');
    expect(link).not.toContain('?qr=');
  });

  it('refuse un token invalide ou une base invalide', () => {
    expect(qrWebLink('invalide', 'https://app.com')).toBe('');
    expect(qrWebLink(token, 'http://app.com')).toBe('');
  });

  it('refuse un lien trop long (> 230 caractères, limitation QR)', () => {
    const longToken = 'TSEMP|' + 'x'.repeat(220) + '|e|1';
    expect(qrWebLink(longToken, 'https://app.com')).toBe('');
  });
});

describe('qrFromWebUrl — extraction du token depuis une URL scannée', () => {
  it('extraction depuis le query string ?qr=', () => {
    expect(qrFromWebUrl('https://app.com/?qr=TSQR|a|b')).toBe('TSQR|a|b');
    expect(qrFromWebUrl('https://app.com/?token=TSEMP|a|b|C')).toBe('TSEMP|a|b|C');
  });

  it('extraction depuis le fragment #/...?qr=', () => {
    expect(qrFromWebUrl('https://app.com/#/?qr=TSQR|a|b')).toBe('TSQR|a|b');
  });

  it('refuse les tokens invalides et les URLs cassées', () => {
    expect(qrFromWebUrl('https://app.com/?qr=faux')).toBe('');
    expect(qrFromWebUrl('pas une url')).toBe('');
    expect(qrFromWebUrl('ftp://app.com/?qr=TSQR|a|b')).toBe('');
  });
});