import nodemailer from 'nodemailer';
import {
  renderAnnouncementTemplate,
  renderAssignmentTemplate,
  renderCredentialsTemplate,
  renderPasswordResetOtpTemplate,
  renderSubmissionGradedTemplate,
} from './emailTemplates.js';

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

export async function sendMail({ to, bcc, subject, text, html }) {
  if (!isSmtpConfigured()) {
    return { sent: false, reason: 'SMTP is not configured in server/.env' };
  }
  const transporter = getTransporter();
  const from = process.env.SMTP_FROM || `"SMIT Edu" <${process.env.SMTP_USER}>`;
  const info = await transporter.sendMail({ from, to, bcc, subject, text, html });
  return { sent: true, messageId: info.messageId };
}

export async function sendPasswordResetOtpEmail({ to, fullName, code, portalUrl }) {
  return sendMail({
    to,
    subject: 'SMIT Edu — Password Reset Code',
    text: `Hi ${fullName || 'there'},\n\nYour SMIT Edu password reset code is: ${code}\nThis code expires in 15 minutes.${portalUrl ? `\n\nOpen Portal: ${portalUrl}` : ''}`,
    html: renderPasswordResetOtpTemplate({ fullName, code, portalUrl }),
  });
}

export async function sendCredentialsEmail({ to, fullName, password, role, loginUrl }) {
  const portalLabel = role === 'teacher' ? 'Admin Portal' : 'Student Portal';
  return sendMail({
    to,
    subject: `SMIT Edu — Your ${portalLabel} Credentials`,
    text: `Hi ${fullName || 'User'},\n\nEmail: ${to}\nPassword: ${password}\nLogin URL: ${loginUrl}`,
    html: renderCredentialsTemplate({ to, fullName, password, role, loginUrl }),
  });
}

export async function sendAnnouncementEmail({ bcc, title, body, batchName, portalUrl }) {
  if (!Array.isArray(bcc) || bcc.length === 0) return { sent: false, reason: 'No recipients' };
  return sendMail({
    to: process.env.SMTP_USER,
    bcc,
    subject: `SMIT Edu (${batchName || 'All Classes'}) — ${title}`,
    text: `${title}\n\n${body}\n\nOpen Portal: ${portalUrl}`,
    html: renderAnnouncementTemplate({ title, body, batchName, portalUrl }),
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
    html: renderAssignmentTemplate({ title, batchName, deadlineAt, portalUrl }),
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
    html: renderSubmissionGradedTemplate({
      studentName,
      projectTitle,
      evaluationStatus,
      marks,
      feedback,
      portalUrl,
    }),
  });
}
