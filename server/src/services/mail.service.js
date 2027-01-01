import nodemailer from 'nodemailer';

let cachedTransporter = null;

export function isSmtpConfigured() {
  const user = process.env.SMTP_USER || '';
  const pass = process.env.SMTP_PASS || '';
  return Boolean(
    user &&
      pass &&
      !user.includes('your-gmail') &&
      !pass.includes('your-16-char')
  );
}

function getTransporter() {
  if (cachedTransporter) return cachedTransporter;
  const host = process.env.SMTP_HOST || 'smtp.gmail.com';
  const port = Number(process.env.SMTP_PORT || 465);
  const secure = process.env.SMTP_SECURE !== 'false' && port === 465;

  cachedTransporter = nodemailer.createTransport({
    host,
    port,
    secure,
    auth: {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS,
    },
  });
  return cachedTransporter;
}

export async function sendMail({ to, subject, text, html }) {
  if (!isSmtpConfigured()) {
    return { sent: false, reason: 'SMTP is not configured in server/.env' };
  }
  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || `"SMIT Edu" <${process.env.SMTP_USER}>`;
  const info = await transporter.sendMail({ from, to, subject, text, html });
  return { sent: true, messageId: info.messageId };
}

export async function sendPasswordResetOtpEmail({ to, fullName, code }) {
  const name = fullName || 'there';
  return sendMail({
    to,
    subject: 'SMIT Edu — Password Reset Code',
    text: `Hi ${name},\n\nYour SMIT Edu password reset code is: ${code}\nThis code expires in 15 minutes.\n\nIf you did not request this, you can ignore this email.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #DCE7F7;border-radius:12px;">
        <h2 style="color:#0F274A;margin:0 0 12px;">SMIT Edu Password Reset</h2>
        <p style="color:#39557D;font-size:14px;line-height:1.5;">Hi ${name},</p>
        <p style="color:#39557D;font-size:14px;line-height:1.5;">Use the verification code below to reset your password. It expires in <strong>15 minutes</strong>.</p>
        <div style="margin:20px 0;padding:14px;text-align:center;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:8px;font-size:24px;font-weight:700;letter-spacing:6px;color:#1D4ED8;font-family:monospace;">
          ${code}
        </div>
        <p style="color:#6B82A3;font-size:12px;">If you did not request a password reset, you can safely ignore this email.</p>
      </div>
    `,
  });
}

