import { formatLong, formatMoney } from '../../common/dates.js';
import type { Mail } from './mail.service.js';

export interface BookingDetails {
  customerName: string;
  customerEmail: string;
  businessName: string;
  businessAddress: string | null;
  serviceName: string;
  professionalName: string;
  startsAt: Date;
  priceCents: number;
  timezone: string;
  manageUrl: string;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function layout(title: string, intro: string, details: BookingDetails): string {
  const row = (label: string, value: string) => `
    <tr>
      <td style="padding:8px 0;color:#5B6478;font-size:14px;width:120px">${label}</td>
      <td style="padding:8px 0;color:#172036;font-size:14px;font-weight:600">${escapeHtml(value)}</td>
    </tr>`;

  return `<!doctype html>
<html lang="pt-BR">
  <body style="margin:0;background:#F4F6FA;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 16px">
      <tr><td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#ffffff;border-radius:16px;overflow:hidden;border:1px solid #DCE1EA">
          <tr><td style="background:#172036;padding:20px 28px;color:#F4F6FA;font-size:15px;font-weight:600">
            ${escapeHtml(details.businessName)}
          </td></tr>
          <tr><td style="padding:28px">
            <h1 style="margin:0 0 8px;font-size:22px;color:#172036"><span style="background:linear-gradient(transparent 55%,#FFD84D 55%);padding:0 2px">${title}</span></h1>
            <p style="margin:0 0 20px;font-size:15px;line-height:1.5;color:#4A5368">${intro}</p>
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #DCE1EA;border-bottom:1px solid #DCE1EA;margin-bottom:24px">
              ${row('Quando', formatLong(details.startsAt, details.timezone))}
              ${row('Serviço', details.serviceName)}
              ${row('Com', details.professionalName)}
              ${row('Valor', formatMoney(details.priceCents))}
              ${details.businessAddress ? row('Onde', details.businessAddress) : ''}
            </table>
            <a href="${details.manageUrl}" style="display:inline-block;background:#172036;color:#ffffff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:600;font-size:14px">
              Ver ou cancelar agendamento
            </a>
          </td></tr>
        </table>
        <p style="color:#8A93A6;font-size:12px;margin-top:16px">Agendado pelo Agendaí</p>
      </td></tr>
    </table>
  </body>
</html>`;
}

function text(intro: string, details: BookingDetails): string {
  return [
    intro,
    '',
    `Quando: ${formatLong(details.startsAt, details.timezone)}`,
    `Serviço: ${details.serviceName}`,
    `Com: ${details.professionalName}`,
    `Valor: ${formatMoney(details.priceCents)}`,
    ...(details.businessAddress ? [`Onde: ${details.businessAddress}`] : []),
    '',
    `Ver ou cancelar: ${details.manageUrl}`,
  ].join('\n');
}

export function confirmationMail(details: BookingDetails): Mail {
  const first = details.customerName.split(' ')[0] ?? details.customerName;
  const intro = `Oi, ${escapeHtml(first)}! Seu horário em ${escapeHtml(details.businessName)} está reservado.`;
  return {
    to: details.customerEmail,
    subject: `Agendamento confirmado: ${details.serviceName}`,
    html: layout('Tudo certo ✓', intro, details),
    text: text(intro, details),
  };
}

export function reminderMail(details: BookingDetails): Mail {
  const first = details.customerName.split(' ')[0] ?? details.customerName;
  const intro = `Oi, ${escapeHtml(first)}! Passando para lembrar do seu horário amanhã.`;
  return {
    to: details.customerEmail,
    subject: `Lembrete: ${details.serviceName} em ${details.businessName}`,
    html: layout('Até amanhã!', intro, details),
    text: text(intro, details),
  };
}
