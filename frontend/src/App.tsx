import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { useEffect } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router'
import { useSession } from './auth'
import { TopBar } from './components/TopBar'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { Deals } from './pages/Deals'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'
import { ContactPage, DealPage, OrganizationPage } from './pages/records'
import { SignIn } from './pages/SignIn'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: true } },
})

export function App() {
  const { status } = useSession()
  // The next person to sign in must see nothing of the last one's data (R43).
  useEffect(() => {
    if (status === 'signed-out') queryClient.clear()
  }, [status])
  if (status === 'loading') return null
  if (status === 'signed-out') return <SignIn />
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <TopBar />
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/organizations" element={<Organizations />} />
          <Route path="/organizations/:id" element={<OrganizationPage />} />
          <Route path="/contacts" element={<Contacts />} />
          <Route path="/contacts/:id" element={<ContactPage />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/deals/:id" element={<DealPage />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<main className="empty">This page does not exist.</main>} />
        </Routes>
      </BrowserRouter>
    </QueryClientProvider>
  )
}
