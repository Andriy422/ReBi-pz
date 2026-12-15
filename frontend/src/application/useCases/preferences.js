export function makeGetCookieConsent({ consentRepository }) {
  return () => consentRepository.get()
}
export function makeSetCookieConsent({ consentRepository }) {
  return (choice) => consentRepository.set(choice)
}
