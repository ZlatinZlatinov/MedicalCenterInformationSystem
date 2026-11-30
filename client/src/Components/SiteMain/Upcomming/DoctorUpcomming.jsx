import { Calendar } from 'lucide-react';
import PageTitle from '../../Common/PageTitle';

function DoctorUpcomming({ filter, onFilter, children }) {
    return (
        <section id="upcomming-appointments" className="management-section">
            <div className="management-options">
                <PageTitle title="Upcoming appointments"><Calendar size={24} color='var(--primary-blue)' /> Upcoming appointments</PageTitle>

                <div>
                    <label htmlFor="upcomming-filter">Period</label>
                    <select id="upcomming-filter" value={filter} onChange={(e) => onFilter(e.target.value)}>
                        <option value="today">Today</option>
                        <option value="week">Next Week</option>
                        <option value="month">Next Month</option>
                        <option value="all">All</option>
                    </select>
                </div>
            </div>

            {children}
        </section>
    );
}

export default DoctorUpcomming;
