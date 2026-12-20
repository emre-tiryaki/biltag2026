// Local YYYY-MM-DD, not UTC (same as the web client).
export const todayIso = () => new Date().toLocaleDateString('sv-SE');

const MONTHS = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const WEEKDAYS = ['Pazar', 'Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi'];
export { MONTHS };

// Hermes may lack Turkish locale data, so dates are spelled out here instead of toLocaleDateString('tr-TR').
const at = (date: string) => new Date(`${date.slice(0, 10)}T12:00:00`);
export const weekday = (date: string) => WEEKDAYS[at(date).getDay()];
export const shortDate = (date: string) => `${at(date).getDate()} ${MONTHS[at(date).getMonth()]}`;
