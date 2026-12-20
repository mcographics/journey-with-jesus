"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";

export function ContactForm() {
  const [consent, setConsent] = useState(false);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    if (!consent) {
      event.preventDefault();
    }
  }

  return (
    <form
      className="contact-form"
      action="https://formsubmit.co/journeywithjesuskerygma@gmail.com"
      method="POST"
      onSubmit={handleSubmit}
    >
      <input type="hidden" name="_subject" value="Kerygma Path contact form submission" />
      <input type="hidden" name="_captcha" value="false" />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="_next" value="https://kerygmapath.com/contact/?sent=1" />
      <input type="text" name="_honey" className="contact-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <div className="contact-row">
        <label htmlFor="contact-name">Name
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
      <label className="contact-consent">
        <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)} />
        <span>I agree to have my information used to respond to this inquiry, as described in the <Link href="/policies/privacy/">Privacy Policy</Link>.</span>
      </label>
      <button className="contact-submit" type="submit" disabled={!consent}>
        Send message
      </button>
    </form>
  );
}