export async function sendCredentialsEmail({ to, fullName, password, role, loginUrl }) {
  const name = fullName || 'User';
  const portalLabel = role === 'teacher' ? 'Admin Portal' : 'Student Portal';
  return sendMail({
    to,
    subject: `SMIT Edu — Your ${portalLabel} Credentials`,
    text: `Hi ${name},\n\nYour SMIT Edu ${portalLabel} account is ready.\n\nEmail: ${to}\nPassword: ${password}\nLogin URL: ${loginUrl}\n\nPlease sign in and change your password from your profile.`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:480px;margin:0 auto;padding:24px;border:1px solid #DCE7F7;border-radius:12px;">
        <h2 style="color:#0F274A;margin:0 0 12px;">Welcome to SMIT Edu</h2>
        <p style="color:#39557D;font-size:14px;line-height:1.5;">Hi ${name}, your <strong>${portalLabel}</strong> account credentials have been set:</p>
        <div style="margin:16px 0;padding:14px;background:#F8FBFF;border:1px solid #DCE7F7;border-radius:8px;font-size:13px;color:#0F274A;">
          <div><strong>Email:</strong> ${to}</div>
          <div style="margin-top:6px;"><strong>Password:</strong> <code>${password}</code></div>
          <div style="margin-top:6px;"><strong>Login URL:</strong> <a href="${loginUrl}">${loginUrl}</a></div>
        </div>
      </div>
    `,
  });
}

export async function sendAnnouncementEmail({ bcc, title, body, batchName, portalUrl }) {
  if (!Array.isArray(bcc) || bcc.length === 0) return { sent: false, reason: 'No recipients' };
  return sendMail({
    to: process.env.SMTP_USER,
    bcc,
    subject: `SMIT Edu (${batchName || 'All Classes'}) — ${title}`,
    text: `${title}\n\n${body}\n\nOpen Portal: ${portalUrl}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #DCE7F7;border-radius:12px;">
        <div style="font-size:11px;font-weight:700;color:#1D4ED8;text-transform:uppercase;letter-spacing:1px;">Announcement · ${batchName || 'All Classes'}</div>
        <h2 style="color:#0F274A;margin:8px 0 12px;">${title}</h2>
        <p style="color:#39557D;font-size:14px;line-height:1.6;white-space:pre-line;">${body}</p>
        <div style="margin-top:20px;">
          <a href="${portalUrl}" style="display:inline-block;padding:10px 18px;background:#1D4ED8;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">Open SMIT Edu Portal</a>
        </div>
      </div>
    `,
  });
}

export async function sendAssignmentPublishedEmail({ bcc, title, batchName, deadlineAt, portalUrl }) {
  if (!Array.isArray(bcc) || bcc.length === 0) return { sent: false, reason: 'No recipients' };
  const deadlineLabel = deadlineAt ? new Date(deadlineAt).toLocaleString() : 'See portal';
  return sendMail({
    to: process.env.SMTP_USER,
    bcc,
    subject: `SMIT Edu — New Assignment: ${title}`,
    text: `New assignment published for ${batchName || 'your class'}: ${title}\nDeadline: ${deadlineLabel}\n\nSubmit here: ${portalUrl}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #DCE7F7;border-radius:12px;">
        <div style="font-size:11px;font-weight:700;color:#1D4ED8;text-transform:uppercase;letter-spacing:1px;">New Assignment · ${batchName || 'All Classes'}</div>
        <h2 style="color:#0F274A;margin:8px 0 10px;">${title}</h2>
        <p style="color:#39557D;font-size:14px;">Deadline: <strong>${deadlineLabel}</strong></p>
        <div style="margin-top:20px;">
          <a href="${portalUrl}" style="display:inline-block;padding:10px 18px;background:#1D4ED8;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">View Assignment</a>
        </div>
      </div>
    `,
  });
}

export async function sendSubmissionGradedEmail({
  to,
  studentName,
  projectTitle,
  evaluationStatus,
  marks,
  feedback,
  portalUrl,
}) {
  if (!to) return { sent: false, reason: 'No recipient' };
  const statusLabel = String(evaluationStatus || 'reviewed').replace(/_/g, ' ');
  return sendMail({
    to,
    subject: `SMIT Edu — Evaluation Update: ${projectTitle}`,
    text: `Hi ${studentName || 'Student'},\n\nYour project "${projectTitle}" has been marked: ${statusLabel}${typeof marks === 'number' ? `\nMarks: ${marks}` : ''}${feedback ? `\nFeedback: ${feedback}` : ''}\n\nView Results: ${portalUrl}`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:540px;margin:0 auto;padding:24px;border:1px solid #DCE7F7;border-radius:12px;">
        <div style="font-size:11px;font-weight:700;color:#047857;text-transform:uppercase;letter-spacing:1px;">Evaluation Update</div>
        <h2 style="color:#0F274A;margin:8px 0 12px;">${projectTitle}</h2>
        <p style="color:#39557D;font-size:14px;">Hi ${studentName || 'Student'}, your submission status is now <strong>${statusLabel}</strong>.</p>
        ${typeof marks === 'number' ? `<p style="color:#0F274A;font-size:14px;"><strong>Marks:</strong> ${marks}</p>` : ''}
        ${feedback ? `<div style="margin:12px 0;padding:12px;background:#F8FBFF;border:1px solid #DCE7F7;border-radius:8px;font-size:13px;color:#39557D;"><strong>Instructor Feedback:</strong><br/>${feedback}</div>` : ''}
        <div style="margin-top:18px;">
          <a href="${portalUrl}" style="display:inline-block;padding:10px 18px;background:#1D4ED8;color:#FFFFFF;text-decoration:none;border-radius:8px;font-size:13px;font-weight:600;">View Results</a>
        </div>
      </div>
    `,
  });
}
