import { Routes, Route } from 'react-router';

import HomePage from './HomePage/HomePage';
import AboutPage from './AboutPage/AboutPage';
import ContactPage from './ContactPage/ContactPage';
import LoginPage from './LoginPage/LoginPage';
import RegisterPage from './RegisterPage/RegisterPage';
import VerifyEmail from './VerifyEmail/VerifyEmail';
import Dashboard from './Dashboard/Dashboard';
import DoctorSchedule from './DoctorSchedule/DoctorScheDule';
import DoctorDetails from './DoctorDetails/DoctorDetails';
import DoctorsList from './DoctorsList/DoctorsList';
import DoctorRegister from './DoctorRegister/DoctorRegister';
import AuthenticatedUser from './ProtectedRoutes/AuthenticatedUser';
import AuthenticatedDoctor from './ProtectedRoutes/AuthenticatedDoctor';
import UpcommingAppointments from './Upcomming/Upcomming';
import AuthenticatedAdmin from './ProtectedRoutes/AuthenticatedAdmin';
import ManageStaff from './AdminManagement/ManageStaff';
import PageNotFound from './PageNotFound/PageNotFound';
import MyDocuments from './MyDocuments/MyDocuments';
import SymptomAssistant from './SymptomAssistant/SymptomAssistant';

function SiteMain() {
    return (
        <main id="site-main" tabIndex={-1}>
            <Routes>
                <Route path='/' element={<HomePage />} />
                <Route path='/about' element={<AboutPage />} />
                <Route path='/contact' element={<ContactPage />} />
                <Route path='/login' element={<LoginPage />} />
                <Route path='/register' element={<RegisterPage />} />
                <Route path='/verify-email' element={<VerifyEmail />} />

                {/* Protected Routes for Users */}
                <Route element={<AuthenticatedUser />}>
                    <Route path='/dashboard' element={<Dashboard />} />
                    <Route path='/become-a-doctor' element={<DoctorRegister />} />
                    <Route path='/upcomming-appointments' element={<UpcommingAppointments />} />
                    <Route path='/my-documents' element={<MyDocuments />} />
                    <Route path='/symptom-assistant' element={<SymptomAssistant />} />
                </Route>

                {/* Protected Routes for Doctors */}
                <Route element={<AuthenticatedDoctor />}>
                    <Route path='/schedule' element={<DoctorSchedule />} />
                </Route>

                {/* Protected Routes for Admin */}
                <Route element={<AuthenticatedAdmin />} >
                    <Route path='/manage-staff' element={<ManageStaff />} />
                </Route>

                <Route path='/doctors' element={<DoctorsList />} />
                <Route path='/doctors/:doctorId' element={<DoctorDetails />} />
                <Route path='*' element={<PageNotFound />} />
            </Routes>
        </main>
    );
}

export default SiteMain;