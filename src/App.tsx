import { useEffect, useState } from 'react'

function useOnline(): boolean {
  const [online, setOnline] = useState(navigator.onLine)
  useEffect(() => {
    const update = () => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

export default function App() {
  const online = useOnline()

  return (
    <main className="app">
      <header>
        <h1>Les délires d'Aurélie</h1>
        <p className={online ? 'status online' : 'status offline'}>
          {online ? 'En ligne' : 'Hors ligne'}
        </p>
      </header>
      <section>
        <p>Bienvenue ! L'application est prête à recevoir ses premières fonctionnalités.</p>
      </section>
    </main>
  )
}
