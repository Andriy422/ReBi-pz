// INTERFACES: перетворення внутрішніх даних у відповіді API (без чутливих полів).
const pickTitle = (r, lang) => {
  const t = lang === 'en' ? r.titleEn || r.titleUa : r.titleUa || r.titleEn;
  return t || `${r.brand} ${r.model}`;
};

function catalogItemDto(r, lang = 'uk') {
  return {
    id: r.id,
    type: r.type,
    brand: r.brand,
    model: r.model,
    year: r.year,
    title: pickTitle(r, lang),
    coverUrl: r.coverUrl,
    rangeKm: r.rangeKm,
    maxSpeedKmh: r.maxSpeedKmh,
    maxPayloadKg: r.maxPayloadKg,
    powerWatts: r.powerWatts,
    batteryType: r.batteryType,
    options: { luggageRack: r.hasLuggageRack, childSeat: r.hasChildSeat, secondBattery: r.hasSecondBattery },
    prices: { hour: r.priceHour, day: r.priceDay, week: r.priceWeek, month: r.priceMonth },
    deposit: r.depositAmount,
    currency: r.currency,
    driver: { minAge: r.minDriverAge, requiresLicense: r.requiresLicense },
    station: r.stationId ? { id: r.stationId, name: r.stationName, address: r.stationAddress, lat: r.stationLat, lng: r.stationLng } : null,
    landlordRating: { value: r.ratingAsLandlord, count: r.reviewsCountAsLandlord },
  };
}

function vehicleCardDto(r, lang = 'uk') {
  return {
    ...catalogItemDto(r, lang),
    description: (lang === 'en' ? r.descriptionEn || r.descriptionUa : r.descriptionUa || r.descriptionEn) || null,
    vehicleWeightKg: r.vehicleWeightKg,
    batteryCapacityAh: r.batteryCapacityAh,
    batteryCapacityWh: r.batteryCapacityWh,
    ownerFirstName: r.ownerName ? r.ownerName.split(' ')[0] : null,
    photos: r.photos.map((p) => ({ id: p.id, url: p.url, isCover: p.isCover, is360: p.is360 })),
    busyPeriods: r.busyPeriods,
  };
}

function bookingDto(b, viewer) {
  const isTenant = viewer.id === b.tenantId;
  const isLandlord = viewer.id === b.landlordId;
  const contactsVisible = ['active', 'completed'].includes(b.status);
  const party = (prefix, idKey) => ({
    id: b[idKey],
    fullName: b[`${prefix}Name`],
    phone: contactsVisible ? b[`${prefix}Phone`] : null,
  });
  const deposit = b.deposit && {
    amount: b.deposit.amount,
    capturedAmount: b.deposit.capturedAmount,
    status: b.deposit.status,
    capturedAt: b.deposit.capturedAt,
    captureReason: b.deposit.captureReason,
    releasedAt: b.deposit.releasedAt,
  };
  return {
    id: b.id,
    status: b.status,
    messages: b.messages,
    myRole: isTenant ? 'tenant' : isLandlord ? 'landlord' : 'admin',
    rentalType: b.rentalType,
    vehicle: { id: b.vehicleId, type: b.vehicleType, brand: b.brand, model: b.model, title: pickTitle(b, 'uk') },
    startAt: b.startAt,
    endAt: b.endAt,
    handedOverAt: b.handedOverAt,
    returnedAt: b.returnedAt,
    expiresAt: b.status === 'pending' ? b.expiresAt : null,
    pickupStation: { id: b.pickupStationId, name: b.pickupName, address: b.pickupAddress, lat: b.pickupLat, lng: b.pickupLng },
    returnStation: { id: b.returnStationId, name: b.returnName, address: b.returnAddress, lat: b.returnLat, lng: b.returnLng },
    amounts: {
      rental: b.rentalAmount,
      accessories: b.accessoriesAmount,
      total: b.totalAmount,
      deposit: b.depositAmount,
      currency: b.currency,
    },
    accessories: b.accessories.map((a) => ({ id: a.accessoryId, code: a.code, nameUa: a.nameUa, nameEn: a.nameEn, quantity: a.quantity, totalPrice: a.totalPrice })),
    deposit,
    tenant: party('tenant', 'tenantId'),
    landlord: party('landlord', 'landlordId'),
    cancel: b.status === 'cancelled' ? { reason: b.cancelReason, cancelledBy: b.cancelledBy, cancelledAt: b.cancelledAt } : null,

    createdAt: b.createdAt,
  };
}

const userDto = (u) => ({ id: u.id, email: u.email, fullName: u.fullName, phone: u.phone, emailNotifications: u.emailNotifications, avatarUrl: u.avatarUrl, role: u.role, preferredLang: u.preferredLang });

module.exports = { catalogItemDto, vehicleCardDto, bookingDto, userDto, pickTitle };
