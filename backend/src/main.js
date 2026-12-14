// COMPOSITION ROOT: єдине місце, де зв'язуються всі шари.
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

const database = new Database(process.env.DATABASE_URL);
const vehicleRepository = new PgVehicleRepository({ database });
const vehicleModelRepository = new PgVehicleModelRepository({ database });
const catalogRepository = new PgCatalogRepository({ database });

const listAvailableVehicles = new ListAvailableVehicles({ vehicleRepository });
const listPopularModels = new ListPopularModels({ vehicleModelRepository });
const listCatalog = new ListCatalog({ catalogRepository });
const getCatalogItem = new GetCatalogItem({ catalogRepository });
const checkHealth = new CheckHealth({ database });

const app = createApp({
  vehicleController: new VehicleController({ listAvailableVehicles }),
  modelController: new ModelController({ listPopularModels }),
  catalogController: new CatalogController({ listCatalog, getCatalogItem }),
  healthController: new HealthController({ checkHealth }),
});

const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => console.log(`Backend running on port ${PORT}`));

const shutdown = () => server.close(async () => { await database.close(); process.exit(0); });
process.on('SIGTERM', shutdown);
process.on('SIGINT', shutdown);
