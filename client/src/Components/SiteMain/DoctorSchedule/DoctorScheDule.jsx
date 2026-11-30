import { useNavigate } from 'react-router';
import { createSchedule } from '../../../services/doctorService';
import { useAuth } from '../../../Hooks/useAuth';
import { useForm } from '../../../Hooks/useForm';
import { useToast } from '../../../Hooks/useToast';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'];
const DURATIONS = { 15: '15 minutes', 30: '30 minutes', 45: '45 minutes', 60: '1 hour' };
const MAX_PRICE = 500;

const INITIAL = {
    duration: '15',
    isFree: false,
    price: '0',
    ...Object.fromEntries(DAYS.flatMap((day) => [[`${day}Start`, '09:00'], [`${day}End`, '17:00']]))
};

function validate(values) {
    const errors = {};
    const price = Number(values.price);

    if (values.price === '' || !(price >= 0 && price <= MAX_PRICE)) {
        errors.price = `Enter a price from 0 to ${MAX_PRICE}.`;
    }

    for (const day of DAYS) {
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

function DoctorSchedule() {
    const navigate = useNavigate();
    const { showSuccess } = useToast();
    const { authUserData } = useAuth();

    const form = useForm(INITIAL, validate, async (values) => {
        await createSchedule({
            price: values.price,
            duration: Number(values.duration),
            isFree: values.isFree,
            weekDays: DAYS.map((day) => ({
                dayOfWeek: day,
                startTime: values[`${day}Start`],
                endTime: values[`${day}End`],
                isAvailable: true
            }))
        }, authUserData.accessToken);

        showSuccess('Your weekly schedule is saved.');
        navigate('/dashboard');
    });

    return (
        <section id="doc-schedule">
            <PageTitle title="Manage Schedule" />

            <form id="doc-schedule-form" className="auth-form" onSubmit={form.handleSubmit} noValidate>
                <fieldset>
                    <legend>Appointment Settings</legend>

                    <FormField as="select" label="Appointment Duration" {...form.field('duration')}>
                        {Object.entries(DURATIONS).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </FormField>

                    <div className="checkbox-field">
                        <input type="checkbox" name="isFree" id="isFree" checked={form.values.isFree} onChange={form.handleChange} />
                        <label htmlFor="isFree">Free Appointments</label>
                    </div>

                    <FormField label="Appointment Price" type="number" min={0} max={MAX_PRICE} step="0.01" {...form.field('price')} />
                </fieldset>

                {DAYS.map((day) => (
                    <fieldset key={day}>
                        <legend>{day}</legend>
                        <div className="time-row">
                            <FormField label="Start Time" type="time" {...form.field(`${day}Start`)} />
                            <FormField label="End Time" type="time" {...form.field(`${day}End`)} />
                        </div>
                    </fieldset>
                ))}

                <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

                <div className="form-btn">
                    <SubmitButton isBusy={form.isBusy} busyLabel="Saving…">Save</SubmitButton>
                </div>
            </form>
        </section>
    );
}

export default DoctorSchedule;
