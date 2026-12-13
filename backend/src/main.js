// COMPOSITION ROOT: єдине місце, де зв'язуються всі шари.
const pino = require('pino');
const { loadConfig } = require('./config');
const { Database } = require('./infrastructure/db/Database');
const { LocalFileStorage } = require('./infrastructure/storage/LocalFileStorage');
const { EmailNotifier } = require('./infrastructure/notifications/EmailNotifier');
const { GoogleTokenVerifier } = require('./infrastructure/auth/GoogleTokenVerifier');
const { JwtTokenService } = require('./infrastructure/auth/JwtTokenService');

const { PgVehicleRepository } = require('./infrastructure/repositories/PgVehicleRepository');
const { PgVehicleModelRepository } = require('./infrastructure/repositories/PgVehicleModelRepository');
const { PgUserRepository } = require('./infrastructure/repositories/PgUserRepository');
const { PgCatalogRepository } = require('./infrastructure/repositories/PgCatalogRepository');
const { PgReferenceRepository } = require('./infrastructure/repositories/PgReferenceRepository');
const { PgLandlordRepository } = require('./infrastructure/repositories/PgLandlordRepository');
const { PgAdminRepository } = require('./infrastructure/repositories/PgAdminRepository');
const { PgBookingRepository } = require('./infrastructure/repositories/PgBookingRepository');

const { CheckHealth } = require('./application/use-cases/CheckHealth');
const { ListAvailableVehicles } = require('./application/use-cases/ListAvailableVehicles');
const { ListPopularModels } = require('./application/use-cases/ListPopularModels');
const { LoginWithGoogle } = require('./application/use-cases/LoginWithGoogle');
const { DevLogin, UpdateProfile, BecomeLandlord } = require('./application/use-cases/UserUseCases');
const { SearchCatalog, GetVehicleCard, ListStations, ListAccessories } = require('./application/use-cases/CatalogUseCases');
const { QuoteBooking } = require('./application/use-cases/QuoteBooking');
const { CreateBooking } = require('./application/use-cases/CreateBooking');
const lifecycle = require('./application/use-cases/BookingLifecycle');
const landlordUc = require('./application/use-cases/LandlordUseCases');
const { ModerationUseCases, UserAdminUseCases, AccessoryAdminUseCases } = require('./application/use-cases/AdminUseCases');
const { ReportTelemetry } = require('./application/use-cases/ReportTelemetry');

const { HealthController } = require('./interfaces/http/controllers/HealthController');
const { VehicleController } = require('./interfaces/http/controllers/VehicleController');
const { ModelController } = require('./interfaces/http/controllers/ModelController');
const { AuthController } = require('./interfaces/http/controllers/AuthController');
const { CatalogController } = require('./interfaces/http/controllers/CatalogController');
const { BookingController } = require('./interfaces/http/controllers/BookingController');
const { LandlordController } = require('./interfaces/http/controllers/LandlordController');
const { AdminController } = require('./interfaces/http/controllers/AdminController');
const { IotController } = require('./interfaces/http/controllers/IotController');
const { createApp } = require('./interfaces/http/createApp');

