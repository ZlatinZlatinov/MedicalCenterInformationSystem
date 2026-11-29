import { Link } from 'react-router';
import { TriangleAlert, Info } from 'lucide-react';

function TriageResult({ result }) {
    const { emergency, specialty, explanation, source, fallbackReason } = result;

    if (emergency) {
        return (
            <div className="triage-emergency">
                <h3><TriangleAlert size={24} aria-hidden="true" /> This may be an emergency</h3>
                <p>{explanation}</p>
                <a href="tel:112" className="triage-btn triage-btn-danger">Call 112</a>
            </div>
        );
    }

    return (
        <div className="triage-result">
            {source === 'fallback' && (
                <p className="triage-fallback">
                    <Info size={20} aria-hidden="true" />
                    <span>
                        {fallbackReason === 'rate_limited'
                            ? 'The AI assistant has reached its limit for now.'
                            : 'The AI assistant is not available right now.'}
                        {' '}This suggestion comes from simple keyword matching.
                    </span>
                </p>
            )}

            <p className="triage-label">{source === 'model' ? 'AI suggestion' : 'Automatic suggestion'}</p>
            <h3>{specialty ? specialty.name : 'No specific specialist'}</h3>
            <p>{explanation}</p>

            <Link
                className="triage-btn"
                to={specialty ? `/doctors?specialty=${encodeURIComponent(specialty.name)}` : '/doctors'}
            >
                {specialty ? `See doctors: ${specialty.name}` : 'Browse all doctors'}
            </Link>
        </div>
    );
}

export default TriageResult;
