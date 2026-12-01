import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { createSchedule, getOwnSchedule } from '../../../services/doctorService';
import { useAsync } from '../../../Hooks/useAsync';
import { useAuth } from '../../../Hooks/useAuth';
import { useForm } from '../../../Hooks/useForm';
import { useToast } from '../../../Hooks/useToast';
import AsyncState from '../../Common/AsyncState';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const WEEKEND = ['Saturday', 'Sunday'];
const DURATIONS = { 15: '15 minutes', 30: '30 minutes', 45: '45 minutes', 60: '1 hour' };
const MAX_PRICE = 500;

// "10:00:00" → "10:00"
const toTime = (time, other) => time?.slice(0, 5) ?? other;

// The values of the form for a saved week. Without one: working days from 09:00 to 17:00.
function toValues({ duration = 15, isFree = false, price = 0, weekDays = [] }) {
    const values = { duration: String(duration), isFree, price: String(price) };

    for (const day of DAYS) {
        const saved = weekDays.find(({ dayOfWeek }) => dayOfWeek === day);

        values[`${day}Works`] = weekDays.length > 0 ? Boolean(saved?.isAvailable) : !WEEKEND.includes(day);
        values[`${day}Start`] = toTime(saved?.startTime, '09:00');
        values[`${day}End`] = toTime(saved?.endTime, '17:00');
    }

    return values;
}

function toWeekDay(values, day) {
    const isAvailable = values[`${day}Works`];

    return {
        dayOfWeek: day,
        isAvailable,
        startTime: isAvailable ? values[`${day}Start`] : null,
        endTime: isAvailable ? values[`${day}End`] : null
    };
}

function validate(values) {
    const errors = {};
    const price = Number(values.price);

    if (values.price === '' || !(price >= 0 && price <= MAX_PRICE)) {
        errors.price = `Enter a price from 0 to ${MAX_PRICE}.`;
    }

    for (const day of DAYS.filter((name) => values[`${name}Works`])) {
        const start = values[`${day}Start`];
        const end = values[`${day}End`];

        if (!start) {
            errors[`${day}Start`] = `Enter the start time for ${day}.`;
        } else if (!end) {
            errors[`${day}End`] = `Enter the end time for ${day}.`;
        } else if (start >= end) {
            errors[`${day}End`] = 'The end time must be after the start time.';
        }
    }

    return errors;
}

function CheckboxField({ id, label, form }) {
    return (
        <div className="checkbox-field">
            <input type="checkbox" name={id} id={id} checked={form.values[id]} onChange={form.handleChange} />
            <label htmlFor={id}>{label}</label>
        </div>
    );
}

// `saved` is the answer of the server. The form reads it once, so it is shown only after loading.
function ScheduleForm({ saved, accessToken }) {
    const navigate = useNavigate();
    const { showSuccess } = useToast();

    const form = useForm(toValues(saved), validate, async (values) => {
        await createSchedule({
            price: values.price,
            duration: Number(values.duration),
            isFree: values.isFree,
            weekDays: DAYS.map((day) => toWeekDay(values, day))
        }, accessToken);

        showSuccess('Your weekly schedule is saved.');
        navigate('/dashboard');
    });

    // The API accepts other durations too: without its own option, the list would show a wrong one
    const durations = saved.duration ? { [saved.duration]: `${saved.duration} minutes`, ...DURATIONS } : DURATIONS;

    return (
        <form id="doc-schedule-form" className="auth-form" onSubmit={form.handleSubmit} noValidate>
            {!saved.weekDays?.length && <p>{saved.notice ?? 'You have no saved schedule yet.'}</p>}

            <fieldset>
                <legend>Appointment Settings</legend>

                <FormField as="select" label="Appointment Duration" {...form.field('duration')}>
                    {Object.entries(durations).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                </FormField>

                <CheckboxField id="isFree" label="Free Appointments" form={form} />

                <FormField label="Appointment Price" type="number" min={0} max={MAX_PRICE} step="0.01" {...form.field('price')} />
            </fieldset>

            {DAYS.map((day) => (
                <fieldset key={day}>
                    <legend>{day}</legend>

                    <CheckboxField id={`${day}Works`} label="Working day" form={form} />

                    {form.values[`${day}Works`] && (
                        <div className="time-row">
                            <FormField label="Start Time" type="time" {...form.field(`${day}Start`)} />
                            <FormField label="End Time" type="time" {...form.field(`${day}End`)} />
                        </div>
                    )}
                </fieldset>
            ))}

            <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

            <div className="form-btn">
                <SubmitButton isBusy={form.isBusy} busyLabel="Saving…">Save</SubmitButton>
            </div>
        </form>
    );
}

// A doctor who is not approved has no week, and the server refuses to save one. After any other
// error the form is not shown: saving its defaults would replace the real week.
async function loadSchedule(accessToken) {
    try {
        return await getOwnSchedule(accessToken);
    } catch (error) {
        if (error.status === 403) {
            return { notice: error.message };
        }

        throw error;
    }
}

function DoctorSchedule() {
    const { authUserData: { accessToken } } = useAuth();

    const load = useCallback(() => loadSchedule(accessToken), [accessToken]);
    const state = useAsync(load);

    return (
        <section id="doc-schedule">
            <PageTitle title="Manage Schedule" />

            <AsyncState state={state} loadingText="Loading your schedule…">
                {(saved) => <ScheduleForm saved={saved} accessToken={accessToken} />}
            </AsyncState>
        </section>
    );
}

export default DoctorSchedule;
