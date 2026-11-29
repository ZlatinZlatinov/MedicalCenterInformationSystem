
//On cancel appointment, open modal, so that the user can writa a reason 

import { cancelAppointment } from "../../../services/appointmentsService";

// for cancelation and confirm... 
function UpcommingCard({
    username, email, appointmentDate,
    appointmentTime, status, isInitial,
    appointmentId, accessToken, onCancelled }) {

    async function handleCancelAppointment(id, token) {
        try {
            await cancelAppointment(id, token);
            onCancelled(id);
            alert("Cancellation confirmed!");
        } catch (error) {
            console.error(error);
            alert(`Cancellation failed! ${error.message}`);
        }
    }

    return (
        <div className="management-card">
            <div className="management-card-column-one">
                <p>{username}</p>
                <span>{email}</span>
            </div>
            <div className="management-card-column-two">
                <p>{appointmentDate}</p>
                <span>{appointmentTime}</span>
            </div>
            <div className="management-card-colum-three">
                <p>{status}</p>
            </div>
            <div className="management-card-column-four">
                <p>{isInitial ? 'Initial consultation' : 'Regular consultation'}</p>
            </div>
            <div className="management-card-actions">
                <button>Complete</button>
                <button onClick={() => handleCancelAppointment(appointmentId, accessToken)}>Cancel</button>
            </div>
        </div>
    );
}

export default UpcommingCard;