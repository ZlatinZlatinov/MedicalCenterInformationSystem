import { Link, useLocation, useNavigate } from 'react-router';
import { Activity, MoveLeft } from 'lucide-react';
import { GoogleLogin } from '@react-oauth/google';
import { loginUser, loginWithGoogle } from '../../../services/authService';
import { useAuth } from '../../../Hooks/useAuth';
import { useForm } from '../../../Hooks/useForm';
import { email, password, required } from '../../../utils/validate';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

const validate = (values) => ({
    ...email(values),
    ...password(values),
    ...required(values, { email: 'Email', password: 'Password' })
});

function LoginPage() {
    const { setAuthUserData } = useAuth();
    const navigate = useNavigate();
    const location = useLocation();
    const form = useForm({ email: '', password: '' }, validate, async (values) => signIn(await loginUser(values)));

    function signIn({ id, role, email, username, accessToken }) {
        setAuthUserData({ id, role, email, username, accessToken, isLoggedIn: true });
        // Back to the page that asked for a login
        navigate(location.state?.from ?? '/');
    }

    async function handleGoogleSuccess(response) {
        try {
            signIn(await loginWithGoogle(response.credential));
        } catch (error) {
            form.setMessage({ type: 'error', text: error.message });
        }
    }

    return (
        <section id="login-page">
            <form id="login-form" className="auth-form" onSubmit={form.handleSubmit} noValidate>
                <div className="form-header">
                    <p className="form-logo"><Activity className="activity" /></p>
                    <PageTitle title="Login" className="form-heading">Welcome Back</PageTitle>
                    <p>Sign in to access your MediCare account</p>
                </div>

                <div className="form-fields">
                    <FormField label="Email" type="email" autoComplete="email" required {...form.field('email')} />
                    <FormField label="Password" type="password" autoComplete="current-password" required {...form.field('password')} />

                    <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

                    <div className="form-btn">
                        <SubmitButton isBusy={form.isBusy} busyLabel="Signing in…">Sign In</SubmitButton>
                    </div>

                    <div className="oauth-separator">
                        <span>or sign in with</span>
                    </div>

                    <div className="google-btn-wrapper">
                        <GoogleLogin
                            onSuccess={handleGoogleSuccess}
                            onError={() => form.setMessage({ type: 'error', text: 'Google sign-in failed!' })}
                            text="signin_with"
                            shape="rectangular"
                        />
                    </div>
                </div>

                <div className="form-footer">
                    <p>Don't have an account? <Link to="/register" className="blue-redirect">Register here</Link></p>
                    <p><Link to="/" className="form-redirect"><MoveLeft /><span>Back To Home</span></Link></p>
                </div>
            </form>
        </section>
    );
}

export default LoginPage;
