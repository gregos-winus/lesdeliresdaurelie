import { useEffect, useState } from 'react'
import DocumentsPage from './documents/DocumentsPage'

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
    <div className="app">
      <header className="app-header">
        <h1>Les délires d'Aurélie</h1>
        {!online && <span className="status offline">Hors ligne</span>}
      </header>
      <main>
        <DocumentsPage />
      </main>
    </div>
  )
}
