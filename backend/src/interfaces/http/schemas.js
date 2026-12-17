// INTERFACES: валідація вхідних даних (zod).
const { z } = require('zod');
const { badRequest } = require('../../domain/errors');

function parse(schema, data) {
  const r = schema.safeParse(data);
  if (!r.success) {
    throw badRequest('Некоректні дані', r.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message })));
  }
  return r.data;
}

const id = z.coerce.number().int().positive();
const iso = z.string().datetime({ offset: true });
const bool = z.enum(['true', 'false']).transform((v) => v === 'true');
const text = (max) => z.string().trim().min(1).max(max);
const address = text(255).min(5).regex(/\p{L}{3}/u, 'Вкажіть назву вулиці').regex(/\d/, 'Вкажіть номер будинку');
const price = z.number().positive().max(1_000_000);

const pagination = { page: z.coerce.number().int().min(1).default(1), limit: z.coerce.number().int().min(1).max(50).default(12) };

const phone = z.string().trim().regex(/^\+?[0-9]{9,15}$/, 'Телефон у форматі +380XXXXXXXXX');

const district = z.enum(['halytskyi', 'zaliznychnyi', 'lychakivskyi', 'sykhivskyi', 'frankivskyi', 'shevchenkivskyi']).optional();

const schemas = {
  id,
  idParams: z.object({ id }),
  vehiclePhotoParams: z.object({ id, photoId: id }),

  article: z.object({slug:text(100).regex(/^[a-z0-9-]+$/), title:text(160), excerpt:text(400), body:z.array(text(8000)).min(1).max(60), visible:z.boolean()}),
  closeAccount: z.object({email:z.string().email()}),
  message: z.object({ body: text(1500), clientId: z.string().uuid().optional() }),
  messagePage: z.object({ before: id.optional() }),
  readMessages: z.object({ ids: z.array(id).min(1).max(100) }),
  favorite: z.object({ selected: z.boolean() }),
  googleLogin: z.object({ idToken: z.string().min(10).max(8192), session: z.literal('cookie').optional() }),
  devLogin: z.object({
    email: z.string().email(),
    fullName: z.string().trim().max(150).optional(),
    role: z.enum(['tenant', 'landlord', 'admin']).default('tenant'),
  }),
  updateProfile: z
    .object({ fullName: text(150).optional(), phone: phone.nullable().optional(), emailNotifications: z.boolean().optional(), preferredLang: z.enum(['uk', 'en']).optional() })
    .strict(),

  catalogQuery: z
    .object({
      type: z.enum(['ebike', 'emoped']).optional(),
      range: z.enum(['lt40', '40-70', '70plus']).optional(),
      minSpeed: z.coerce.number().int().positive().optional(),
      maxSpeed: z.coerce.number().int().positive().optional(),
      minPayload: z.coerce.number().int().positive().optional(),
      batteryType: z.enum(['removable', 'non_removable']).optional(),
      luggageRack: bool.optional(),
      childSeat: bool.optional(),
      secondBattery: bool.optional(),
      maxPriceDay: z.coerce.number().positive().optional(),
      maxPriceWeek: z.coerce.number().positive().optional(),
      stationId: id.optional(),
      from: iso.optional(),
      to: iso.optional(),
      sort: z.enum(['price_asc', 'price_desc', 'range_desc', 'newest']).default('newest'),
      lang: z.enum(['uk', 'en']).default('uk'),
      ...pagination,
    })
    .refine((q) => (q.from === undefined) === (q.to === undefined), { message: 'Вкажіть обидві дати: from і to' })
    .refine((q) => !q.from || new Date(q.to) > new Date(q.from), { message: 'to має бути пізніше за from' }),
  langQuery: z.object({ lang: z.enum(['uk', 'en']).default('uk') }),
  popularQuery: z.object({ limit: z.coerce.number().int().min(1).max(50).default(6) }),
  stationsQuery: z.object({ city: z.string().trim().max(100).optional() }),

  quote: z.object({
    vehicleId: id,
    rentalType: z.enum(['hourly', 'daily', 'long_term']),
    startAt: iso,
    endAt: iso,
    accessories: z.array(z.object({ accessoryId: id, quantity: z.number().int().min(1).max(5).default(1) })).max(10).default([]),
  }),
  createBooking: z.object({
    vehicleId: id,
    rentalType: z.enum(['hourly', 'daily', 'long_term']),
    startAt: iso,
    endAt: iso,
    pickupStationId: id.optional(),
    returnStationId: id.optional(),
    accessories: z.array(z.object({ accessoryId: id, quantity: z.number().int().min(1).max(5).default(1) })).max(10).default([]),
    acceptsDriverRequirements: z.boolean(),
  }),
  extendBooking: z.object({ endAt: iso }),
  cancelBooking: z.object({ reason: z.string().trim().max(500).optional() }),
  review: z.object({ rating: z.number().int().min(1).max(5), comment: z.string().trim().max(2000).optional() }),
  captureDeposit: z.object({ amount: z.number().positive().max(1_000_000), reason: text(1000) }),
  myBookingsQuery: z.object({
    group: z.enum(['open','history','all']).default('all'),
    status: z.enum(['pending', 'active', 'completed', 'cancelled']).optional(),
    ...pagination,
  }),

  vehicleStatus: z.object({ status: z.enum(['free', 'maintenance', 'retired']) }),
  tariffs: z
    .object({
      priceHour: price.nullable().optional(),
      priceDay: price.nullable().optional(),
      priceWeek: price.nullable().optional(),
      priceMonth: price.nullable().optional(),
      depositAmount: z.number().min(0).max(1_000_000).default(0),
    })
    .strict()
    .refine((t) => [t.priceHour, t.priceDay, t.priceWeek, t.priceMonth].some((p) => p), { message: 'Вкажіть хоча б один тариф' }),
  docType: z.object({ docType: z.enum(['registration', 'purchase_receipt', 'other']) }),

  station: z.object({
    district,
    name: text(150),
    address: address.optional(),
    city: text(100).optional(),
    latitude: z.number().min(49.74).max(49.95),
    longitude: z.number().min(23.85).max(24.2),
    workingHours: z.record(z.any()).optional(),
  }).transform((s) => ({
    ...s,
    address: s.address ?? [s.latitude, s.longitude].map((n) => n.toFixed(5)).join(', '),
  })),
  stationUpdate: z
    .object({
      district,
      name: text(150).optional(),
      address: address.optional(),
      city: text(100).optional(),
      latitude: z.number().min(49.74).max(49.95).optional(),
      longitude: z.number().min(23.85).max(24.2).optional(),
      workingHours: z.record(z.any()).optional(),
      isActive: z.boolean().optional(),
    })
    .strict(),
  calendarQuery: z.object({ from: iso, to: iso, vehicleId: id.optional() }),
  analyticsQuery: z.object({ from: iso.optional(), to: iso.optional() }),

  moderationQueueQuery: z.object({ ...pagination }),
  reason: z.object({ reason: text(1000) }),
  rejectVehicle: z.object({ comment: text(1000) }),
  usersQuery: z.object({
    search: z.string().trim().max(100).optional(),
    role: z.enum(['tenant', 'landlord', 'admin']).optional(),
    blacklisted: bool.optional(),
    ...pagination,
  }),
  blacklist: z.object({ blocked: z.boolean(), reason: text(1000) }),
  accessoryCreate: z.object({
    code: z.string().trim().regex(/^[a-z0-9_]{2,50}$/, 'Лише a-z, 0-9, _'),
    nameUa: text(150),
    nameEn: text(150),
    basePrice: z.number().min(0).max(100000),
    priceType: z.enum(['per_booking', 'per_day']).default('per_booking'),
  }),
  accessoryUpdate: z
    .object({
      nameUa: text(150).optional(),
      nameEn: text(150).optional(),
      basePrice: z.number().min(0).max(100000).optional(),
      priceType: z.enum(['per_booking', 'per_day']).optional(),
      isActive: z.boolean().optional(),
    })
    .strict(),
  telemetry: z.object({
    gpsDeviceId: text(100),
    batteryLevelPct: z.number().int().min(0).max(100).optional(),
    latitude: z.number().min(-90).max(90).optional(),
    longitude: z.number().min(-180).max(180).optional(),
    recordedAt: iso.optional(),
  }),
};

