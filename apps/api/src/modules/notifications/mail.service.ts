import { Inject, Injectable, Logger } from '@nestjs/common';
import nodemailer, { type Transporter } from 'nodemailer';
import { ENV, type Env } from '../../config/env.js';

export interface Mail {
  to: string;
  subject: string;
  html: string;
  text: string;
}

/**
 * Sends e-mail through SMTP (Mailpit locally). Without SMTP_URL, messages
 * are only logged and kept in `outbox`, which the tests read.
 */
@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter;
  readonly outbox: Mail[] = [];

  constructor(@Inject(ENV) private readonly env: Env) {
    this.transporter = env.SMTP_URL
      ? nodemailer.createTransport(env.SMTP_URL)
      : nodemailer.createTransport({ jsonTransport: true });
  }

  async send(mail: Mail): Promise<void> {
    try {
      await this.transporter.sendMail({ from: this.env.MAIL_FROM, ...mail });
      if (!this.env.SMTP_URL) {
        this.outbox.push(mail);
        if (this.outbox.length > 200) this.outbox.shift();
        this.logger.log(`E-mail (not sent, no SMTP_URL) to ${mail.to}: ${mail.subject}`);
      }
    } catch (error) {
      // A failed e-mail must never fail the booking that triggered it.
      this.logger.error({ err: error, to: mail.to }, 'Could not send e-mail');
    }
  }
}
