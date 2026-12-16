// APPLICATION: кабінет орендодавця.
const { badRequest, notFound, conflict } = require('../../domain/errors');
const { minDriverAgeFor, requiresLicense } = require('../../domain/rules');
const { sniffFileType } = require('../../infrastructure/storage/fileType');

const IMAGE_MIMES = ['image/jpeg', 'image/png', 'image/webp'];
const DOC_MIMES = [...IMAGE_MIMES, 'application/pdf'];

class CreateVehicle {
  constructor({ landlordRepository, config }) {
    Object.assign(this, { landlordRepository, config });
  }

  async execute({ user, input }) {
    const { options, tariffs, ...vehicle } = input;
    if (vehicle.currentStationId && !(await this.landlordRepository.stationUsable(vehicle.currentStationId, user.id))) {
      throw badRequest('Станція недоступна: оберіть свою активну станцію');
    }
    const baseAge = minDriverAgeFor(vehicle.type);
    // Орендодавець може лише підвищити вимоги, але не знизити нижче мінімуму
    vehicle.minDriverAge = Math.max(baseAge, vehicle.minDriverAge ?? baseAge);
    vehicle.requiresLicense = Boolean(vehicle.requiresLicense) || requiresLicense(options.powerWatts, this.config.licensePowerThresholdW);

    const id = await this.landlordRepository.createVehicle(user.id, { vehicle, options, tariffs });
    return this.landlordRepository.getOwnedFull(user.id, id);
  }
}

class UpdateVehicle {
  constructor({ landlordRepository, config }) {
    Object.assign(this, { landlordRepository, config });
  }

  async execute({ user, id, input }) {
    const current = await this.landlordRepository.getOwnedFull(user.id, id);
    if (!current) throw notFound('Транспорт не знайдено');
    const { options = {}, tariffs, ...vehicle } = input;

    if (vehicle.currentStationId && !(await this.landlordRepository.stationUsable(vehicle.currentStationId, user.id))) {
      throw badRequest('Станція недоступна: оберіть свою активну станцію');
    }

    // Перерахунок вимог до водія, якщо змінився тип або потужність
    const type = vehicle.type ?? current.type;
    const power = options.powerWatts ?? current.powerWatts;
    if (vehicle.type !== undefined || vehicle.minDriverAge !== undefined) {
      vehicle.minDriverAge = Math.max(minDriverAgeFor(type), vehicle.minDriverAge ?? current.minDriverAge);
    }
    if (options.powerWatts !== undefined || vehicle.requiresLicense !== undefined) {
      vehicle.requiresLicense = Boolean(vehicle.requiresLicense ?? current.requiresLicense) || requiresLicense(power, this.config.licensePowerThresholdW);
    }

    const sentToModeration = await this.landlordRepository.updateVehicle(user.id, id, { vehicle, options, tariffs });
    const full = await this.landlordRepository.getOwnedFull(user.id, id);
    return { vehicle: full, sentToModeration };
  }
}

class ListMyVehicles {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  execute({ user }) {
    return this.landlordRepository.listVehicles(user.id);
  }
}

class GetMyVehicle {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  async execute({ user, id }) {
    const v = await this.landlordRepository.getOwnedFull(user.id, id);
    if (!v) throw notFound('Транспорт не знайдено');
    return v;
  }
}

class SetVehicleStatus {
  constructor({ landlordRepository, bookingRepository }) {
    Object.assign(this, { landlordRepository, bookingRepository });
  }

  async execute({ user, id, status }) {
    if (status !== 'free' && (await this.bookingRepository.hasOpenBookings(id))) {
      throw conflict('Є активні або майбутні бронювання: спочатку скасуйте їх');
    }
    if (!(await this.landlordRepository.setStatus(user.id, id, status))) throw notFound('Транспорт не знайдено');
    return { id, status };
  }
}

class UpdateTariffs {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  async execute({ user, id, tariffs }) {
    await this.landlordRepository.updateTariffs(user.id, id, tariffs);
    return tariffs;
  }
}

class AddVehiclePhotos {
  constructor({ landlordRepository, storage }) {
    Object.assign(this, { landlordRepository, storage });
  }

  async execute({ user, id, files, frames }) {
    if (!files || files.length === 0) throw badRequest('Додайте хоча б одне фото (поле "photos")');
    if (!(await this.landlordRepository.getOwnedFull(user.id, id))) throw notFound('Транспорт не знайдено');

    const checked = files.map((f) => {
      const type = sniffFileType(f.buffer);
      if (!type || !IMAGE_MIMES.includes(type.mime)) throw badRequest('Дозволені лише зображення JPEG, PNG або WebP');
      return { buffer: f.buffer, ext: type.ext };
    });
    const urls = [];
    try {
      for (const f of checked) urls.push(await this.storage.savePublic(f.buffer, f.ext));
      return await this.landlordRepository.addPhotos(user.id, id, urls, frames);
    } catch (err) {
      const cleanup = await Promise.allSettled(urls.map((u) => this.storage.removePublic(u)));
      if (cleanup.some(r => r.status === 'rejected')) console.warn('Photo cleanup incomplete');
      throw err;
    }
  }
}

class RemoveVehiclePhoto {
  constructor({ landlordRepository, storage }) {
    Object.assign(this, { landlordRepository, storage });
  }

  async execute({ user, id, photoId }) {
    const url = await this.landlordRepository.deletePhoto(user.id, id, photoId);
    await this.storage.removePublic(url);
  }
}

class AddVehicleDocument {
  constructor({ landlordRepository, storage }) {
    Object.assign(this, { landlordRepository, storage });
  }

  async execute({ user, id, docType, file }) {
    if (!file) throw badRequest('Додайте файл (поле "file")');
    if (!(await this.landlordRepository.getOwnedFull(user.id, id))) throw notFound('Транспорт не знайдено');
    const type = sniffFileType(file.buffer);
    if (!type || !DOC_MIMES.includes(type.mime)) throw badRequest('Дозволені PDF, JPEG, PNG або WebP');
    const storageKey = await this.storage.savePrivate(file.buffer, type.ext);
    return this.landlordRepository.addDocument(user.id, id, {
      docType,
      storageKey,
      originalName: (file.originalname || '').slice(0, 255) || null,
      mimeType: type.mime,
    });
  }
}

class ManageStations {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  list({ user }) {
    return this.landlordRepository.listStations(user.id);
  }

  create({ user, input }) {
    return this.landlordRepository.createStation(user.id, input);
  }

  async update({ user, id, input }) {
    const s = await this.landlordRepository.updateStation(user.id, id, input);
    if (!s) throw notFound('Станцію не знайдено');
    return s;
  }
}

class GetCalendar {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  execute({ user, from, to, vehicleId }) {
    return this.landlordRepository.calendar(user.id, { from, to, vehicleId });
  }
}

class GetAnalytics {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  execute({ user, from, to }) {
    return this.landlordRepository.analytics(user.id, { from, to });
  }
}

module.exports = {
  CreateVehicle, UpdateVehicle, ListMyVehicles, GetMyVehicle, SetVehicleStatus, UpdateTariffs,
  AddVehiclePhotos, RemoveVehiclePhoto, AddVehicleDocument, ManageStations, GetCalendar, GetAnalytics,
};
