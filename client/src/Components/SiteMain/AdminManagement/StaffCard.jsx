import { useState } from 'react';
import { approveDoctor, declineDoctor } from '../../../services/doctorService';
import { useToast } from '../../../Hooks/useToast';
import { closeAndFocusTitle } from '../../../utils/focus';
import ConfirmDialog from '../../Common/ConfirmDialog';
import { DataCell } from '../../Common/DataTable';

function StaffCard({ person, filter, accessToken, onChanged }) {
    const { showSuccess, showError } = useToast();
    const [isConfirming, setIsConfirming] = useState(false);
    const [isBusy, setIsBusy] = useState(false);

    const { username, type, email, specialization, doctorId } = person;
    const isActive = filter === 'approved' || filter === 'doctors';

    async function change(action, message) {
        if (isBusy) {
            return;
        }

        setIsBusy(true);

        try {
            await action(accessToken, doctorId);
            closeAndFocusTitle(() => setIsConfirming(false));
            showSuccess(message);
            onChanged();
        } catch (error) {
            setIsConfirming(false);
            showError(error.message);
        } finally {
            setIsBusy(false);
        }
    }

    return (
        <tr role="row">
            <DataCell label="Name">{username}</DataCell>
            <DataCell label="Type">{type}</DataCell>
            <DataCell label="Specialization">{specialization}</DataCell>
            <DataCell label="Email">{email}</DataCell>
            <DataCell label="Actions">
                <div className="table-actions">
                    {!isActive && (
                        <button
                            type="button"
                            className="table-btn"
                            aria-disabled={isBusy}
                            onClick={() => change(approveDoctor, `${username} is approved.`)}
                        >Approve<span className="visually-hidden"> {username}</span></button>
                    )}
                    {filter !== 'declined' && (
                        <button type="button" className="table-btn" onClick={() => setIsConfirming(true)}>
                            Decline<span className="visually-hidden"> {username}</span>
                        </button>
                    )}
                </div>

                {isConfirming && (
                    <ConfirmDialog
                        title={`Decline ${username}?`}
                        text="The doctor will not be listed and patients will not be able to book."
                        confirmLabel={isBusy ? 'Declining…' : 'Yes, decline'}
                        isBusy={isBusy}
                        onConfirm={() => change(declineDoctor, `${username} is declined.`)}
                        onCancel={() => setIsConfirming(false)}
                    />
                )}
            </DataCell>
        </tr>
    );
}

export default StaffCard;
