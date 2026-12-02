import { Link, useNavigate } from 'react-router';
import { Activity, MoveLeft } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { registerUser, loginWithGoogle } from '../../../services/authService';
import { useAuth } from '../../../Hooks/useAuth';
import { useForm } from '../../../Hooks/useForm';
import { email, password, required } from '../../../utils/validate';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

const EMPTY = { username: '', phoneNumber: '', email: '', password: '', confirmPassword: '' };

function validate(values) {
    const errors = { ...email(values), ...password(values) };

    if (values.username.trim().length < 5) {
        errors.username = 'Enter your first and last name, at least 5 characters.';
    }

    if (!/^\+?\d{10,12}$/.test(values.phoneNumber.trim())) {
        errors.phoneNumber = 'Enter a Bulgarian phone number like 0888123456.';
    }

    if (values.password !== values.confirmPassword) {
        errors.confirmPassword = 'The two passwords are not the same.';
    }

    return {
        ...errors,
        ...required(values, {
            username: 'Name', phoneNumber: 'Phone number', email: 'Email',
            password: 'Password', confirmPassword: 'Confirm password'
        })
    };
}

function RegisterPage() {
    const { setAuthUserData } = useAuth();
    const navigate = useNavigate();
    const form = useForm(EMPTY, validate, async (values) => {
        await registerUser(values);
        form.reset();
        return 'Your account is created. Check your email for the verification link.';
    });

    async function handleGoogleSuccess(response) {
        try {
            const { id, role, email, username, accessToken } = await loginWithGoogle(response.credential);
            setAuthUserData({ id, role, email, username, accessToken, isLoggedIn: true });
            navigate('/');
        } catch (error) {
            form.setMessage({ type: 'error', text: error.message });
        }
    }

    return (
        <section id="register-page">
            <form id="register-form" className="auth-form" onSubmit={form.handleSubmit} noValidate>
                <div className="form-header">
                    <p className="form-logo"><Activity className="activity" /></p>
                    <PageTitle title="Register" className="form-heading">Create Account</PageTitle>
                    <p>Join MediCare today. All fields are required.</p>
                </div>

                <div className="form-fields">
                    <FormField label="First & Last Name" autoComplete="name" maxLength={50} required {...form.field('username')} />
                    <FormField label="Phone Number" type="tel" autoComplete="tel" maxLength={13} required {...form.field('phoneNumber')} />
                    <FormField label="Email" type="email" autoComplete="email" required {...form.field('email')} />
                    <FormField label="Password" type="password" autoComplete="new-password" help="At least 6 characters" required {...form.field('password')} />
                    <FormField label="Confirm Password" type="password" autoComplete="new-password" required {...form.field('confirmPassword')} />

                    <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

                    <div className="form-btn">
                        <SubmitButton isBusy={form.isBusy} busyLabel="Creating account…">Create Account</SubmitButton>
                    </div>

                    <div className="oauth-separator">
                        <span>or register with</span>
                    </div>

                    <div className="google-btn-wrapper">
                        <GoogleLogin
                            onSuccess={handleGoogleSuccess}
                            onError={() => form.setMessage({ type: 'error', text: 'Google registration failed!' })}
                            text="signup_with"
                            shape="rectangular"
                        />
                    </div>
                </div>

                <div className="form-footer">
                    <p>Already have an account? <Link to="/login" className="blue-redirect">Sign In</Link></p>
                    <p><Link to="/" className="form-redirect"><MoveLeft /><span>Back To Home</span></Link></p>
                </div>
            </form>
        </section>
    );
}

export default RegisterPage;
