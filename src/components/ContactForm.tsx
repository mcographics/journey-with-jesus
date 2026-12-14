import Link from "next/link";

export function ContactForm({
  formId = process.env.NEXT_PUBLIC_CONTACT_FORMSUBMIT_ID,
}: {
  formId?: string;
} = {}) {
  const id = formId?.trim() ?? "";
  // Only use the opaque routing ID, never an email address or provider URL.
  const action = /^[A-Za-z0-9_-]{12,128}$/.test(id) ? `https://formsubmit.co/${id}` : undefined;

  return (
    <form className="contact-form" action={action} method="post"
      aria-describedby={!action ? "contact-service-note" : undefined}>
      <input type="hidden" name="_subject" value="Kerygma Path website inquiry" />
      <div className="contact-form-row">
        <label htmlFor="contact-name">Your name
          <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={100}
            required placeholder="Your name" />
        </label>
        <label htmlFor="contact-email">Email address
          <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254}
            required placeholder="you@example.com" />
        </label>
      </div>
      <label htmlFor="contact-subject">Subject
        <input id="contact-subject" name="subject" type="text" maxLength={150}
          required placeholder="How can we help?" />
      </label>
      <label htmlFor="contact-message">Your message
        <textarea id="contact-message" name="message" rows={7} minLength={10} maxLength={4000}
          required placeholder="Write your message here…" />
      </label>
      <div className="contact-honeypot" aria-hidden="true">
        <label htmlFor="contact-website">Website</label>
        <input id="contact-website" name="_honey" type="text" tabIndex={-1} autoComplete="off" />
      </div>
      <label className="contact-consent">
        <input type="checkbox" name="consent" value="yes" required />
        <span>I agree to have my information used to respond to this inquiry, as described in the <Link href="/policies/privacy/">Privacy Policy</Link>.</span>
      </label>
      {!action && <p id="contact-service-note" className="contact-service-note" role="status">The message service is not ready. Please try again later.</p>}
      <button className="contact-submit" type="submit" disabled={!action}>Send message</button>
    </form>
  );
}
