import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { Activity } from 'lucide-react';
import { registerDoctor } from '../../../services/doctorService';
import { getSpecialtiesAndDepartments } from '../../../services/internalService';
import { useAsync } from '../../../Hooks/useAsync';
import { useAuth } from '../../../Hooks/useAuth';
import { useForm } from '../../../Hooks/useForm';
import { useToast } from '../../../Hooks/useToast';
import { required } from '../../../utils/validate';
import AsyncState from '../../Common/AsyncState';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

const EMPTY = {
    departmentId: '', specialtyId: '', licenseNumber: '', education: '',
    experience: '0', profilePicture: null, description: ''
};

function validate(values) {
    const errors = required(values, {
        departmentId: 'Department', specialtyId: 'Specialty', licenseNumber: 'License number', description: 'Description'
    });
    const experience = Number(values.experience);
    const image = values.profilePicture;

    if (values.experience === '' || !Number.isInteger(experience) || experience < 0 || experience > 80) {
        errors.experience = 'Enter the years of experience, from 0 to 80.';
    }

    if (!image) {
        errors.profilePicture = 'Profile picture is required.';
    } else if (!['image/jpeg', 'image/png'].includes(image.type)) {
        errors.profilePicture = 'Only JPEG and PNG images are allowed.';
    } else if (image.size > MAX_IMAGE_SIZE) {
        errors.profilePicture = 'The image must be 5MB or smaller.';
    }

    return errors;
}

function DoctorRegister() {
    const navigate = useNavigate();
    const { showSuccess } = useToast();
    const { authUserData: { accessToken } } = useAuth();

    const load = useCallback(() => getSpecialtiesAndDepartments(accessToken), [accessToken]);
    const state = useAsync(load);

    const form = useForm(EMPTY, validate, async (values) => {
        const payload = new FormData();
        Object.entries(values).forEach(([key, value]) => payload.append(key, value));

        await registerDoctor(payload, accessToken);
        showSuccess('Your application is sent. An administrator will review it.');
        navigate('/dashboard');
    });

    return (
        <section id="doctor-register">
            <form id="register-doctor-form" className="auth-form" onSubmit={form.handleSubmit} noValidate>
                <div className="form-header">
                    <p className="form-logo"><Activity className="activity" /></p>
                    <PageTitle title="Apply for Doctor" className="form-heading" />
                    <p>Become a Doctor at MediCare</p>
                </div>

                <AsyncState state={state} loadingText="Loading departments…">
                    {({ departments, specialties }) => <div className="form-fields">
                        <FormField as="select" label="Department" required {...form.field('departmentId')}>
                            <option value="">--Choose One--</option>
                            {departments.map((d) => <option value={d.id} key={d.id}>{d.name}</option>)}
                        </FormField>

                        <FormField as="select" label="Specialty" required {...form.field('specialtyId')}>
                            <option value="">--Choose One--</option>
                            {specialties.map((s) => <option value={s.id} key={s.id}>{s.name}</option>)}
                        </FormField>

                        <FormField label="License number" required {...form.field('licenseNumber')} />
                        <FormField label="Education (optional)" maxLength={255} {...form.field('education')} />
                        <FormField label="Years of experience" type="number" min={0} max={80} required {...form.field('experience')} />

                        {/* A file input cannot be given a value */}
                        <FormField
                            {...form.field('profilePicture')}
                            value={undefined}
                            label="Profile Picture"
                            type="file"
                            accept="image/jpeg,image/png"
                            help="JPEG or PNG, up to 5MB"
                            required
                        />

                        <FormField as="textarea" label="Description" help="A short description for patients" required {...form.field('description')} />

                        <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

                        <div className="form-btn">
                            <SubmitButton isBusy={form.isBusy} busyLabel="Sending…">Apply</SubmitButton>
                        </div>
                    </div>}
                </AsyncState>
            </form>
        </section>
    );
}

export default DoctorRegister;
