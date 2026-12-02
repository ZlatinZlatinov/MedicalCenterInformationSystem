import { Calendar } from 'lucide-react';
import PageTitle from '../../Common/PageTitle';

function UserUpcomming({ filter, onFilter, children }) {
    return (
        <section id="upcomming-appointments" className="management-section">
            <div className="management-options">
                <PageTitle title="Upcoming appointments"><Calendar size={24} color='var(--primary-blue)' /> Upcoming appointments</PageTitle>

                <div>
                    <label htmlFor="upcomming-filter">Status</label>
                    <select id="upcomming-filter" value={filter} onChange={(e) => onFilter(e.target.value)}>
                        <option value="confirmed">Confirmed</option>
                        <option value="pending">Pending</option>
                        <option value="completed">Completed</option>
                        <option value="cancelled">Cancelled</option>
                    </select>
                </div>
            </div>

            {children}
        </section>
    );
}

export default UserUpcomming;
