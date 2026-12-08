import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { BrowserRouter, Route, Routes } from 'react-router'
import { TopBar } from './components/TopBar'
import { Contacts } from './pages/Contacts'
import { Dashboard } from './pages/Dashboard'
import { Deals } from './pages/Deals'
import { Organizations } from './pages/Organizations'
import { Pipeline } from './pages/Pipeline'
import { ContactPage, DealPage, OrganizationPage } from './pages/records'

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
})

export function App() {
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
