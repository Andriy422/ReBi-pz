const { EmailNotifier } = require('./infrastructure/notifications/EmailNotifier');
const { sendReminders } = require('./infrastructure/notifications/reminders');
const { PgBookingRepository } = require('./infrastructure/repositories/PgBookingRepository');
const { PgReferenceRepository } = require('./infrastructure/repositories/PgReferenceRepository');
const { PgLandlordRepository } = require('./infrastructure/repositories/PgLandlordRepository');
const { PgAdminRepository } = require('./infrastructure/repositories/PgAdminRepository');
const { SupabasePhotoStorage } = require('./infrastructure/storage/SupabasePhotoStorage');
const { LocalFileStorage } = require('./infrastructure/storage/LocalFileStorage');
const { BookingController } = require('./interfaces/http/controllers/BookingController');
const { LandlordController } = require('./interfaces/http/controllers/LandlordController');
const { AdminController } = require('./interfaces/http/controllers/AdminController');
const { QuoteBooking } = require('./application/use-cases/QuoteBooking');
const { CreateBooking } = require('./application/use-cases/CreateBooking');
const lifecycle = require('./application/use-cases/BookingLifecycle');
const fleet = require('./application/use-cases/LandlordUseCases');
const { ModerationUseCases, UserAdminUseCases } = require('./application/use-cases/AdminUseCases');

function rentalServices(database, config, userRepository) {
  const storage = config.supabase
    ? new SupabasePhotoStorage({ rootDir: config.uploadDir, user: config.supabase.user, key: config.storageKey })
    : config.uploadDir && new LocalFileStorage({ rootDir: config.uploadDir });
  const referenceRepository = new PgReferenceRepository({ database });
  const bookingRepository = new PgBookingRepository({ database });
  const landlordRepository = new PgLandlordRepository({ database });
  const adminRepository = new PgAdminRepository({ database });
  const notifier = new EmailNotifier({ smtpUrl: config.smtpUrl, from: config.mailFrom, logger: console });
  const deps = { notifier, config, storage, referenceRepository, bookingRepository, landlordRepository };
  return {
    storage,
    referenceRepository,
    bookingRepository,
    database,
    remind: () => sendReminders(database, notifier),
    expirePending: new lifecycle.ExpirePendingBookings(deps),
    quote: new QuoteBooking(deps),
    bookings: new BookingController({
      createBooking: new CreateBooking(deps),
      getBooking: new lifecycle.GetBooking(deps),
      listMyBookings: new lifecycle.ListMyBookings(deps),
      confirmBooking: new lifecycle.ConfirmBooking(deps),
      cancelBooking: new lifecycle.CancelBooking(deps),
      handOverBooking: new lifecycle.HandOverBooking(deps),
      completeBooking: new lifecycle.CompleteBooking(deps),
      extendBooking: new lifecycle.ExtendBooking(deps),
    }),
    fleet: new LandlordController({
      listMyVehicles: new fleet.ListMyVehicles(deps),
      getMyVehicle: new fleet.GetMyVehicle(deps),
      createVehicle: new fleet.CreateVehicle(deps),
      updateVehicle: new fleet.UpdateVehicle(deps),
      setVehicleStatus: new fleet.SetVehicleStatus(deps),
      updateTariffs: new fleet.UpdateTariffs(deps),
      addVehiclePhotos: new fleet.AddVehiclePhotos(deps),
      addVehicleDocument: new fleet.AddVehicleDocument(deps),
      manageStations: new fleet.ManageStations(deps),
      getCalendar: new fleet.GetCalendar(deps),
      getAnalytics: new fleet.GetAnalytics(deps),
    }),
    admin: new AdminController({
      storage,
      moderation: new ModerationUseCases({ adminRepository }),
      userAdmin: new UserAdminUseCases({ userRepository }),
    }),
  };
}
module.exports = { rentalServices };
