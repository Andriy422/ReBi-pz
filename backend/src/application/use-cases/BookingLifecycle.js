// APPLICATION: підтвердження, скасування, продовження, завершення бронювання.
const { badRequest, notFound, forbidden, conflict } = require('../../domain/errors');
const { priceRental, priceAccessories } = require('../../domain/pricing');
const { parsePeriod } = require('../bookingQuote');

async function loadParticipantBooking(repo, user, id) {
  const booking = await repo.findById(id);
  if (!booking) throw notFound('Бронювання не знайдено');
  const isTenant = booking.tenantId === user.id;
  const isLandlord = booking.landlordId === user.id;
  const isAdmin = user.role === 'admin';
  if (!isTenant && !isLandlord && !isAdmin) throw notFound('Бронювання не знайдено'); // не розкриваємо існування
  return { booking, isTenant, isLandlord, isAdmin };
}

class GetBooking {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }

  async execute({ user, id }) {
    const {booking,isTenant,isLandlord} = await loadParticipantBooking(this.bookingRepository,user,id);
    const messages = isTenant || isLandlord ? await this.bookingRepository.messages(id,user.id) : [];
    return {...booking,messages};
  }
}

class ListMyBookings {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }

  async execute({ user, side, status, group, page, limit }) {
    const { items, total } = await this.bookingRepository.listForUser(user.id, side, {
      status, group,
      limit,
      offset: (page - 1) * limit,
    });
    return { items, total, page, pages: Math.ceil(total / limit) };
  }
}

class ConfirmBooking {
  constructor({ bookingRepository, notifier }) {
    Object.assign(this, { bookingRepository, notifier });
  }

  async execute({ user, id }) {
    const { booking, isLandlord } = await loadParticipantBooking(this.bookingRepository, user, id);
    if (!isLandlord) throw forbidden('Підтвердити бронювання може лише орендодавець');
    if (!(await this.bookingRepository.confirm(id, user.id))) {
      throw conflict('Бронювання вже не очікує підтвердження (прострочене або змінило статус)');
    }
    const updated = await this.bookingRepository.findById(id);
    this.notifier?.bookingConfirmed(updated);
    return updated;
  }
}

class CancelBooking {
  constructor({ bookingRepository, notifier }) {
    Object.assign(this, { bookingRepository, notifier });
  }

  async execute({ user, id, reason }) {
    const { booking, isTenant, isAdmin } = await loadParticipantBooking(this.bookingRepository, user, id);
    if (!['pending', 'active'].includes(booking.status)) throw conflict('Це бронювання вже не можна скасувати');

    const onlyTenant = isTenant && !isAdmin && booking.landlordId !== user.id;
    if (booking.handedOverAt) throw conflict('Транспорт уже видано. Власник має підтвердити повернення.');
    const finalReason = (reason || '').trim() || (onlyTenant ? 'Скасовано орендарем' : '');
    if (finalReason.length < 3) throw badRequest('Вкажіть причину скасування');

    if (!(await this.bookingRepository.cancel(id, user.id, finalReason))) throw conflict('Бронювання вже змінило статус');
    const updated = await this.bookingRepository.findById(id);
    this.notifier?.bookingCancelled(updated, user.id);
    return updated;
  }
}

class HandOverBooking {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }
  async execute({ user, id }) {
    const {isLandlord} = await loadParticipantBooking(this.bookingRepository,user,id);
    if (!isLandlord) throw forbidden('Передати транспорт може лише власник');
    if (!(await this.bookingRepository.handover(id,user.id))) {
      throw conflict('Передача можлива лише один раз у межах підтвердженого періоду оренди');
    }
    return this.bookingRepository.findById(id);
  }
}

class CompleteBooking {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }

  async execute({ user, id }) {
    const {isLandlord} = await loadParticipantBooking(this.bookingRepository,user,id);
    if (!isLandlord) throw forbidden('Підтвердити повернення може лише власник');
    if (!(await this.bookingRepository.complete(id, user.id))) {
      throw conflict('Спершу позначте фактичну передачу транспорту');
    }
    return this.bookingRepository.findById(id);
  }
}

