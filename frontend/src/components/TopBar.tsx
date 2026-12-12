import { Building2, Columns3, DollarSign, LayoutDashboard, Plus, Users } from 'lucide-react'
import { useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import { DealForm } from '../forms/DealForm'
import { RecordDialog } from './RecordDialog'
import { SearchBox } from './SearchBox'
import { UserMenu } from './UserMenu'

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
      <SearchBox />
      <div className="topbar-right">
        <button type="button" className="btn primary" onClick={() => setAdding(true)}>
          <Plus size={16} aria-hidden /> Add deal
        </button>
        <UserMenu />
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
