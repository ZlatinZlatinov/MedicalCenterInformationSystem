import { Link } from 'react-router';
import { Stethoscope } from 'lucide-react';

function AdminDashboard() {
    return (
        <div className="dash-card">
            <div className="card-header">
                <Stethoscope color='var(--primary-blue)' size={32} />
                <h2 className="dash-card-title">Doctors & Staff</h2>
                <p className="dash-card-text">Approve or decline doctors</p>
            </div>
            <div className="card-content">
                <Link to="/manage-staff" className="dash-card-btn">Manage Staff</Link>
            </div>
        </div>
    );
}

export default AdminDashboard;
