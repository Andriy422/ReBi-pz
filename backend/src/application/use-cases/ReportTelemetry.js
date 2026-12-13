// APPLICATION: прийом телеметрії від GPS/IoT-пристроїв.
const { notFound } = require('../../domain/errors');

class ReportTelemetry {
  constructor({ landlordRepository }) {
    this.landlordRepository = landlordRepository;
  }

  async execute({ gpsDeviceId, batteryLevelPct, latitude, longitude, recordedAt }) {
    const ok = await this.landlordRepository.reportTelemetry({
      gpsDeviceId,
      batteryLevelPct,
      latitude,
      longitude,
      recordedAt: recordedAt ? new Date(recordedAt) : new Date(),
    });
    if (!ok) throw notFound('Пристрій не привʼязаний до транспорту');
  }
}
module.exports = { ReportTelemetry };
