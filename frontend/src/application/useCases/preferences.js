// APPLICATION: налаштування користувача та згода на cookie.
export function makeGetSettings({ settingsRepository }) {
  return () => settingsRepository.get()
}
export function makeSaveSettings({ settingsRepository }) {
  return (patch) => settingsRepository.save(patch)
}
export function makeGetCookieConsent({ consentRepository }) {
  return () => consentRepository.get()
}
export function makeSetCookieConsent({ consentRepository }) {
  return (choice) => consentRepository.set(choice)
}
