import { Link, useSearchParams } from 'react-router';
import { Activity, MoveLeft } from 'lucide-react';
import { verifyEmail } from '../../../services/authService';
import { useForm } from '../../../Hooks/useForm';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

function VerifyEmail() {
    const [searchParams] = useSearchParams();
    const token = searchParams.get('token');
    const form = useForm({}, () => ({}), async () => {
        await verifyEmail(token);
        return 'Your email is verified. You can log in now.';
    });

    const isDone = form.message?.type === 'success';

    return (
        <section id="verify-email">
            <form id="confirm-email" className="auth-form" onSubmit={form.handleSubmit}>
                <div className="form-header">
                    <p className="form-logo"><Activity className="activity" /></p>
                    <PageTitle title="Verify Email" className="form-heading" />
                </div>

                <div className="form-fields">
                    <FormMessage type={token ? form.message?.type : 'error'}>
                        {token ? form.message?.text : 'This link is not complete. Open the link from your email again.'}
                    </FormMessage>

                    {token && !isDone && <>
                        <p className="text-center">Click the button below to confirm your email address and activate your account.</p>
                        <div className="form-btn">
                            <SubmitButton isBusy={form.isBusy} busyLabel="Verifying…">Verify Email</SubmitButton>
                        </div>
                    </>}

                    {isDone && <Link to="/login" className="btn blue-btn">Go to login</Link>}
                </div>

                <div className="form-footer">
                    <p><Link to="/" className="form-redirect"><MoveLeft /><span>Back To Home</span></Link></p>
                </div>
            </form>
        </section>
    );
}

export default VerifyEmail;
