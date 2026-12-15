let pending

export function loadGoogleIdentity() {
  if (window.google?.accounts?.id) return Promise.resolve(window.google.accounts.id)
  if (pending) return pending

  pending = new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const fail = () => {
      clearTimeout(timeout)
      script.remove()
      pending = null
      reject(new Error('Google Identity Services unavailable'))
    }
    const timeout = setTimeout(fail, 12000)
    script.src = 'https://accounts.google.com/gsi/client?hl=' + document.documentElement.lang
    script.async = true
    script.onerror = fail
    script.onload = () => {
      clearTimeout(timeout)
      if (window.google?.accounts?.id) resolve(window.google.accounts.id)
      else fail()
    }
    document.head.appendChild(script)
  })
  return pending
}
