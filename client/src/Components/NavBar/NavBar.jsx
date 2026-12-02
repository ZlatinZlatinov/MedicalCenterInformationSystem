import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router';
import { Activity, Menu, User, X } from 'lucide-react';
import { logOutUser } from '../../services/authService';
import { useAuth } from '../../Hooks/useAuth';
import { useToast } from '../../Hooks/useToast';

const LINKS = [
    { to: '/', label: 'Home' },
    { to: '/about', label: 'About' },
    { to: '/doctors', label: 'Find a Doctor' },
    { to: '/contact', label: 'Contact' }
];

function NavBar() {
    const navigate = useNavigate();
    const { authUserData, setAuthUserData } = useAuth();
    const { showSuccess, showError } = useToast();
    const [isOpen, setIsOpen] = useState(false);
    const headerRef = useRef(null);
    const buttonRef = useRef(null);

    const close = () => setIsOpen(false);

    useEffect(() => {
        if (!isOpen) {
            return;
        }

        function handleKeyDown(e) {
            if (e.key === 'Escape') {
                setIsOpen(false);
                buttonRef.current.focus();
            }
        }

        function handlePointerDown(e) {
            if (!headerRef.current.contains(e.target)) {
                setIsOpen(false);
            }
        }

        document.addEventListener('keydown', handleKeyDown);
        document.addEventListener('pointerdown', handlePointerDown);

        return () => {
            document.removeEventListener('keydown', handleKeyDown);
            document.removeEventListener('pointerdown', handlePointerDown);
        };
    }, [isOpen]);

    async function handleLogOut() {
        const { accessToken } = authUserData;

        close();
        navigate('/');
        setAuthUserData(null);

        // This browser is signed out either way; only the server may still accept the token
        try {
            await logOutUser(accessToken);
            showSuccess('You are logged out.');
        } catch {
            showError('You are logged out on this device, but we could not reach the server to end the session.');
        }
    }

    return (
        <header id="site-header" ref={headerRef}>
            <div className="site-logo">
                <Link to="/" onClick={close}>
                    <Activity className="activity" />
                    <span>MediCare</span>
                </Link>
            </div>

            <button
                type="button"
                ref={buttonRef}
                className="menu-btn"
                aria-expanded={isOpen}
                aria-controls="site-menu"
                onClick={() => setIsOpen(!isOpen)}
            >
                {isOpen ? <X size={28} /> : <Menu size={28} />}
                <span className="visually-hidden">Menu</span>
            </button>

            {/* Below 900px CSS hides it completely while closed, so it cannot take the focus */}
            <div id="site-menu" className={isOpen ? 'open' : undefined}>
                <nav id="nav-bar" aria-label="Main">
                    <ul className="main-nav">
                        {LINKS.map(({ to, label }) => (
                            <li key={to}><NavLink to={to} end={to === '/'} onClick={close}>{label}</NavLink></li>
                        ))}
                    </ul>
                </nav>

                {authUserData.isLoggedIn ?
                    <div className="auth-btns">
                        <Link to="/dashboard" className="profile-btn" onClick={close}>
                            <User size={20} />
                            <span className="visually-hidden">Dashboard of </span>
                            <span className="profile-name">{authUserData.username}</span>
                        </Link>
                        <button type="button" className="btn orange-btn" onClick={handleLogOut}>Logout</button>
                    </div> :
                    <div className="auth-btns">
                        <Link to="/login" className="btn orange-btn" onClick={close}>Login</Link>
                        <Link to="/register" className="btn blue-btn" onClick={close}>Register</Link>
                    </div>}
            </div>
        </header>
    );
}

export default NavBar;
