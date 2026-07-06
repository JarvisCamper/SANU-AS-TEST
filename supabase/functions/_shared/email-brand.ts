// Shared Sanu Norway branded email layout. Email clients strip <style> and
// Tailwind, so keep this table-based with inline styles only.

export const BRAND = {
  pageBg: "#FAF6EE",
  cardBg: "#FFFBF2",
  border: "#E8DCC4",
  text: "#4A3B2A",
  textMuted: "#8A7A60",
  primary: "#AED9E0",
  primaryDark: "#3C7A85",
  accent: "#FFA69E",
  fontFamily: "'Nunito', 'Helvetica Neue', Arial, sans-serif",
};

export const LOGO_URL = "https://sanu.no/images/sanu-logo.png";
export const SITE_URL = "https://sanu.no";

export function escapeHtml(value: unknown): string {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function compactEmailHtml(html: string): string {
  return html
    .replace(new RegExp("=" + "20", "g"), "")
    .replace(/\s+/g, " ")
    .replace(/>\s+</g, "><")
    .trim();
}

export function ctaButton(href: string, label: string): string {
  const safeHref = escapeHtml(href);
  const safeLabel = escapeHtml(label);
  return compactEmailHtml(
    `<a href="${safeHref}" style="display:inline-block;background:${BRAND.primary};color:${BRAND.primaryDark};text-decoration:none;border-radius:9999px;padding:14px 28px;font-weight:700;font-size:15px;font-family:${BRAND.fontFamily};border:1px solid ${BRAND.primaryDark};">${safeLabel}</a>`,
  );
}

export function promoCodeBox(code: string): string {
  return compactEmailHtml(
    `<div style="background:${BRAND.cardBg};border:2px dashed ${BRAND.accent};border-radius:14px;padding:22px;text-align:center;margin:22px 0 26px;"><p style="margin:0;font-size:26px;line-height:1.2;font-weight:800;letter-spacing:2px;color:${BRAND.text};">${code}</p></div>`,
  );
}

export function wrapBrandedEmail(opts: { title?: string; preheader?: string; innerHtml: string }): string {
  const title = escapeHtml(opts.title || "Sanu Norway");
  const preheader = opts.preheader
    ? `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${BRAND.pageBg};">${escapeHtml(opts.preheader)}</div>`
    : "";

  return compactEmailHtml(
    `<!doctype html>
    <html lang="no">
      <head>
        <meta charset="utf-8">
        <meta name="viewport" content="width=device-width,initial-scale=1">
        <title>${title}</title>
      </head>
      <body style="margin:0;padding:0;background:${BRAND.pageBg};font-family:${BRAND.fontFamily};color:${BRAND.text};">
        ${preheader}
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.pageBg};padding:24px 12px;border-collapse:collapse;">
          <tr>
            <td align="center">
              <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="max-width:600px;width:100%;background:${BRAND.cardBg};border:1px solid ${BRAND.border};border-radius:18px;overflow:hidden;border-collapse:collapse;">
                <tr>
                  <td style="padding:28px 32px 16px;text-align:center;background:${BRAND.cardBg};">
                    <img src="${LOGO_URL}" alt="Sanu Norway" width="120" style="display:block;margin:0 auto 6px;max-width:120px;height:auto;border:0;outline:none;text-decoration:none;">
                    <p style="margin:8px 0 0;font-size:12px;letter-spacing:1px;color:${BRAND.textMuted};text-transform:uppercase;">Sm&aring; hender. Store smil.</p>
                  </td>
                </tr>
                <tr>
                  <td style="padding:8px 32px 32px;color:${BRAND.text};font-size:15px;line-height:1.6;">
                    ${opts.innerHtml}
                  </td>
                </tr>
                <tr>
                  <td style="padding:20px 32px;background:${BRAND.pageBg};border-top:1px solid ${BRAND.border};text-align:center;color:${BRAND.textMuted};font-size:12px;line-height:1.5;">
                    <p style="margin:0 0 4px;font-weight:700;color:${BRAND.text};">Sanu Norway</p>
                    <p style="margin:0;">Org.nr 936 706 525 &middot; <a href="${SITE_URL}" style="color:${BRAND.primaryDark};text-decoration:none;">sanu.no</a></p>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        </table>
      </body>
    </html>`,
  );
}

export function buildBrandedEmail(opts: { title: string; preview?: string; bodyHtml: string }): string {
  return wrapBrandedEmail({
    title: opts.title,
    preheader: opts.preview,
    innerHtml: opts.bodyHtml,
  });
}

export const emailButton = ctaButton;