// Збирає весь застосунок. Використовується і сервером, і інтеграційними тестами.
function build(config, logger = pino({ level: 'silent' })) {
  const database = new Database(config.databaseUrl, { logger });
  const storage = new LocalFileStorage({ rootDir: config.uploadDir });

  const userRepository = new PgUserRepository({ database });
  const vehicleRepository = new PgVehicleRepository({ database });
  const vehicleModelRepository = new PgVehicleModelRepository({ database });
  const catalogRepository = new PgCatalogRepository({ database });
  const referenceRepository = new PgReferenceRepository({ database });
  const landlordRepository = new PgLandlordRepository({ database });
  const adminRepository = new PgAdminRepository({ database });
  const bookingRepository = new PgBookingRepository({ database });

  const tokenService = new JwtTokenService({ secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });
  const googleVerifier = new GoogleTokenVerifier({ clientId: config.googleClientId });
  const notifier = new EmailNotifier({ smtpUrl: config.smtpUrl, from: config.mailFrom, logger });

  const bookingUc = {
    createBooking: new CreateBooking({ bookingRepository, referenceRepository, notifier, config }),
    getBooking: new lifecycle.GetBooking({ bookingRepository }),
    listMyBookings: new lifecycle.ListMyBookings({ bookingRepository }),
    confirmBooking: new lifecycle.ConfirmBooking({ bookingRepository, notifier }),
    cancelBooking: new lifecycle.CancelBooking({ bookingRepository, notifier }),
    extendBooking: new lifecycle.ExtendBooking({ bookingRepository, config }),
    completeBooking: new lifecycle.CompleteBooking({ bookingRepository }),
    manageDeposit: new lifecycle.ManageDeposit({ bookingRepository }),
    createReview: new lifecycle.CreateReview({ bookingRepository }),
  };

  const landlordUseCases = {
    listMyVehicles: new landlordUc.ListMyVehicles({ landlordRepository }),
    getMyVehicle: new landlordUc.GetMyVehicle({ landlordRepository }),
    createVehicle: new landlordUc.CreateVehicle({ landlordRepository, config }),
    updateVehicle: new landlordUc.UpdateVehicle({ landlordRepository, config }),
    setVehicleStatus: new landlordUc.SetVehicleStatus({ landlordRepository, bookingRepository }),
    updateTariffs: new landlordUc.UpdateTariffs({ landlordRepository }),
    addVehiclePhotos: new landlordUc.AddVehiclePhotos({ landlordRepository, storage }),
    removeVehiclePhoto: new landlordUc.RemoveVehiclePhoto({ landlordRepository, storage }),
    addVehicleDocument: new landlordUc.AddVehicleDocument({ landlordRepository, storage }),
    manageStations: new landlordUc.ManageStations({ landlordRepository }),
    getCalendar: new landlordUc.GetCalendar({ landlordRepository }),
    getAnalytics: new landlordUc.GetAnalytics({ landlordRepository }),
  };

  const controllers = {
    authDeps: { tokenService, userRepository },
    iotApiKey: config.iotApiKey,
    uploadsPublicDir: storage.publicDir,
    health: new HealthController({ checkHealth: new CheckHealth({ database }) }),
    vehicle: new VehicleController({ listAvailableVehicles: new ListAvailableVehicles({ vehicleRepository }) }),
    model: new ModelController({ listPopularModels: new ListPopularModels({ vehicleModelRepository }) }),
    auth: new AuthController({
      loginWithGoogle: new LoginWithGoogle({ googleVerifier, userRepository, tokenService }),
      devLogin: new DevLogin({ userRepository, tokenService, enabled: config.devAuth }),
      updateProfile: new UpdateProfile({ userRepository }),
      becomeLandlord: new BecomeLandlord({ userRepository }),
    }),
    catalog: new CatalogController({
      searchCatalog: new SearchCatalog({ catalogRepository }),
      getVehicleCard: new GetVehicleCard({ catalogRepository }),
      listStations: new ListStations({ referenceRepository }),
      listAccessories: new ListAccessories({ referenceRepository }),
      quoteBooking: new QuoteBooking({ bookingRepository, referenceRepository, config }),
    }),
    booking: new BookingController(bookingUc),
    landlord: new LandlordController(landlordUseCases),
    admin: new AdminController({
      moderation: new ModerationUseCases({ adminRepository }),
      userAdmin: new UserAdminUseCases({ userRepository }),
      accessoryAdmin: new AccessoryAdminUseCases({ referenceRepository }),
      storage,
    }),
    iot: new IotController({ reportTelemetry: new ReportTelemetry({ landlordRepository }) }),
  };

  const app = createApp({ controllers, config, logger });
  const expirePending = new lifecycle.ExpirePendingBookings({ bookingRepository });
  return { app, database, expirePending };
}

async function start() {
  const config = loadConfig();
  const logger = pino({
    level: process.env.LOG_LEVEL || (config.isProd ? 'info' : 'debug'),
    redact: ['req.headers.authorization', 'req.headers.cookie', 'req.headers["x-device-key"]'],
  });
  const { app, database, expirePending } = build(config, logger);

  await database.ping(); // падаємо одразу, якщо БД недоступна
  if (config.devAuth) logger.warn('DEV_AUTH увімкнено: POST /api/auth/dev-login дозволяє вхід без пароля. Лише для розробки!');

  const server = app.listen(config.port, () => logger.info(`Backend running on port ${config.port}`));

  // Фонове завдання: скасування прострочених заявок
  const timer = setInterval(() => {
    expirePending.execute().then(
      (n) => n && logger.info({ cancelled: n }, 'прострочені заявки скасовано'),
      (err) => logger.error({ err }, 'помилка фонового завдання')
    );
  }, config.expireJobIntervalMs);
  timer.unref();

  const shutdown = () => {
    clearInterval(timer);
    server.close(async () => {
      await database.close();
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 10_000).unref();
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

module.exports = { build, start };
