const CLINIC_TIME_ZONE = 'Europe/Sofia';

export function toDateString(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

/** Today in the clinic as YYYY-MM-DD: a visitor in another time zone may already have another day. */
export function todayInClinic() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: CLINIC_TIME_ZONE, year: 'numeric', month: '2-digit', day: '2-digit'
    }).format(new Date());
}

/** '2026-12-04' → 'Friday, 4 December 2026' */
export function toLongDate(dateString) {
    const [year, month, day] = dateString.split('-').map(Number);

    return new Date(year, month - 1, day).toLocaleDateString('en-GB', {
        weekday: 'long', day: 'numeric', month: 'long', year: 'numeric'
    });
}

/** The weeks of a month, Monday first: arrays of seven date strings, null outside the month. */
export function getWeeks(year, month) {
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const emptyBefore = (new Date(year, month, 1).getDay() + 6) % 7;
    const days = [
        ...Array(emptyBefore).fill(null),
        ...Array.from({ length: daysInMonth }, (_, i) => toDateString(new Date(year, month, i + 1)))
    ];

    while (days.length % 7) {
        days.push(null);
    }

    return Array.from({ length: days.length / 7 }, (_, i) => days.slice(i * 7, i * 7 + 7));
}
