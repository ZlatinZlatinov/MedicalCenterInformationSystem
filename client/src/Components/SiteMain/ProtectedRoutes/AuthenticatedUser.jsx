import { Navigate, Outlet, useLocation } from 'react-router';
import { useAuth } from '../../../Hooks/useAuth';

function AuthenticatedUser() {
    const { authUserData } = useAuth();
    const { pathname } = useLocation();

    if (!authUserData.isLoggedIn) {
        return <Navigate to='/login' replace state={{ from: pathname }} />
    }

    return <Outlet />
} 

export default AuthenticatedUser;
