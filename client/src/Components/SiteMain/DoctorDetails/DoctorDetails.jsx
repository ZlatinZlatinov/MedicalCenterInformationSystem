import { useCallback, useState } from 'react';
import { Link, useParams } from 'react-router';
import { GraduationCap, CircleCheck, Calendar, Phone, UserRound } from 'lucide-react';
import { getDoctorById } from '../../../services/doctorService';
import { useAsync } from '../../../Hooks/useAsync';
import { useToast } from '../../../Hooks/useToast';
import AsyncState from '../../Common/AsyncState';
import Dialog from '../../Common/Dialog';
import PageTitle from '../../Common/PageTitle';
import CalendarApp from './Calendar';

const isNotFound = ({ error }) => error?.status === 404 || error?.status === 400;

function DoctorDetails() {
    const { doctorId } = useParams();
    const { showSuccess } = useToast();
    const [isBooking, setIsBooking] = useState(false);

    const load = useCallback(() => getDoctorById(doctorId), [doctorId]);
    const state = useAsync(load);

    const doctor = state.data;
    const title = doctor ? `Dr. ${doctor.doctorName}` : isNotFound(state) ? 'Doctor not found' : 'Doctor';

    function handleBooked(message) {
        setIsBooking(false);
        showSuccess(message);
    }

    return (
        <section id="doctor-details">
            <PageTitle title={title} className="page-title main-info-title" />

            {isNotFound(state) ? (
                <div className="state-message">
                    <p>This doctor does not exist or no longer works at MediCare.</p>
                    <Link to="/doctors" className="btn blue-btn">Browse all doctors</Link>
                </div>
            ) : (
                <AsyncState state={state} loadingText="Loading doctor…">
                    {() => <div className="doctor-details-grid">
                        <div className="doctor-details-content">
                            <div className="details-main-info">
                                <div className="main-info-header">
                                    <div className="main-info-img">
                                        {doctor.imgSrc
                                            ? <img src={doctor.imgSrc} alt="" width="220" height="220" />
                                            : <UserRound size={96} />}
                                    </div>

                                    <div className="main-info-heading">
                                        <p className="main-info-department">{doctor.department}</p>
                                        <p className="main-info-specialty">{doctor.specialty}</p>
                                        <p className="doctor-card-experience">{doctor.experience} years experience</p>
                                    </div>

                                    {doctor.isNzok && <div className="nhif-logo">
                                        <div>
                                            <img src="/images/nhifLogo.svg" alt="" width="48" height="48" />
                                            <p><CircleCheck size={16} color='var(--primary-green)' /> Works with NHIF</p>
                                        </div>
                                    </div>}
                                </div>

                                <div className="main-info-details">
                                    <h2>About</h2>
                                    <p>{doctor.description}</p>
                                </div>
                            </div>

                            <div className="details-education">
                                <h2>Education</h2>
                                <p className="icon-line"><GraduationCap size={22} color='var(--primary-green)' /> {doctor.education || 'Not provided'}</p>
                            </div>

                            <div className="details-phone">
                                <h2>Phone Number</h2>
                                <p className="icon-line">
                                    <Phone size={20} color='var(--primary-green)' />
                                    {doctor.phoneNumber ? <a href={`tel:${doctor.phoneNumber}`}>{doctor.phoneNumber}</a> : 'Not provided'}
                                </p>
                            </div>
                        </div>

                        <div className="doctor-details-book">
                            <div className="book-doctor">
                                <div className="book-doctor-heading">
                                    <h2 className="icon-line"><Calendar color='var(--primary-blue)' size={24} /> Book Appointment</h2>
                                    <p>Schedule with Dr. {doctor.doctorName}</p>
                                </div>
                                <button type="button" className="book-doctor-btn" onClick={() => setIsBooking(true)}>Book</button>
                            </div>
                        </div>
                    </div>}
                </AsyncState>
            )}

            {isBooking && (
                <Dialog title={`Book with Dr. ${doctor.doctorName}`} onClose={() => setIsBooking(false)}>
                    <CalendarApp doctorId={doctorId} onBooked={handleBooked} />
                </Dialog>
            )}
        </section>
    );
}

export default DoctorDetails;
