import { useState } from 'react';
import { cancelAppointment } from '../../../services/appointmentsService';
import { useToast } from '../../../Hooks/useToast';
import { toLongDate } from '../../../utils/date';
import { closeAndFocusTitle } from '../../../utils/focus';
import ConfirmDialog from '../../Common/ConfirmDialog';
import { DataCell } from '../../Common/DataTable';

const CAN_BE_CANCELLED = ['pending', 'confirmed'];

function UpcommingCard({ appointment, personLabel, accessToken, onCancelled }) {
    const { showSuccess, showError } = useToast();
    const [isConfirming, setIsConfirming] = useState(false);
    const [isBusy, setIsBusy] = useState(false);

    const { id, username, email, appointmentDate, appointmentTime, status, isInitial } = appointment;
    const when = `${toLongDate(appointmentDate)} at ${appointmentTime.slice(0, 5)}`;

    async function handleCancel() {
        setIsBusy(true);

        try {
            await cancelAppointment(id, accessToken);
            closeAndFocusTitle(() => setIsConfirming(false));
            showSuccess('The appointment is cancelled.');
            onCancelled();
        } catch (error) {
            setIsConfirming(false);
            setIsBusy(false);
            showError(error.message);
        }
    }

    return (
        <tr role="row">
            <DataCell label={personLabel}>
                <p>{username}</p>
                <p className="field-help">{email}</p>
            </DataCell>
            <DataCell label="Date & Time">{when}</DataCell>
            <DataCell label="Status"><span className={`status status-${status}`}>{status}</span></DataCell>
            <DataCell label="Notes">{isInitial ? 'Initial consultation' : 'Regular consultation'}</DataCell>
            <DataCell label="Actions">
                {CAN_BE_CANCELLED.includes(status)
                    ? <button type="button" className="table-btn" onClick={() => setIsConfirming(true)}>
                        Cancel<span className="visually-hidden"> the appointment with {username} on {when}</span>
                    </button>
                    : 'None'}

                {isConfirming && (
                    <ConfirmDialog
                        title="Cancel this appointment?"
                        text={`${username}, ${when}. The time becomes free for other patients.`}
                        confirmLabel={isBusy ? 'Cancelling…' : 'Yes, cancel it'}
                        cancelLabel="No, keep it"
                        isBusy={isBusy}
                        onConfirm={handleCancel}
                        onCancel={() => setIsConfirming(false)}
                    />
                )}
            </DataCell>
        </tr>
    );
}

export default UpcommingCard;
