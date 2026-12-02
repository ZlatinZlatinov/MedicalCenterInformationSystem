import { useCallback } from 'react';
import { Link, useSearchParams } from 'react-router';
import { getUpcommingAppointments } from '../../../services/appointmentsService';
import { useAsync } from '../../../Hooks/useAsync';
import { useAuth } from '../../../Hooks/useAuth';
import AsyncState from '../../Common/AsyncState';
import DataTable from '../../Common/DataTable';
import DoctorUpcomming from './DoctorUpcomming';
import UserUpcomming from './UserUpcomming';
import UpcommingCard from './UpcommingCard';

function UpcommingAppointments() {
    const [searchParams, setSearchParams] = useSearchParams();
    const { authUserData: { accessToken, id, role } } = useAuth();

    const isDoctor = role === 'doctor';
    const path = isDoctor ? 'doctor' : 'patient';
    const queryName = isDoctor ? 'filter' : 'status';
    const query = searchParams.get(queryName) || (isDoctor ? 'today' : 'confirmed');
    const personLabel = isDoctor ? 'Patient' : 'Doctor';

    const load = useCallback(() => getUpcommingAppointments(accessToken, id, query, path), [accessToken, id, query, path]);
    const state = useAsync(load);

    const Page = isDoctor ? DoctorUpcomming : UserUpcomming;

    const empty = isDoctor
        ? <p>You have no appointments in this period. Choose another period to see more.</p>
        : <>
            <p>You have no {query} upcoming appointments.</p>
            <Link to="/doctors" className="btn blue-btn">Find a doctor</Link>
        </>;

    return (
        <Page filter={query} onFilter={(value) => setSearchParams({ [queryName]: value })}>
            <AsyncState state={state} loadingText="Loading appointments…" empty={empty}>
                {(appointments) => (
                    <DataTable caption="Upcoming appointments" headings={[personLabel, 'Date & Time', 'Status', 'Notes', 'Actions']}>
                        {appointments.map((app) => (
                            <UpcommingCard
                                key={app.id}
                                appointment={app}
                                personLabel={personLabel}
                                accessToken={accessToken}
                                onCancelled={state.reload}
                            />
                        ))}
                    </DataTable>
                )}
            </AsyncState>
        </Page>
    );
}

export default UpcommingAppointments;