const options = z.object({
  rangeKm: z.number().int().min(1).max(500),
  maxSpeedKmh: z.number().int().min(1).max(120),
  maxPayloadKg: z.number().int().min(1).max(500),
  vehicleWeightKg: z.number().min(1).max(300).optional(),
  powerWatts: z.number().int().min(1).max(20000),
  batteryCapacityAh: z.number().positive().max(1000).optional(),
  batteryCapacityWh: z.number().positive().max(100000).optional(),
  batteryType: z.enum(['removable', 'non_removable']),
  hasLuggageRack: z.boolean().optional(),
  hasChildSeat: z.boolean().optional(),
  hasSecondBattery: z.boolean().optional(),
});

const vehicleBase = z.object({
  type: z.enum(['ebike', 'emoped']),
  brand: text(100),
  model: text(100),
  year: z.number().int().min(2000).max(2100).optional(),
  titleUa: z.string().trim().max(200).optional(),
  titleEn: z.string().trim().max(200).optional(),
  descriptionUa: z.string().trim().max(5000).optional(),
  descriptionEn: z.string().trim().max(5000).optional(),
  currentStationId: id.optional(),
  minDriverAge: z.number().int().min(12).max(21).optional(),
  requiresLicense: z.boolean().optional(),
  gpsDeviceId: text(100).optional(),
});

schemas.vehicleCreate = vehicleBase.extend({ options, tariffs: schemas.tariffs }).strict();
schemas.vehicleUpdate = vehicleBase
  .partial()
  .extend({ options: options.partial().optional(), tariffs: schemas.tariffs.optional() })
  .strict();

module.exports = { parse, schemas };
