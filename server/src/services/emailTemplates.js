export function escapeHtml(val) {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function wrapEmailLayout({
  badge = 'SMIT Edu',
  badgeTone = '#EFF6FF',
  badgeColor = '#1D4ED8',
  heading,
  bodyHtml,
  ctaLabel,
  ctaUrl,
  footerNote = 'Sent automatically by SMIT Edu · Saylani Mass IT Training',
}) {
  const safeHeading = escapeHtml(heading);
  const safeBadge = escapeHtml(badge);
  const safeFooter = escapeHtml(footerNote);
  const ctaBlock =
    ctaLabel && ctaUrl
      ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin-top:24px;">
           <tr>
             <td align="center" bgcolor="#1D4ED8" style="border-radius:10px;">
               <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="display:inline-block;padding:12px 24px;background:#1D4ED8;color:#FFFFFF;text-decoration:none;border-radius:10px;font-size:13.5px;font-weight:700;letter-spacing:0.2px;">
                 ${escapeHtml(ctaLabel)} &rarr;
               </a>
             </td>
           </tr>
         </table>
         <p style="margin:12px 0 0;font-size:11.5px;color:#6B82A3;word-break:break-all;">
           Direct link: <a href="${escapeHtml(ctaUrl)}" target="_blank" rel="noopener noreferrer" style="color:#1D4ED8;text-decoration:underline;">${escapeHtml(ctaUrl)}</a>
         </p>`
      : '';

  return `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:0;background:#F4F8FF;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#0F274A;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#F4F8FF;padding:28px 14px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#FFFFFF;border:1px solid #DCE7F7;border-radius:16px;overflow:hidden;">
            <tr>
              <td style="padding:20px 28px;background:#0F274A;color:#FFFFFF;">
                <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                  <tr>
                    <td style="font-size:18px;font-weight:800;letter-spacing:-0.3px;">
                      SMIT <span style="color:#60A5FA;">Edu</span>
                    </td>
                    <td align="right" style="font-size:11px;color:#BFDBFE;font-family:monospace;text-transform:uppercase;letter-spacing:1px;">
                      Academic Portal
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:28px;">
                <span style="display:inline-block;padding:4px 10px;border-radius:999px;background:${badgeTone};color:${badgeColor};font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.8px;">
                  ${safeBadge}
                </span>
                <h1 style="margin:14px 0 12px;font-size:21px;line-height:1.3;color:#0F274A;">
                  ${safeHeading}
                </h1>
                <div style="font-size:14px;line-height:1.65;color:#39557D;">
                  ${bodyHtml}
                </div>
                ${ctaBlock}
              </td>
            </tr>
            <tr>
              <td style="padding:16px 28px;background:#F8FBFF;border-top:1px solid #E5EEFA;font-size:11.5px;color:#6B82A3;">
                ${safeFooter}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

export function renderPasswordResetOtpTemplate({ fullName, code, portalUrl }) {
  const name = escapeHtml(fullName || 'there');
  const safeCode = escapeHtml(code);
  return wrapEmailLayout({
    badge: 'Security · Password Reset',
    heading: 'Your 6-Digit Verification Code',
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${name},</p>
      <p style="margin:0 0 16px;">Use the verification code below to reset your SMIT Edu password. It expires in <strong>15 minutes</strong>.</p>
      <div style="margin:18px 0;padding:16px;text-align:center;background:#EFF6FF;border:1px solid #BFDBFE;border-radius:12px;font-size:28px;font-weight:800;letter-spacing:8px;color:#1D4ED8;font-family:monospace;">
        ${safeCode}
      </div>
      <p style="margin:0;font-size:12.5px;color:#6B82A3;">If you did not request this reset, you can safely ignore this email.</p>
    `,
    ctaLabel: portalUrl ? 'Set New Password' : undefined,
    ctaUrl: portalUrl,
  });
}

export function renderCredentialsTemplate({ to, fullName, password, role, loginUrl }) {
  const portalLabel = role === 'teacher' ? 'Admin Portal' : 'Student Portal';
  return wrapEmailLayout({
    badge: `Account Ready · ${portalLabel}`,
    heading: 'Welcome to SMIT Edu',
    bodyHtml: `
      <p style="margin:0 0 14px;">Hi ${escapeHtml(fullName || 'User')}, your <strong>${escapeHtml(portalLabel)}</strong> credentials are ready:</p>
      <div style="padding:14px 16px;background:#F8FBFF;border:1px solid #DCE7F7;border-radius:10px;font-size:13px;color:#0F274A;">
        <div><strong>Email:</strong> ${escapeHtml(to)}</div>
        <div style="margin-top:6px;"><strong>Password:</strong> <code style="padding:2px 6px;background:#EFF6FF;border-radius:4px;color:#1D4ED8;">${escapeHtml(password)}</code></div>
      </div>
      <p style="margin:14px 0 0;font-size:12.5px;color:#6B82A3;">For security, please change your password from your profile after signing in.</p>
    `,
    ctaLabel: `Open ${portalLabel}`,
    ctaUrl: loginUrl,
  });
}

export function renderAnnouncementTemplate({ title, body, batchName, portalUrl }) {
  const formattedBody = escapeHtml(body).replace(/\n/g, '<br/>');
  return wrapEmailLayout({
    badge: `Announcement · ${batchName || 'All Classes'}`,
    heading: title,
    bodyHtml: `<p style="margin:0;">${formattedBody}</p>`,
    ctaLabel: 'Open SMIT Edu Portal',
    ctaUrl: portalUrl,
  });
}

export function renderAssignmentTemplate({ title, batchName, deadlineAt, portalUrl }) {
  const deadlineLabel = deadlineAt ? new Date(deadlineAt).toLocaleString() : 'See portal';
  return wrapEmailLayout({
    badge: `New Assignment · ${batchName || 'All Classes'}`,
    heading: title,
    bodyHtml: `
      <p style="margin:0 0 12px;">A new assignment has been published for your class.</p>
      <div style="padding:12px 16px;background:#F8FBFF;border:1px solid #DCE7F7;border-radius:10px;font-size:13px;color:#0F274A;">
        <strong>Deadline:</strong> ${escapeHtml(deadlineLabel)}
      </div>
    `,
    ctaLabel: 'View & Submit Assignment',
    ctaUrl: portalUrl,
  });
}

export function renderSubmissionGradedTemplate({
  studentName,
  projectTitle,
  evaluationStatus,
  marks,
  feedback,
  portalUrl,
}) {
  const statusLabel = String(evaluationStatus || 'reviewed').replace(/_/g, ' ');
  return wrapEmailLayout({
    badge: 'Evaluation Update',
    badgeTone: '#ECFDF5',
    badgeColor: '#047857',
    heading: projectTitle,
    bodyHtml: `
      <p style="margin:0 0 12px;">Hi ${escapeHtml(studentName || 'Student')}, your submission status is now <strong style="text-transform:capitalize;">${escapeHtml(statusLabel)}</strong>.</p>
      ${typeof marks === 'number' ? `<p style="margin:0 0 12px;"><strong>Marks:</strong> ${marks}</p>` : ''}
      ${feedback ? `<div style="padding:12px 16px;background:#F8FBFF;border:1px solid #DCE7F7;border-radius:10px;font-size:13px;color:#39557D;"><strong>Instructor Feedback:</strong><br/>${escapeHtml(feedback).replace(/\n/g, '<br/>')}</div>` : ''}
    `,
    ctaLabel: 'View Results in Portal',
    ctaUrl: portalUrl,
  });
}
