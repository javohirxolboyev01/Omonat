import { looksLikeSecret, maskSensitiveText } from './sensitive-data';

describe('maskSensitiveText', () => {
  it('masks bank card numbers, keeping the last 4 digits', () => {
    expect(maskSensitiveText('Karta: 8600 1234 5678 9012')).toBe('Karta: •••• 9012');
    expect(maskSensitiveText('8600123456789012')).toBe('•••• 9012');
  });

  it('masks passport series', () => {
    expect(maskSensitiveText('Pasport AA1234567 topildi')).toBe('Pasport AA•••••67 topildi');
  });

  it('masks Uzbek phone numbers', () => {
    const out = maskSensitiveText('Tel: +998 90 123 45 67');
    expect(out).not.toContain('123 45');
    expect(out.endsWith('67')).toBe(true);
  });

  it('leaves ordinary text untouched', () => {
    const text = 'Qora charm hamyon, Chilonzor 2024';
    expect(maskSensitiveText(text)).toBe(text);
  });
});

describe('looksLikeSecret', () => {
  it('detects a Luhn-valid card number', () => {
    expect(looksLikeSecret('4111 1111 1111 1111')).toBe(true);
  });

  it('ignores long digit runs that fail Luhn', () => {
    expect(looksLikeSecret('4111111111111112')).toBe(false);
  });

  it('detects PIN / CVV / SMS codes in several languages', () => {
    expect(looksLikeSecret('pin 1234')).toBe(true);
    expect(looksLikeSecret('CVV: 123')).toBe(true);
    expect(looksLikeSecret('sms kod 54321')).toBe(true);
    expect(looksLikeSecret('пароль 123456')).toBe(true);
    expect(looksLikeSecret('Пин-код: 4321')).toBe(true);
    expect(looksLikeSecret('скиньте код из смс 123456')).toBe(true);
  });

  it('matches keywords only as whole words', () => {
    expect(looksLikeSecret('Spinner 2024 modeli')).toBe(false);
    expect(looksLikeSecret('кодекс 2023 года')).toBe(false);
  });

  it('does not flag normal descriptions', () => {
    expect(looksLikeSecret('Telefon qora rangda, 2 ta stiker bor')).toBe(false);
  });
});
