import { Link } from 'react-router';
import { Calendar, Clock } from 'lucide-react';

function DoctorDashboard() {
    return (
        <>
            <div className="dash-card">
                <div className="card-header">
                    <Calendar color='var(--primary-green)' size={32} />
                    <h2 className="dash-card-title">Upcoming Appointments</h2>
                    <p className="dash-card-text">See your appointments and cancel one if you need to</p>
                </div>
                <div className="card-content">
                    <Link to={'/upcomming-appointments'} className='dash-card-btn'>Appointments</Link>
                </div>
            </div>

            <div className="dash-card">
                <div className="card-header">
                    <Clock size={32} color='var(--primary-blue)' />
                    <h2 className="dash-card-title">Manage Schedule</h2>
                    <p className="dash-card-text">Set your availability</p>
                </div>
                <div className="card-content">
                    <Link to={'/schedule'} className='dash-card-btn'>Schedule</Link>
                </div>
            </div>
        </>
    );
} 

export default DoctorDashboard;