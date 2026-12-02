import { useCallback } from 'react';
import { useSearchParams } from 'react-router';
import { Settings } from 'lucide-react';
import { getStaffByFilters } from '../../../services/staffService';
import { useAsync } from '../../../Hooks/useAsync';
import { useAuth } from '../../../Hooks/useAuth';
import AsyncState from '../../Common/AsyncState';
import DataTable from '../../Common/DataTable';
import PageTitle from '../../Common/PageTitle';
import StaffCard from './StaffCard';

function ManageStaff() {
    const [searchParams, setSearchParams] = useSearchParams();
    const { authUserData: { accessToken } } = useAuth();

    const filter = searchParams.get('filter') || 'pending';

    const load = useCallback(() => getStaffByFilters(accessToken, filter), [accessToken, filter]);
    const state = useAsync(load);

    return (
        <section id="manage-staff" className="management-section">
            <div className="management-options">
                <PageTitle title="Doctors & Staff"><Settings size={24} color='var(--primary-blue)' /> Doctors & Staff</PageTitle>

                <div>
                    <label htmlFor="management-staff-filter">Show</label>
                    <select
                        id="management-staff-filter"
                        value={filter}
                        onChange={(e) => setSearchParams({ filter: e.target.value })}
                    >
                        <option value="pending">Pending</option>
                        <option value="doctors">All Doctors</option>
                        <option value="approved">Approved</option>
                        <option value="declined">Declined</option>
                    </select>
                </div>
            </div>

            <AsyncState
                state={state}
                loadingText="Loading staff…"
                empty={<p>There are no doctors in this list. Choose another one to see more.</p>}
            >
                {(staff) => (
                    <DataTable caption="Doctors and staff" headings={['Name', 'Type', 'Specialization', 'Email', 'Actions']}>
                        {staff.map((person) => (
                            <StaffCard
                                key={person.doctorId}
                                person={person}
                                filter={filter}
                                accessToken={accessToken}
                                onChanged={state.reload}
                            />
                        ))}
                    </DataTable>
                )}
            </AsyncState>
        </section>
    );
}

export default ManageStaff;
