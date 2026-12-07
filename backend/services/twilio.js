// Twilio SMS and voice calls, through Twilio's REST API (no extra npm package needed, Node 18+).
//
// Server environment:
//   TWILIO_ACCOUNT_SID            required
//   TWILIO_AUTH_TOKEN             required
//   TWILIO_FROM                   a Twilio number that can send SMS (E.164, e.g. +14155550123)
//   TWILIO_MESSAGING_SERVICE_SID  optional, used instead of TWILIO_FROM for SMS (handy for Indian sender IDs)
//   TWILIO_CALL_FROM              optional, a voice capable number; defaults to TWILIO_FROM
//   TWILIO_CALL_LANGUAGE          optional, language of the spoken message, default en-IN
//   TWILIO_CALL_VOICE             optional, e.g. Polly.Aditi or a Google voice
//   TWILIO_DEFAULT_COUNTRY_CODE   optional, default +91
const API = 'https://api.twilio.com/2010-04-01';
const env = (k) => (process.env[k] || '').trim();

const status = () => {
  const base = !!(env('TWILIO_ACCOUNT_SID') && env('TWILIO_AUTH_TOKEN'));
  return {
    configured: base,
    sms: base && !!(env('TWILIO_MESSAGING_SERVICE_SID') || env('TWILIO_FROM')),
    call: base && !!(env('TWILIO_CALL_FROM') || env('TWILIO_FROM')),
  };
};

// 10 digit Indian numbers become +91XXXXXXXXXX
function toE164(mobile) {
  const raw = String(mobile || '').trim();
  if (raw.startsWith('+')) return `+${raw.replace(/\D/g, '')}`;
  const digits = raw.replace(/\D/g, '');
  const cc = env('TWILIO_DEFAULT_COUNTRY_CODE') || '+91';
  return `${cc.startsWith('+') ? cc : `+${cc}`}${digits.slice(-10)}`;
}

async function post(path, params) {
  const sid = env('TWILIO_ACCOUNT_SID');
  const r = await fetch(`${API}/Accounts/${sid}/${path}.json`, {
    method: 'POST',
    headers: {
      Authorization: `Basic ${Buffer.from(`${sid}:${env('TWILIO_AUTH_TOKEN')}`).toString('base64')}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(params),
  });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data.message || `Twilio answered with ${r.status}`);
  return data;
}

async function sendSms(mobile, body) {
  const st = status();
  if (!st.sms) throw new Error('Twilio SMS is not configured on the server');
  const params = { To: toE164(mobile), Body: body };
  if (env('TWILIO_MESSAGING_SERVICE_SID')) params.MessagingServiceSid = env('TWILIO_MESSAGING_SERVICE_SID');
  else params.From = env('TWILIO_FROM');
  return post('Messages', params);
}

const esc = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

async function makeCall(mobile, text) {
  const st = status();
  if (!st.call) throw new Error('Twilio calling is not configured on the server');
  const lang = env('TWILIO_CALL_LANGUAGE') || 'en-IN';
  const voice = env('TWILIO_CALL_VOICE');
  const twiml = `<Response><Say language="${esc(lang)}"${voice ? ` voice="${esc(voice)}"` : ''}>${esc(text)}</Say><Pause length="1"/></Response>`;
  return post('Calls', { To: toE164(mobile), From: env('TWILIO_CALL_FROM') || env('TWILIO_FROM'), Twiml: twiml });
}

// {name} and {event} in a message template
const render = (tpl, vars) => String(tpl || '').replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined ? vars[k] : m));

module.exports = { status, toE164, sendSms, makeCall, render };