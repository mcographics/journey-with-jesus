"use client";

import { useId, useState, type FormEvent } from "react";
import Link from "next/link";

const FORMSUBMIT_ENDPOINT = "https://formsubmit.co/journeywithjesuskerygma@gmail.com";

export function ContactForm() {
  const statusId = useId();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [consent, setConsent] = useState(false);
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState("");
  const [failed, setFailed] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (sending || !consent) return;

    setSending(true);
    setFeedback("");
    setFailed(false);

    const form = event.currentTarget;
    const formData = new FormData(form);

    try {
      const response = await fetch(FORMSUBMIT_ENDPOINT, {
        method: "POST",
        body: formData,
        headers: {
          Accept: "application/json",
        },
      });

      if (response.ok) {
        setFeedback("Your message has been sent. Thank you for getting in touch.");
        setName("");
        setEmail("");
        setSubject("");
        setMessage("");
        setConsent(false);
      } else {
        setFailed(true);
        setFeedback("Something went wrong sending your message. Please try again later.");
      }
    } catch {
      setFailed(true);
      setFeedback("Something went wrong sending your message. Please try again later.");
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="contact-form" onSubmit={submit} noValidate>
      <input type="hidden" name="_subject" value="Kerygma Path contact form submission" />
      <input type="hidden" name="_captcha" value="false" />
      <input type="hidden" name="_template" value="table" />
      <input type="hidden" name="_next" value="https://kerygmapath.com/contact/?sent=1" />
      <input type="text" name="_honey" className="contact-honeypot" tabIndex={-1} autoComplete="off" aria-hidden="true" />

      <div className="contact-row">
        <label htmlFor="contact-name">Name
          <input id="contact-name" name="name" type="text" autoComplete="name" maxLength={100}
            required value={name} onChange={(event) => setName(event.target.value)} placeholder="Your name"
            disabled={sending} />
        </label>
        <label htmlFor="contact-email">Email address
          <input id="contact-email" name="email" type="email" autoComplete="email" maxLength={254}
            required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com"
            disabled={sending} />
        </label>
      </div>
      <label htmlFor="contact-subject">Subject
        <input id="contact-subject" name="subject" type="text" maxLength={150}
          required value={subject} onChange={(event) => setSubject(event.target.value)}
          placeholder="How can we help?" disabled={sending} />
      </label>
      <label htmlFor="contact-message">Your message
        <textarea id="contact-message" name="message" rows={7} minLength={10} maxLength={4000}
          required value={message} onChange={(event) => setMessage(event.target.value)}
          placeholder="Write your message here…" disabled={sending} />
      </label>
      <label className="contact-consent">
        <input type="checkbox" required checked={consent} onChange={(event) => setConsent(event.target.checked)}
          disabled={sending} />
        <span>I agree to have my information used to respond to this inquiry, as described in the <Link href="/policies/privacy/">Privacy Policy</Link>.</span>
      </label>
      {feedback && <p id={statusId} className={failed ? "contact-feedback is-error" : "contact-feedback"}
        role={failed ? "alert" : "status"}>{feedback}</p>}
      <button className="contact-submit" type="submit" disabled={sending || !consent}>
        {sending ? "Sending message…" : "Send message"}
      </button>
    </form>
  );
}
