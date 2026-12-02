import { useCallback, useState } from 'react';
import { Link, useLocation } from 'react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { daysOfWeek, monthsOfYear } from '../../../Constants/calendar';
import { bookAppointment } from '../../../services/appointmentsService';
import { getDoctorSchedule } from '../../../services/doctorService';
import { useAsync } from '../../../Hooks/useAsync';
import { useAuth } from '../../../Hooks/useAuth';
import { getWeeks, todayInClinic, toLongDate } from '../../../utils/date';
import AsyncState from '../../Common/AsyncState';
import FormMessage from '../../Common/FormMessage';

// Free slots come from the server without the past ones; booked slots are shown but cannot be chosen
function mergeSlots({ availableSlots = [], bookedSlots = [] }) {
    const slots = [
        ...availableSlots.map(({ time }) => ({ time: time.slice(0, 5), isBooked: false })),
        ...bookedSlots.map(({ time }) => ({ time: time.slice(0, 5), isBooked: true }))
    ];

    return slots.sort((a, b) => a.time.localeCompare(b.time));
}

function CalendarApp({ doctorId, onBooked }) {
    const { authUserData } = useAuth();
    const location = useLocation();
    const [today] = useState(todayInClinic);
    const [todayYear, todayMonth] = today.split('-').map(Number);

    const [{ year, month }, setMonth] = useState({ year: todayYear, month: todayMonth - 1 });
    const [date, setDate] = useState(today);
    const [time, setTime] = useState(null);
    const [error, setError] = useState(null);
    const [isBusy, setIsBusy] = useState(false);

    const load = useCallback(() => getDoctorSchedule(doctorId, date), [doctorId, date]);
    const schedule = useAsync(load);

    const isFirstMonth = year === todayYear && month === todayMonth - 1;

    function changeMonth(step) {
        const next = new Date(year, month + step, 1);
        setMonth({ year: next.getFullYear(), month: next.getMonth() });
    }

    function chooseDate(newDate) {
        setDate(newDate);
        setTime(null);
        setError(null);
    }

    async function handleSubmit(e) {
        e.preventDefault();

        if (isBusy) {
            return;
        }

        if (!authUserData.isLoggedIn) {
            setError(<>Please log in to book an appointment. <Link to="/login" state={{ from: location.pathname }}>Go to login</Link></>);
            return;
        }

        if (!time) {
            setError('Please choose a time.');
            return;
        }

        setError(null);
        setIsBusy(true);

        try {
            await bookAppointment({
                doctorId, appointmentDate: date, appointmentTime: time, isInitial: true, isNzok: false
            }, authUserData.accessToken);

            onBooked(`Your appointment is booked for ${toLongDate(date)} at ${time}.`);
        } catch (bookingError) {
            // The slot may have just been taken, so the list is loaded again
            setError(bookingError.message);
            setTime(null);
            setIsBusy(false);
            schedule.reload();
        }
    }

    return (
        <form className="calendar-app" onSubmit={handleSubmit}>
            <div className="navigate-date">
                <button type="button" className="icon-btn" aria-label="Previous month" disabled={isFirstMonth} onClick={() => changeMonth(-1)}>
                    <ChevronLeft size={24} color='var(--primary-orange)' />
                </button>
                <h3 aria-live="polite">{monthsOfYear[month]} {year}</h3>
                <button type="button" className="icon-btn" aria-label="Next month" onClick={() => changeMonth(1)}>
                    <ChevronRight size={24} color='var(--primary-orange)' />
                </button>
            </div>

            <table className="calendar">
                <caption className="visually-hidden">Choose a day</caption>
                <thead>
                    <tr>{daysOfWeek.map(({ id, name }) => <th key={id} scope="col" abbr={name}>{name.slice(0, 3)}</th>)}</tr>
                </thead>
                <tbody>
                    {getWeeks(year, month).map((week, index) => (
                        <tr key={index}>
                            {week.map((day, column) => (
                                <td key={day ?? `empty-${column}`}>
                                    {day && <button
                                        type="button"
                                        className={day === today ? 'current-day' : undefined}
                                        aria-label={toLongDate(day)}
                                        aria-current={day === today ? 'date' : undefined}
                                        aria-pressed={day === date}
                                        disabled={day < today}
                                        onClick={() => chooseDate(day)}
                                    >{Number(day.slice(8))}</button>}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>

            <fieldset className="time-slots">
                <legend>Times on {toLongDate(date)}</legend>

                <AsyncState
                    state={schedule}
                    loadingText="Loading times…"
                    isEmpty={(data) => !mergeSlots(data).some((slot) => !slot.isBooked)}
                    empty={<p>There are no free times on this day. Please choose another day.</p>}
                >
                    {(data) => (
                        <div className="slot-grid">
                            {mergeSlots(data).map((slot) => (
                                <label key={slot.time} className="slot">
                                    <input
                                        type="radio"
                                        name="time"
                                        value={slot.time}
                                        checked={time === slot.time}
                                        disabled={slot.isBooked}
                                        onChange={() => { setTime(slot.time); setError(null); }}
                                    />
                                    <span>{slot.time}{slot.isBooked && <span className="visually-hidden"> booked</span>}</span>
                                </label>
                            ))}
                        </div>
                    )}
                </AsyncState>
            </fieldset>

            <FormMessage type="error">{error}</FormMessage>

            <button type="submit" className="book-doctor-btn" aria-disabled={isBusy}>
                {isBusy ? 'Booking…' : 'Book Appointment'}
            </button>
        </form>
    );
}

export default CalendarApp;
