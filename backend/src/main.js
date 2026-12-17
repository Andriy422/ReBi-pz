// COMPOSITION ROOT: єдине місце, де зв'язуються всі шари.
const { rentalServices } = require('./rentalServices');
const { UpdateProfile, BecomeLandlord } = require('./application/use-cases/UserUseCases');
const { Database } = require('./infrastructure/db/Database');
const { PgVehicleRepository } = require('./infrastructure/repositories/PgVehicleRepository');
const { PgVehicleModelRepository } = require('./infrastructure/repositories/PgVehicleModelRepository');
const { PgCatalogRepository } = require('./infrastructure/repositories/PgCatalogRepository');
const { ListAvailableVehicles } = require('./application/use-cases/ListAvailableVehicles');
const { ListPopularModels } = require('./application/use-cases/ListPopularModels');
const { ListCatalog } = require('./application/use-cases/ListCatalog');
const { GetCatalogItem } = require('./application/use-cases/GetCatalogItem');
const { CheckHealth } = require('./application/use-cases/CheckHealth');
const { VehicleController } = require('./interfaces/http/controllers/VehicleController');
const { ModelController } = require('./interfaces/http/controllers/ModelController');
const { CatalogController } = require('./interfaces/http/controllers/CatalogController');
const { HealthController } = require('./interfaces/http/controllers/HealthController');
const { createApp } = require('./interfaces/http/createApp');

const { GoogleTokenVerifier } = require('./infrastructure/auth/GoogleTokenVerifier');
const { JwtTokenService } = require('./infrastructure/auth/JwtTokenService');
const { PgUserRepository } = require('./infrastructure/repositories/PgUserRepository');
const { LoginWithGoogle } = require('./application/use-cases/LoginWithGoogle');
const { AuthController } = require('./interfaces/http/controllers/AuthController');
const { authenticate } = require('./interfaces/http/middleware/auth');

function build(
  config,
  { googleVerifier = new GoogleTokenVerifier({ clientId: config.googleClientId }), userRepository } = {},
) {
  const database = new Database(config.supabase ?? config.databaseUrl);
  userRepository ??= new PgUserRepository({ database });
  const tokenService = new JwtTokenService({ secret: config.jwtSecret, expiresIn: config.jwtExpiresIn });
  const loginWithGoogle = new LoginWithGoogle({ googleVerifier, userRepository, tokenService });
  const vehicleRepository = new PgVehicleRepository({ database });
  const vehicleModelRepository = new PgVehicleModelRepository({ database });
  const catalogRepository = new PgCatalogRepository({ database });

  const listAvailableVehicles = new ListAvailableVehicles({ vehicleRepository });
  const listPopularModels = new ListPopularModels({ vehicleModelRepository });
  const listCatalog = new ListCatalog({ catalogRepository });
  const getCatalogItem = new GetCatalogItem({ catalogRepository });
  const checkHealth = new CheckHealth({ database });

  const services = rentalServices(database, config, userRepository);
  const updateProfile = new UpdateProfile({ userRepository });
  const becomeLandlord = new BecomeLandlord({ userRepository });
  const app = createApp({
    frontendDir: config.frontendDir,
    catalogRepository,
    services,
    authController: new AuthController({
      updateProfile,
      becomeLandlord,
      loginWithGoogle,
      clientId: config.googleClientId,
      secure: config.isProd,
    }),
    authenticateUser: authenticate({ tokenService, userRepository }),
    vehicleController: new VehicleController({ listAvailableVehicles }),
    modelController: new ModelController({ listPopularModels }),
    catalogController: new CatalogController({ listCatalog, getCatalogItem }),
    healthController: new HealthController({ checkHealth }),
  });

  return { app, database, remind: services.remind, expirePending: services.expirePending };
}

module.exports = { build };
