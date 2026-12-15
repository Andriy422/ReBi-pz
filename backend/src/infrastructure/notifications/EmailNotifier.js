// INFRASTRUCTURE: email-сповіщення. Без SMTP_URL листи лише логуються (зручно для розробки).
const nodemailer = require('nodemailer');

const T = {
  uk: {
    created: (b) => ({
      tenant: [`Заявку на ${b.brand} ${b.model} створено`, `Ваша заявка №${b.id} очікує підтвердження орендодавця.\nПеріод: ${fmt(b.startAt)} – ${fmt(b.endAt)}.\nСума: ${b.totalAmount} ${b.currency}.`],
      landlord: [`Нова заявка на ${b.brand} ${b.model}`, `Надійшла заявка №${b.id}.\nПеріод: ${fmt(b.startAt)} – ${fmt(b.endAt)}.\nПідтвердьте її в кабінеті орендодавця до ${fmt(b.expiresAt)}.`],
    }),
    confirmed: (b) => [`Бронювання №${b.id} підтверджено`, `Орендодавець підтвердив бронювання ${b.brand} ${b.model}.\nПеріод: ${fmt(b.startAt)} – ${fmt(b.endAt)}.\nМісце отримання: ${b.pickupName}, ${b.pickupAddress}.`],
    cancelled: (b) => [`Бронювання №${b.id} скасовано`, `Бронювання ${b.brand} ${b.model} (${fmt(b.startAt)} – ${fmt(b.endAt)}) скасовано.\nПричина: ${b.cancelReason}`],
  },
  en: {
    created: (b) => ({
      tenant: [`Request for ${b.brand} ${b.model} created`, `Your request #${b.id} is waiting for the owner's confirmation.\nPeriod: ${fmt(b.startAt)} – ${fmt(b.endAt)}.\nTotal: ${b.totalAmount} ${b.currency}.`],
      landlord: [`New request for ${b.brand} ${b.model}`, `Request #${b.id} received.\nPeriod: ${fmt(b.startAt)} – ${fmt(b.endAt)}.\nPlease confirm it before ${fmt(b.expiresAt)}.`],
    }),
    confirmed: (b) => [`Booking #${b.id} confirmed`, `The owner confirmed your booking of ${b.brand} ${b.model}.\nPeriod: ${fmt(b.startAt)} – ${fmt(b.endAt)}.\nPickup: ${b.pickupName}, ${b.pickupAddress}.`],
    cancelled: (b) => [`Booking #${b.id} cancelled`, `The booking of ${b.brand} ${b.model} (${fmt(b.startAt)} – ${fmt(b.endAt)}) was cancelled.\nReason: ${b.cancelReason}`],
  },
};

const fmt = (d) => new Date(d).toLocaleString('uk-UA', { timeZone: 'Europe/Kyiv', dateStyle: 'short', timeStyle: 'short' }) + ' (Kyiv)';
const dict = (lang) => T[lang] || T.uk;

class EmailNotifier {
  constructor({ smtpUrl, from, logger }) {
    this.from = from;
    this.logger = logger;
    this.transport = smtpUrl ? nodemailer.createTransport(smtpUrl) : null;
  }

  async _send(to, lang, [subject, text]) {
    if (!to) return;
    if (!this.transport) {
      this.logger.info({}, 'email (SMTP не налаштовано, лише лог)');
      return;
    }
    await this.transport.sendMail({ from: this.from, to, subject, text });
  }

  // Помилки пошти не повинні ламати бізнес-операцію
  _safe(promise) {
    promise.catch((err) => this.logger.error({ code: err.code }, 'не вдалося надіслати email'));
  }

  reminder({ email, preferred_lang: lang, id, end_at: end }) {
    return this._send(email, lang, lang === 'en'
      ? [`Rental #${id} ends soon`, `Please return your vehicle by ${fmt(end)}.`]
      : [`Оренда №${id} скоро завершується`, `Поверніть транспорт до ${fmt(end)} або продовжте оренду у своєму кабінеті.`]);
  }

  bookingCreated(b) {
    const tenant = dict(b.tenantLang).created(b).tenant;
    const landlord = dict(b.landlordLang).created(b).landlord;
    this._safe(Promise.all([this._send(b.tenantEmail, b.tenantLang, tenant), this._send(b.landlordEmail, b.landlordLang, landlord)]));
  }

  bookingConfirmed(b) {
    this._safe(this._send(b.tenantEmail, b.tenantLang, dict(b.tenantLang).confirmed(b)));
  }

  // Повідомляємо другу сторону (не ту, що скасувала)
  bookingCancelled(b, cancelledById) {
    const toTenant = b.tenantId !== cancelledById;
    const email = toTenant ? b.tenantEmail : b.landlordEmail;
    const lang = toTenant ? b.tenantLang : b.landlordLang;
    this._safe(this._send(email, lang, dict(lang).cancelled(b)));
  }
}

module.exports = { EmailNotifier };