class ExtendBooking {
  constructor({ bookingRepository, config }) {
    Object.assign(this, { bookingRepository, config });
  }

  async execute({ user, id, endAt }) {
    const { booking, isTenant } = await loadParticipantBooking(this.bookingRepository, user, id);
    if (!isTenant) throw forbidden('Продовжити оренду може лише орендар');
    if (booking.status !== 'active') throw conflict('Продовжити можна лише активну оренду');
    if (booking.endAt <= new Date()) throw conflict('Строк оренди вже минув');

    const { end } = parsePeriod({ startAt: booking.startAt, endAt }, { maxRentalDays: this.config.maxRentalDays, now: booking.startAt });
    if (end <= booking.endAt) throw badRequest('Нова дата завершення має бути пізніше за поточну');

    if (!(await this.bookingRepository.isVehicleFree(booking.vehicleId, booking.endAt, end, booking.id))) {
      throw conflict('Транспорт заброньований іншим орендарем одразу після вашої оренди');
    }

    const vehicle = await this.bookingRepository.getBookableVehicle(booking.vehicleId);
    const rental = priceRental({ tariff: vehicle, rentalType: booking.rentalType, startAt: booking.startAt, endAt: end });
    const acc = priceAccessories({
      accessories: booking.accessories.map((a) => ({ id: a.accessoryId, basePrice: a.unitPrice, priceType: a.priceType, quantity: a.quantity })),
      days: rental.days,
    });

    const ok = await this.bookingRepository.extend(id, user.id, {
      endAt: end,
      rentalAmount: rental.rentalAmount,
      accessoriesAmount: acc.accessoriesAmount,
      accessoryItems: acc.items,
    });
    if (!ok) throw conflict('Оренда вже змінила статус');
    return this.bookingRepository.findById(id);
  }
}

class ManageDeposit {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }

  async _load(user, id) {
    const ctx = await loadParticipantBooking(this.bookingRepository, user, id);
    if (!ctx.isLandlord && !ctx.isAdmin) throw forbidden('Керувати заставою може лише орендодавець');
    if (ctx.booking.status !== 'completed') throw conflict('Заставу можна опрацювати після завершення оренди');
    if (!ctx.booking.deposit) throw conflict('Для цього бронювання застави немає');
    if (!['pending', 'held'].includes(ctx.booking.deposit.status)) throw conflict('Заставу вже опрацьовано');
    return ctx.booking;
  }

  async release({ user, id }) {
    await this._load(user, id);
    if (!(await this.bookingRepository.releaseDeposit(id))) throw conflict('Заставу вже опрацьовано');
    return this.bookingRepository.findById(id);
  }

  async capture({ user, id, amount, reason }) {
    const booking = await this._load(user, id);
    if (amount > booking.deposit.amount) throw badRequest(`Сума утримання не може перевищувати заставу (${booking.deposit.amount})`);
    if (!(await this.bookingRepository.captureDeposit(id, amount, reason))) throw conflict('Заставу вже опрацьовано');
    return this.bookingRepository.findById(id);
  }
}

class CreateReview {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }

  async execute({ user, id, rating, comment }) {
    const { booking, isTenant, isLandlord } = await loadParticipantBooking(this.bookingRepository, user, id);
    if (booking.status !== 'completed') throw conflict('Відгук можна залишити лише після завершення оренди');
    if (!isTenant && !isLandlord) throw forbidden('Відгук можуть залишати лише учасники оренди');
    const byTenant = isTenant;
    return this.bookingRepository.createReview({
      bookingId: id,
      authorId: user.id,
      targetId: byTenant ? booking.landlordId : booking.tenantId,
      targetRole: byTenant ? 'landlord' : 'tenant',
      rating,
      comment,
    });
  }
}

class ExpirePendingBookings {
  constructor({ bookingRepository }) {
    this.bookingRepository = bookingRepository;
  }

  execute() {
    return this.bookingRepository.expirePending();
  }
}

module.exports = { HandOverBooking, GetBooking, ListMyBookings, ConfirmBooking, CancelBooking, CompleteBooking, ExtendBooking, ManageDeposit, CreateReview, ExpirePendingBookings };
