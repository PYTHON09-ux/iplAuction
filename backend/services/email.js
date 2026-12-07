// Email sending for player registrations. Put this in server/services/email.js
//
// Pick ONE way to send, set it in the server environment:
//
//  A) Brevo (works over HTTPS, so it also works on hosts that block SMTP ports)
//       BREVO_API_KEY      API key from Brevo (SMTP & API > API Keys)
//       EMAIL_FROM         a sender address you verified in Brevo
//
//  B) SMTP, for example Gmail with an App Password (needs: npm install nodemailer)
//       SMTP_USER          e.g. yourname@gmail.com
//       SMTP_PASS          the 16 character App Password
//       SMTP_HOST          optional, default smtp.gmail.com
//       SMTP_PORT          optional, default 465
//       EMAIL_FROM         optional, defaults to SMTP_USER
//
//  Both:
//       EMAIL_FROM_NAME    optional, the sender name players see, default "Auction Team"
const BREVO_URL = 'https://api.brevo.com/v3/smtp/email';
const env = (k) => (process.env[k] || '').trim();

const useBrevo = () => !!env('BREVO_API_KEY');
const useSmtp = () => !!(env('SMTP_USER') && env('SMTP_PASS'));
const fromAddress = () => env('EMAIL_FROM') || (useBrevo() ? '' : env('SMTP_USER'));
const fromName = () => env('EMAIL_FROM_NAME') || 'Auction Team';

const status = () => ({
  configured: (useBrevo() || useSmtp()) && !!fromAddress(),
  provider: useBrevo() ? 'brevo' : useSmtp() ? 'smtp' : null,
});

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const toHtml = (text) => `<div style="font-family:Arial,sans-serif;font-size:15px;line-height:1.6;color:#111">${esc(text).replace(/\n/g, '<br>')}</div>`;

let transporter = null;
function smtp() {
  if (transporter) return transporter;
  const nodemailer = require('nodemailer');
  const port = Number(env('SMTP_PORT')) || 465;
  transporter = nodemailer.createTransport({
    host: env('SMTP_HOST') || 'smtp.gmail.com',
    port,
    secure: port === 465,
    auth: { user: env('SMTP_USER'), pass: env('SMTP_PASS').replace(/\s/g, '') },
  });
  return transporter;
}

async function sendEmail(to, subject, text) {
  if (!status().configured) throw new Error('Email is not configured on the server');
  if (!to) throw new Error('No email address');

  if (useBrevo()) {
    const r = await fetch(BREVO_URL, {
      method: 'POST',
      headers: { 'api-key': env('BREVO_API_KEY'), 'Content-Type': 'application/json', Accept: 'application/json' },
      body: JSON.stringify({
        sender: { name: fromName(), email: fromAddress() },
        to: [{ email: to }],
        subject,
        textContent: text,
        htmlContent: toHtml(text),
      }),
    });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) throw new Error(data.message || `Brevo answered with ${r.status}`);
    return { id: data.messageId || '' };
  }

  const info = await smtp().sendMail({
    from: `"${fromName().replace(/"/g, '')}" <${fromAddress()}>`,
    to,
    subject,
    text,
    html: toHtml(text),
  });
  return { id: info.messageId || '' };
}

// {name} and {event} in a message template
const render = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));

module.exports = { status, sendEmail, render };