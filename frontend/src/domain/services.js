export const services = [
  {
    path: '/orenda-elektrovelosypediv-lviv',
    type: 'bike',
    cover: '/bike.png',
    label: ['Електровелосипеди', 'E-bikes'],
    title: ['Оренда електровелосипедів у Львові', 'E-bike rental in Lviv'],
    intro: [
      'Для поїздок Львовом порівняйте запас ходу, вагу велосипеда й місце видачі. Якщо вдома немає ліфта, перевірте, чи можна зняти акумулятор для заряджання.',
      'Compare range, weight and pickup location. If you live upstairs, check whether you can remove the battery for charging.',
    ],
    faq: [
      [
        'Як вибрати запас ходу?',
        'How much range do I need?',
        'Додайте дорогу до місця повернення та залиште резерв для підйомів.',
        'Include the return trip and allow for hills.',
      ],
      [
        'Де шукати велосипед з багажником?',
        'How do I find a bike with a rack?',
        'Виберіть багажник у фільтрі додаткових опцій каталогу.',
        'Select the rack option in catalog filters.',
      ],
    ],
  },
  {
    path: '/orenda-elektromopediv-lviv',
    type: 'moped',
    cover: '/moped.png',
    label: ['Електромопеди', 'E-mopeds'],
    title: ['Оренда електромопедів у Львові', 'Electric moped rental in Lviv'],
    intro: [
      'Плануєте кілька зупинок у різних районах Львова? Зіставте маршрут із запасом ходу електромопеда. Перед вибором часу перевірте вимоги до водія та місце отримання.',
      'Compare your route across Lviv with the moped range. Check driver requirements and pickup before selecting a time.',
    ],
    faq: [
      [
        'Чи потрібне посвідчення?',
        'Do I need a licence?',
        'Перевірте вимоги конкретної моделі в оголошенні та уточніть перелік документів до поїздки.',
        'Check the listing and confirm the documents required before riding.',
      ],
      [
        'Чи є погодинна оренда?',
        'Can I rent by the hour?',
        'Шукайте моделі з ціною за годину й перевірте доступний час у формі бронювання.',
        'Look for hourly rates and check times in the booking form.',
      ],
    ],
  },
  {
    path: '/orenda-dlya-kurieriv',
    long: true,
    cover: '/work.png',
    label: ['Для кур’єрів', 'For couriers'],
    title: ['Оренда електротранспорту для кур’єрів у Львові', 'Electric rentals for couriers in Lviv'],
    intro: [
      'Для регулярних змін порівняйте оголошення з тижневими або місячними тарифами. Врахуйте вагу сумки з вантажем і час на заряджання між змінами.',
      'Compare weekly and monthly listings for regular shifts. Allow for cargo weight and time to charge between shifts.',
    ],
    faq: [
      [
        'Чи можна працювати з доставкою?',
        'Is delivery use allowed?',
        'До бронювання погодьте з власником використання для доставки та кріплення сумки.',
        'Confirm delivery use and bag mounting with the owner before booking.',
      ],
      [
        'Як знайти запасну батарею?',
        'How do I find a spare battery?',
        'У каталозі виберіть опцію другого акумулятора й уточніть комплектацію під час видачі.',
        'Use the second battery filter and check the equipment at pickup.',
      ],
    ],
  },
  {
    path: '/dovhostrokova-orenda',
    long: true,
    cover: '/terms.png',
    label: ['Довгострокова оренда', 'Long-term rental'],
    title: ['Довгострокова оренда електротранспорту у Львові', 'Long-term rentals in Lviv'],
    intro: [
      'Оберіть велосипед або мопед на тиждень чи місяць. Для щоденних поїздок перевірте, де зберігатимете транспорт уночі та як заряджатимете батарею.',
      'Choose a bike or moped for a week or month. Plan overnight storage and charging for daily trips.',
    ],
    faq: [
      [
        'Як порівняти вартість?',
        'How do I compare costs?',
        'Вкажіть однакову тривалість у формах бронювання і звірте підсумкові суми.',
        'Enter the same duration and compare booking totals.',
      ],
      [
        'Як перевірити весь період?',
        'How do I check the entire period?',
        'У картці моделі виберіть початок і тривалість оренди. Вільний перший день ще не означає доступності на місяць.',
        'Choose the start and duration. Availability on day one does not guarantee a full month.',
      ],
    ],
  },
  {
    path: '/zdaty-v-orendu',
    owner: true,
    cover: '/owner.png',
    label: ['Здати в оренду', 'List a vehicle'],
    title: ['Як здати електровелосипед або електромопед в оренду у Львові', 'List your e-bike or moped in Lviv'],
    intro: [
      'Підготуйте фото власного транспорту, характеристики акумулятора та опис комплектації. Перегляньте ціни схожих моделей нижче й укажіть власні тарифи у формі оголошення.',
      'Prepare photos, battery details and an equipment description. Compare similar listings below and set your rates in the listing form.',
    ],
    faq: [
      [
        'Що сфотографувати?',
        'What photos should I take?',
        'Покажіть обидва боки, кермо, батарею та наявні сліди використання.',
        'Show both sides, controls, battery and existing wear.',
      ],
      [
        'Як описати видачу?',
        'How should I describe pickup?',
        'Перевірте місце отримання та перелічіть аксесуари, які передаєте разом із транспортом.',
        'Check the pickup location and list all included accessories.',
      ],
    ],
  },
]

export function matchesService(service, model) {
  if (service.type) return model.type === service.type
  return !service.long || Boolean(model.pricePerWeek || model.pricePerMonth)
}
