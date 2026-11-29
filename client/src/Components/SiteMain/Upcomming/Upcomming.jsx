import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router';
import { getUpcommingAppointments } from '../../../services/appointmentsService';
import { useAuth } from '../../../Hooks/useAuth';
import DoctorUpcomming from './DoctorUpcomming';
import UserUpcomming from './UserUpcomming';

function UpcommingAppointments() {
    const [searchParams, setSearchParams] = useSearchParams();
    const [appointments, setAppointments] = useState([]);
    const { authUserData } = useAuth();

    const query = searchParams.get('filter') || searchParams.get('status') ||
        (authUserData.role === 'doctor' ? 'today' : 'confirmed');
    const path = authUserData.role === 'doctor' ? 'doctor' : 'patient';

    function handleOnchange(value, queryOptions) {
        setSearchParams({ [queryOptions]: value });
    }

    function handleOnCancelled(appointmentId) {
        setAppointments(prev => prev.filter((app) => app.id !== appointmentId));
    }

    useEffect(() => {
        async function fetchUpcommingAppointments() {
            try {
                const data = await getUpcommingAppointments(authUserData.accessToken, authUserData.id, query, path);
                setAppointments(data);
            } catch (error) {
                console.error(error);
                setAppointments([]);
                alert(`Fetching appointments failed! ${error.message}`);
            }
        }

        fetchUpcommingAppointments();
    }, [query]);

    return (
        path === 'doctor' ? <DoctorUpcomming accessToken={authUserData.accessToken} filter={query} handleOnchange={handleOnchange} appointments={appointments} onCancelled={handleOnCancelled} />
            : < UserUpcomming accessToken={authUserData.accessToken} handleOnchange={handleOnchange} status={query} appointments={appointments} onCancelled={handleOnCancelled} />
    );
}

export default UpcommingAppointments;