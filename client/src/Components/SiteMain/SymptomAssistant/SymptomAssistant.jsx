import { useState } from 'react';
import { Link } from 'react-router';
import { Stethoscope, LoaderCircle, TriangleAlert, Info } from 'lucide-react';
import { useAuth } from '../../../Hooks/useAuth';
import { getTriageSuggestion } from '../../../services/triageService';
import TriageResult from './TriageResult';
import PageTitle from '../../Common/PageTitle';

// Same limits as the server
const MIN_LENGTH = 10;
const MAX_LENGTH = 500;

function SymptomAssistant() {
    const { authUserData } = useAuth();
    const [symptoms, setSymptoms] = useState('');
    const [isThinking, setIsThinking] = useState(false);
    const [result, setResult] = useState(null);
    const [errorMessage, setErrorMessage] = useState('');

    async function handleOnSubmit(e) {
        e.preventDefault();

        if (isThinking) {
            return;
        }

        setResult(null);

        const text = symptoms.trim();

        if (text.length < MIN_LENGTH) {
            setErrorMessage(`Please describe your symptoms in at least ${MIN_LENGTH} characters.`);
            return;
        }

        setErrorMessage('');
        setIsThinking(true);

        try {
            setResult(await getTriageSuggestion(text, authUserData.accessToken));
        } catch (error) {
            setErrorMessage(error.message);
        } finally {
            setIsThinking(false);
        }
    }

    return (
        <section id="symptom-assistant">
            <header className="triage-header">
                <Stethoscope size={40} color='var(--primary-blue)' aria-hidden="true" />
                <PageTitle title="Symptom Assistant" />
                <p>Describe how you feel and get a suggestion for the right specialist.</p>
            </header>

            <p className="triage-note">
                <Info size={20} aria-hidden="true" />
                <span>This is an automatic suggestion, not a medical diagnosis. In an emergency call 112.</span>
            </p>

            <form className="triage-form" onSubmit={handleOnSubmit} noValidate>
                <label htmlFor="symptoms">Your symptoms</label>
                <textarea
                    id="symptoms"
                    name="symptoms"
                    rows={6}
                    maxLength={MAX_LENGTH}
                    value={symptoms}
                    onChange={(e) => setSymptoms(e.target.value)}
                    readOnly={isThinking}
                    aria-invalid={Boolean(errorMessage)}
                    aria-describedby="symptoms-help"
                />
                <p id="symptoms-help" className="triage-help">
                    Do not enter names, ID numbers or contact details. The text may be sent to an external AI service.
                    It is not saved by MediCare. {symptoms.length}/{MAX_LENGTH}
                </p>

                {/* aria-disabled keeps the keyboard focus on the button while the assistant is thinking */}
                <button type="submit" className="triage-btn" aria-disabled={isThinking}>
                    {isThinking ? 'Thinking…' : 'Get a suggestion'}
                </button>
            </form>

            <div className="triage-output" aria-live="polite" aria-busy={isThinking}>
                {isThinking && (
                    <p className="triage-thinking">
                        <LoaderCircle className="triage-spinner" size={24} aria-hidden="true" />
                        <span>The assistant is thinking. This may take a few seconds.</span>
                    </p>
                )}

                {errorMessage && (
                    <p className="triage-error">
                        <TriangleAlert size={20} aria-hidden="true" />
                        <span>{errorMessage}</span>
                    </p>
                )}

                {result && <TriageResult result={result} />}

                {!isThinking && !errorMessage && !result && (
                    <p className="triage-empty">
                        Your suggestion will appear here. You can also <Link to="/doctors">browse all doctors</Link>.
                    </p>
                )}
            </div>
        </section>
    );
}

export default SymptomAssistant;
