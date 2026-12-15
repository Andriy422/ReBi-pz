// INTERFACES: бронювання, життєвий цикл, застава, відгуки.
const { parse, schemas } = require('../schemas');
const { bookingDto } = require('../presenters');

const run = (fn) => (req, res, next) => Promise.resolve(fn(req, res)).catch(next);

class BookingController {
  constructor(uc) {
    this.uc = uc; // { createBooking, getBooking, listMyBookings, confirmBooking, cancelBooking, extendBooking, completeBooking, manageDeposit, createReview }
  }

  create = run(async (req, res) => {
    const b = await this.uc.createBooking.execute({ user: req.user, input: parse(schemas.createBooking, req.body) });
    res.status(201).json(bookingDto(b, req.user));
  });

  mine = run(async (req, res) => res.json(await this.uc.listMyBookings.execute({ user: req.user, side: 'tenant', ...parse(schemas.myBookingsQuery, req.query) })));

  forLandlord = run(async (req, res) => res.json(await this.uc.listMyBookings.execute({ user: req.user, side: 'landlord', ...parse(schemas.myBookingsQuery, req.query) })));

  get = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(bookingDto(await this.uc.getBooking.execute({ user: req.user, id }), req.user));
  });

  confirm = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(bookingDto(await this.uc.confirmBooking.execute({ user: req.user, id }), req.user));
  });

  cancel = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { reason } = parse(schemas.cancelBooking, req.body || {});
    res.json(bookingDto(await this.uc.cancelBooking.execute({ user: req.user, id, reason }), req.user));
  });

  extend = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { endAt } = parse(schemas.extendBooking, req.body);
    res.json(bookingDto(await this.uc.extendBooking.execute({ user: req.user, id, endAt }), req.user));
  });

  handover = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(bookingDto(await this.uc.handOverBooking.execute({ user: req.user, id }), req.user));
  });

  complete = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(bookingDto(await this.uc.completeBooking.execute({ user: req.user, id }), req.user));
  });

  review = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { rating, comment } = parse(schemas.review, req.body);
    res.status(201).json(await this.uc.createReview.execute({ user: req.user, id, rating, comment }));
  });

  releaseDeposit = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    res.json(bookingDto(await this.uc.manageDeposit.release({ user: req.user, id }), req.user));
  });

  captureDeposit = run(async (req, res) => {
    const { id } = parse(schemas.idParams, req.params);
    const { amount, reason } = parse(schemas.captureDeposit, req.body);
    res.json(bookingDto(await this.uc.manageDeposit.capture({ user: req.user, id, amount, reason }), req.user));
  });
}
module.exports = { BookingController };
