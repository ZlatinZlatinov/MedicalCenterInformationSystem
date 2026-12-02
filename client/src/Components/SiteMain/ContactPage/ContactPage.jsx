import { Activity, Clock, Mail, MapPin, Phone } from 'lucide-react';
import { useForm } from '../../../Hooks/useForm';
import { email, required } from '../../../utils/validate';
import FormField from '../../Common/FormField';
import FormMessage from '../../Common/FormMessage';
import SubmitButton from '../../Common/SubmitButton';
import PageTitle from '../../Common/PageTitle';

const EMPTY = { firstName: '', lastName: '', email: '', subject: '', message: '' };

const clinic = {
    address: '24 Vitosha Boulevard, Sofia 1000, Bulgaria',
    phone: '02 401 2200',
    email: 'contact@medicare.bg',
    lat: 42.695,
    lng: 23.321,
};

const osmEmbedSrc = `https://www.openstreetmap.org/export/embed.html?bbox=${clinic.lng - 0.012}%2C${clinic.lat - 0.008}%2C${clinic.lng + 0.012}%2C${clinic.lat + 0.008}&layer=mapnik&marker=${clinic.lat}%2C${clinic.lng}`;
const osmLink = `https://www.openstreetmap.org/?mlat=${clinic.lat}&mlon=${clinic.lng}#map=16/${clinic.lat}/${clinic.lng}`;

function validate(values) {
    return {
        ...email(values),
        ...required(values, {
            firstName: 'First name', lastName: 'Last name', email: 'Email', subject: 'Subject', message: 'Message'
        })
    };
}

// MediCare has no mailbox of its own yet, so the message leaves from the visitor's own email program
function openEmail({ firstName, lastName, email: from, subject, message }) {
    const body = `${message}\n\n${firstName} ${lastName}\n${from}`;
    window.location.href = `mailto:${clinic.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

    return `Your email program should open with the message ready. Press Send there. If it does not open, write to ${clinic.email}.`;
}

function ContactPage() {
    const form = useForm(EMPTY, validate, async (values) => openEmail(values));

    return (
        <section id="contact-page">
            <div className="contact-hero">
                <div className="contact-hero-content">
                    <PageTitle title="Contact" className="contact-hero-title">Contact MediCare</PageTitle>
                    <p className="contact-hero-subtitle">
                        Visit our clinic, call our team, or send a message. We are here to help you
                        with appointments, records, and any questions about your care.
                    </p>
                </div>
            </div>

            <div className="contact-layout">
                <div className="contact-info">
                    <div className="contact-info-image">
                        <img src="/images/medical-facility2.jpg" width="740" height="493" alt="MediCare clinic entrance" />
                    </div>

                    <article className="contact-info-card">
                        <div className="contact-info-icon">
                            <MapPin size={32} color="var(--primary-blue)" />
                        </div>
                        <div>
                            <h2>Address</h2>
                            <p>{clinic.address}</p>
                        </div>
                    </article>

                    <article className="contact-info-card">
                        <div className="contact-info-icon">
                            <Phone size={32} color="var(--primary-blue)" />
                        </div>
                        <div>
                            <h2>Phone</h2>
                            <p>
                                <a href="tel:+35924012200">{clinic.phone}</a>
                            </p>
                        </div>
                    </article>

                    <article className="contact-info-card">
                        <div className="contact-info-icon">
                            <Mail size={32} color="var(--primary-orange)" />
                        </div>
                        <div>
                            <h2>Email</h2>
                            <p>
                                <a href={`mailto:${clinic.email}`}>{clinic.email}</a>
                            </p>
                        </div>
                    </article>

                    <article className="contact-info-card">
                        <div className="contact-info-icon">
                            <Clock size={32} color="var(--primary-green)" />
                        </div>
                        <div>
                            <h2>Working hours</h2>
                            <p>Monday to Friday: 07:00 – 19:00</p>
                            <p>Saturday and Sunday: 09:00 – 17:00</p>
                        </div>
                    </article>
                </div>

                <form id="contact-form" className="auth-form" onSubmit={form.handleSubmit} noValidate>
                    <div className="form-header">
                        <p className="form-logo"><Activity className="activity" /></p>
                        <h2 className="form-heading">Send us a message</h2>
                        <p>The message opens in your email program. We usually reply within one business day.</p>
                    </div>

                    <div className="form-fields">
                        <div className="contact-name-row">
                            <FormField label="First name" autoComplete="given-name" required {...form.field('firstName')} />
                            <FormField label="Last name" autoComplete="family-name" required {...form.field('lastName')} />
                        </div>

                        <FormField label="Email" type="email" autoComplete="email" required {...form.field('email')} />
                        <FormField label="Subject" required {...form.field('subject')} />
                        <FormField as="textarea" label="Message" required {...form.field('message')} />

                        <FormMessage type={form.message?.type}>{form.message?.text}</FormMessage>

                        <div className="form-btn">
                            <SubmitButton isBusy={form.isBusy}>Open in email program</SubmitButton>
                        </div>
                    </div>
                </form>
            </div>

            <div className="contact-map-section">
                <h2 className="section-title">Find us on the map</h2>
                <div className="contact-map-frame">
                    <iframe
                        title="MediCare clinic location"
                        src={osmEmbedSrc}
                        loading="lazy"
                        referrerPolicy="no-referrer-when-downgrade"
                    />
                </div>
                <p className="contact-map-link">
                    <a href={osmLink} target="_blank" rel="noreferrer">
                        Open in OpenStreetMap
                    </a>
                </p>
            </div>
        </section>
    );
}

export default ContactPage;
