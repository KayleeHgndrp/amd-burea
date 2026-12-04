import { NextResponse } from "next/server";
import nodemailer from "nodemailer";
import { siteConfig } from "@/lib/config";
import { clientIp, isRateLimited } from "@/lib/rate-limit";

const AUDIENCE_LABELS: Record<string, string> = {
  zzp: "ZZP",
  mkb: "MKB",
  "niet-zeker": "Nog niet zeker",
};

const PLAN_LABELS: Record<string, string> = {
  growth: "Growth",
  pro: "Pro",
  premium: "Premium",
};

type ContactPayload = {
  name?: string;
  email?: string;
  phone?: string;
  audience?: string;
  plan?: string;
  message?: string;
  /** Honeypot: echte bezoekers laten dit veld leeg */
  company?: string;
};

/** Maximale lengtes; het formulier kan ook zonder de browser worden aangeroepen. */
const LIMITS = { name: 100, email: 254, phone: 40, message: 5000 } as const;

/** Alleen letters, spaties en gangbare leestekens: veilig om terug te mailen. */
const PLAIN_NAME = /^[\p{L}\p{M}' .-]{1,60}$/u;

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

export async function POST(request: Request) {
  let payload: ContactPayload;
  try {
    payload = await request.json();
  } catch {
    return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 400 });
  }

  if (!payload || typeof payload !== "object") {
    return NextResponse.json({ error: "Ongeldige aanvraag" }, { status: 400 });
  }

  // Naam en telefoon komen in mailheaders en -regels: altijd op één regel.
  const name = asText(payload.name).replace(/\s+/g, " ");
  const email = asText(payload.email);
  const phone = asText(payload.phone).replace(/\s+/g, " ");
  const message = asText(payload.message);
  const planKey = asText(payload.plan);
  const audience = AUDIENCE_LABELS[asText(payload.audience)] ?? "Onbekend";
  const plan = PLAN_LABELS[planKey] ?? "Nog geen voorkeur";

  // Honeypot gevuld: door een bot ingevuld, doe alsof het gelukt is
  if (payload.company) {
    return NextResponse.json({ ok: true });
  }

  if (!name || !email || !message) {
    return NextResponse.json(
      { error: "Vul naam, e-mail en bericht in" },
      { status: 400 }
    );
  }
  if (
    email.length > LIMITS.email ||
    !/^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]+$/.test(email)
  ) {
    return NextResponse.json(
      { error: "Vul een geldig e-mailadres in" },
      { status: 400 }
    );
  }
  if (
    name.length > LIMITS.name ||
    phone.length > LIMITS.phone ||
    message.length > LIMITS.message
  ) {
    return NextResponse.json(
      { error: "Een van de velden is te lang" },
      { status: 400 }
    );
  }

  // Maximaal vijf berichten per tien minuten vanaf één adres.
  if (isRateLimited(`contact:${clientIp(request.headers)}`)) {
    return NextResponse.json(
      { error: "Te veel berichten achter elkaar, probeer het later opnieuw" },
      { status: 429 }
    );
  }

  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_USER || !SMTP_PASS) {
    console.error("Contactformulier: SMTP-omgevingsvariabelen ontbreken");
    return NextResponse.json(
      { error: "Versturen is tijdelijk niet mogelijk" },
      { status: 500 }
    );
  }

  const from = SMTP_FROM || SMTP_USER;
  const port = Number(SMTP_PORT ?? 465);
  const transporter = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: SMTP_USER, pass: SMTP_PASS },
  });

  const lines = [
    `Naam: ${name}`,
    `E-mail: ${email}`,
    `Telefoon: ${phone || "-"}`,
    `Type ondernemer: ${audience}`,
    `Pakket: ${plan}`,
    "",
    "Bericht:",
    message,
  ];

  try {
    await transporter.sendMail({
      from: { name: `${siteConfig.name} website`, address: from },
      to: siteConfig.contact.email,
      replyTo: { name, address: email },
      subject: `Nieuwe aanvraag via de website — ${name}${PLAN_LABELS[planKey] ? ` (${plan})` : ""}`,
      text: lines.join("\n"),
      html: lines.map((l) => escapeHtml(l) || "<br>").join("<br>"),
    });

    await transporter.sendMail({
      from: { name: siteConfig.name, address: from },
      to: email,
      subject: `We hebben je bericht ontvangen — ${siteConfig.name}`,
      text: [
        // Deze mail gaat naar een adres dat de bezoeker zelf opgaf. Alleen een
        // gewone naam komt erin terug, zodat het formulier niet te gebruiken
        // is om eigen tekst of links naar anderen te laten mailen.
        PLAIN_NAME.test(name) ? `Beste ${name},` : "Beste lezer,",
        "",
        "Bedankt voor je bericht. We nemen binnen 24 uur contact met je op om een kennismakingsgesprek in te plannen.",
        "",
        "Met vriendelijke groet,",
        siteConfig.name,
        siteConfig.contact.phone.display,
        siteConfig.contact.email,
      ].join("\n"),
    });
  } catch (err) {
    console.error("Contactformulier: versturen mislukt", err);
    return NextResponse.json(
      { error: "Versturen is niet gelukt, probeer het later opnieuw" },
      { status: 502 }
    );
  }

  return NextResponse.json({ ok: true });
}
