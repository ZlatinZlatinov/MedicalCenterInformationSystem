import { Link } from 'react-router';
import { UserRound } from 'lucide-react';

function DoctorCard({ doctorId, imgSrc, doctorName, department, specialty, experience }) {
    return (
        <li className="doctor-card">
            <div className="doctor-card-header">
                {/* The name is next to the photo, so the alt text would only repeat it */}
                <div className="doctor-card-img">
                    {imgSrc ? <img src={imgSrc} alt="" width="120" height="120" loading="lazy" /> : <UserRound size={64} />}
                </div>
                <div className="doctor-card-heading">
                    <h2 className="doctor-card-title">Dr. {doctorName}</h2>
                    <p className="doctor-card-department">{department}</p>
                    <p className="doctor-card-specialty">{specialty}</p>
                </div>
            </div>

            <div className="doctor-card-content">
                <p className="doctor-card-experience">{experience} years experience</p>
                <Link to={`/doctors/${doctorId}`} className="doctor-card-details">
                    View Details and Book<span className="visually-hidden">: Dr. {doctorName}</span>
                </Link>
            </div>
        </li>
    );
}

export default DoctorCard;
