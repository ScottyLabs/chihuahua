import nodemailer, { type Transporter } from "nodemailer";

import { env } from "../env.ts";
import { HttpError } from "../middlewares/errorHandler.ts";

export interface Email {
  to: string;
  subject: string;
  text: string;
}

let smtp: Transporter | undefined;

function getSmtp() {
  smtp ??= nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    // Port 465 encrypts from the start. Other ports must switch to encryption before logging in.
    secure: env.SMTP_PORT === 465,
    requireTLS: env.SMTP_PORT !== 465,
    auth: { user: env.SMTP_USER, pass: env.SMTP_PASSWORD },
  });
  return smtp;
}

/** While testing with a personal account, emails go only to the addresses in EMAIL_ONLY_TO. */
function checkAllowed(to: string) {
  const allowed = env.EMAIL_ONLY_TO;
  if (allowed && !allowed.includes(to.toLowerCase())) {
    throw new Error(`Not sent: ${to} is not listed in EMAIL_ONLY_TO.`);
  }
}

/**
 * Sends email, depending on `EMAIL_DELIVERY`:
 * - "smtp" sends through the mail server in the SMTP_* settings.
 * - "log" prints emails to the terminal, for local development.
 * - Unset refuses to send, so that organizers are never told an email was sent when it was not.
 */
export const mailer = {
  isConfigured: () => env.EMAIL_DELIVERY !== undefined,

  send: async (email: Email): Promise<void> => {
    checkAllowed(email.to);

    if (env.EMAIL_DELIVERY === "smtp") {
      await getSmtp().sendMail({ from: env.EMAIL_FROM, ...email });
      return;
    }

    if (env.EMAIL_DELIVERY === "log") {
      console.log(
        `\n--- Email to ${email.to} ---\nSubject: ${email.subject}\n\n${email.text}\n---\n`,
      );
      return;
    }

    throw new HttpError(503, "Email sending is not set up yet.");
  },
};
