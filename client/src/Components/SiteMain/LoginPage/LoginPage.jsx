import { Link, useNavigate } from "react-router";
import { Activity, MoveLeft, TriangleAlert } from 'lucide-react';
import { useState } from "react";
import { loginUser, loginWithGoogle } from "../../../services/authService";
import { useAuth } from "../../../Hooks/useAuth";
import { GoogleLogin } from "@react-oauth/google";

const initialMessage = "Sign in to access your MediCare account";

function LoginPage() {
    const { setAuthUserData } = useAuth();
    const navigate = useNavigate();
    const [formMessage, setFormMessage] = useState(initialMessage);
    const [formData, setFormData] = useState({
        email: '',
        password: ''
    });

    function handleOnChange(e) {
        const name = e.target.name;
        const value = e.target.value;

        setFormData(prev => ({
            ...prev,
            [name]: value
        }));
    }

    async function handleOnSubmit(e) {
        e.preventDefault();

        if (!formData.email || !formData.password) {
            setFormMessage("All fields a required!");
            return;
        }

        try {
            const authData = await loginUser(formData);

            setAuthUserData({
                id: authData.id,
                role: authData.role,
                email: authData.email,
                username: authData.username,
                isLoggedIn: true,
                accessToken: authData.accessToken,
            });

            navigate('/');
        } catch (error) {
            setFormMessage(error.message);
        }
    }

    async function handleGoogleSuccess(credentialResponse) {
        try {
            const authData = await loginWithGoogle(credentialResponse.credential);

            setAuthUserData({
                id: authData.id,
                role: authData.role,
                email: authData.email,
                username: authData.username,
                isLoggedIn: true,
                accessToken: authData.accessToken,
            });

            navigate('/');
        } catch (error) {
            setFormMessage(error.message || "Google sign in failed!");
        }
    }

    return (
        <section id="login-page">
            <form id="login-form" className="auth-form" onSubmit={handleOnSubmit}>
                <div className="form-header">
                    <p className="form-logo">
                        {formMessage === initialMessage ? <Activity className="activity" /> :
                            <TriangleAlert color='red' size={32} />}
                    </p>
                    <h2 className="form-heading">Welcome Back</h2>
                    <span>{formMessage}</span>
                </div>

                <div className="form-fields">
                    <div className="input-field">
                        <label htmlFor="email">Email</label>
                        <input
                            type="email"
                            name="email"
                            id="email"
                            value={formData.email}
                            onChange={handleOnChange}
                        />
                    </div>

                    <div className="input-field">
                        <label htmlFor="password">Password</label>
                        <input
                            type="password"
                            name="password"
                            id="password"
                            minLength={6}
                            value={formData.password}
                            onChange={handleOnChange}
                        />
                    </div>

                    <div className="form-btn">
                        <input type="submit" value="Sign In" className="auth-btn" />
                    </div>

                    <div className="oauth-separator">
                        <span>or sign in with</span>
                    </div>

                    <div className="google-btn-wrapper">
                        <GoogleLogin
                            onSuccess={handleGoogleSuccess}
                            onError={() => setFormMessage("Google sign in failed!")}
                            text="signin_with"
                            shape="rectangular"
                            width="100%"
                        />
                    </div>
                </div>

                <div className="form-footer">
                    <p>Don't have an account? <Link to='/register' className="blue-redirect">Register here</Link></p>
                    <p><Link to='/' className="form-redirect"><MoveLeft /><span>Back To Home</span></Link></p>
                </div>
            </form>
        </section>
    );
}

export default LoginPage;