import {
  Building2,
  Columns3,
  DollarSign,
  LayoutDashboard,
  Moon,
  Plus,
  Sun,
  Users,
} from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { DealForm } from '../forms/DealForm'
import { applyMode, readMode, saveMode, type Mode } from '../mode'
import { RecordDialog } from './RecordDialog'

const SECTIONS = [
  { to: '/', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/organizations', label: 'Organizations', icon: Building2 },
  { to: '/contacts', label: 'Contacts', icon: Users },
  { to: '/deals', label: 'Deals', icon: DollarSign },
  { to: '/pipeline', label: 'Pipeline', icon: Columns3 },
]

export function TopBar() {
  const [adding, setAdding] = useState(false)
  const navigate = useNavigate()
  const [mode, setMode] = useState<Mode>(readMode)
  const toggleMode = () => {
    const next = mode === 'dark' ? 'light' : 'dark'
    saveMode(next)
    applyMode(next)
    setMode(next)
  }
  return (
    <header className="topbar">
      <Link to="/" className="wordmark" aria-label="Accountable, dashboard">
        <i aria-hidden />
        Accountable
      </Link>
      <nav className="tabs" aria-label="Sections">
        {SECTIONS.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} end={to === '/'}>
            <Icon size={16} aria-hidden />
            {label}
          </NavLink>
        ))}
      </nav>
      <div className="topbar-right">
        <button type="button" className="btn primary" onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden /> Add deal
        </button>
        <button
          type="button"
          className="btn icon"
          aria-label={mode === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          onClick={toggleMode}
        >
          {mode === 'dark' ? <Sun size={18} aria-hidden /> : <Moon size={18} aria-hidden />}
        </button>
      </div>
      <RecordDialog open={adding} onOpenChange={setAdding} title="Add deal">
        <DealForm
          onDone={(deal) => {
            setAdding(false)
            if (deal) navigate(`/deals/${deal.id}`)
          }}
        />
      </RecordDialog>
    </header>
  )
}
