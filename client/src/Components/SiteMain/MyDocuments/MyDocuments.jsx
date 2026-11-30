import { useCallback } from 'react';
import { Activity, Download } from 'lucide-react';
import { downloadDocument, getDocuments, uploadDocument } from '../../../services/documentService';
import { useAsync } from '../../../Hooks/useAsync';
import { useAuth } from '../../../Hooks/useAuth';
import { useForm } from '../../../Hooks/useForm';
import { useToast } from '../../../Hooks/useToast';
import { required } from '../../../utils/validate';
import AsyncState from '../../Common/AsyncState';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import PageTitle from '../../Common/PageTitle';
import SubmitButton from '../../Common/SubmitButton';

const MAX_DOCUMENT_SIZE = 10 * 1024 * 1024;

const TYPES = {
    discharge_summary: 'Discharge Summary',
    lab_result: 'Lab Result',
    imaging_result: 'Imaging Result',
    prescription: 'Prescription',
    referral: 'Referral',
    other: 'Other'
};

// The same list as the server
const MIME_TYPES = [
    'application/pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'image/png',
    'image/jpeg'
];

function validate(values) {
    const errors = required(values, { documentType: 'Document type' });

    if (!values.file) {
        errors.file = 'Choose a file.';
    } else if (!MIME_TYPES.includes(values.file.type)) {
        errors.file = 'Only PDF, DOCX, PNG and JPEG files are allowed.';
    } else if (values.file.size > MAX_DOCUMENT_SIZE) {
        errors.file = 'The document must be 10MB or smaller.';
    }

    return errors;
}

function MyDocuments() {
    const { authUserData: { accessToken } } = useAuth();
    const { showError } = useToast();

    const load = useCallback(() => getDocuments(accessToken), [accessToken]);
    const state = useAsync(load);

    const form = useForm({ documentName: '', documentType: '', file: null }, validate, async (values, element) => {
        const payload = new FormData();
        Object.entries(values).forEach(([key, value]) => payload.append(key, value));

        await uploadDocument(payload, accessToken);
        form.reset();
        element.reset();
        state.reload();
        return 'Document uploaded successfully.';
    });

    async function handleDownload({ documentId, documentName }) {
        try {
            const url = URL.createObjectURL(await downloadDocument(documentId, accessToken));
            const link = document.createElement('a');
            link.href = url;
            link.download = documentName;
            link.click();
            URL.revokeObjectURL(url);
        } catch (error) {
            showError(error.message);
        }
    }

    return (
        <section id="my-documents">
            <PageTitle title="My Documents" />

            <div className="documents-list">
                <h2>Uploaded documents</h2>
                <AsyncState
                    state={state}
                    loadingText="Loading documents…"
                    empty={<p>You have no documents yet. Use the form below to upload a lab result, a referral or another document.</p>}
                >
                    {(documents) => <ul>
                        {documents.map((doc) => (
                            <li key={doc.documentId} className="document-row">
                                <div>
                                    <p className="document-name">{doc.documentName}</p>
                                    <p className="field-help">
                                        {TYPES[doc.documentType] ?? 'Document'}
                                        {doc.createdAt && `, ${new Date(doc.createdAt).toLocaleDateString('en-GB', { dateStyle: 'long' })}`}
                                    </p>
                                </div>
                                <button type="button" className="icon-btn" aria-label={`Download ${doc.documentName}`} onClick={() => handleDownload(doc)}>
                                    <Download size={24} />
                                </button>
                            </li>
                        ))}
                    </ul>}
                </AsyncState>
            </div>

            <form id="upload-documents-from" className="auth-form" onSubmit={form.handleSubmit} noValidate>
                <div className="form-header">
                    <p className="form-logo"><Activity className="activity" /></p>
                    <h2 className="form-heading">Upload Documents</h2>
                </div>

                <div className="form-fields">
                    <FormField label="Document Name (optional)" maxLength={255} {...form.field('documentName')} />

                    <FormField as="select" label="Document Type" required {...form.field('documentType')}>
                        <option value="">--Choose One--</option>
                        {Object.entries(TYPES).map(([value, label]) => <option value={value} key={value}>{label}</option>)}
                    </FormField>

                    <FormField
                        {...form.field('file')}
                        value={undefined}
                        label="Document"
                        type="file"
                        accept={MIME_TYPES.join(',')}
                        help="PDF, DOCX, PNG or JPEG, up to 10MB"
                        required
                    />

                    <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

                    <div className="form-btn">
                        <SubmitButton isBusy={form.isBusy} busyLabel="Uploading…">Upload</SubmitButton>
                    </div>
                </div>
            </form>
        </section>
    );
}

export default MyDocuments;
