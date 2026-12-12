import { useQuery } from '@tanstack/react-query'
import { Check, LogOut, Monitor, Moon, Sun } from 'lucide-react'
import { DropdownMenu } from 'radix-ui'
import { getMe } from '../api'
import { signOut } from '../auth'
import { useTheme, type Theme } from '../mode'

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const

/** The initials button and its menu: who is signed in, the theme, and Sign out (R43, R34). */
export function UserMenu() {
  const { data: me } = useQuery({ queryKey: ['me'], queryFn: getMe })
  const { theme, setTheme } = useTheme()
  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger className="user-button" aria-label="Account menu">
        {me?.initials}
      </DropdownMenu.Trigger>
      <DropdownMenu.Portal>
        <DropdownMenu.Content className="user-menu" align="end" sideOffset={6}>
          {me && (
            <div className="user-menu-head">
              <strong>{me.name ?? me.email}</strong>
              {me.name && <span>{me.email}</span>}
            </div>
          )}
          <DropdownMenu.Label className="user-menu-label">Theme</DropdownMenu.Label>
          <DropdownMenu.RadioGroup value={theme} onValueChange={(v) => setTheme(v as Theme)}>
            {THEMES.map(({ value, label, icon: Icon }) => (
              <DropdownMenu.RadioItem key={value} value={value} className="user-menu-item">
                <Icon size={16} aria-hidden />
                {label}
                <DropdownMenu.ItemIndicator>
                  <Check size={16} aria-hidden />
                </DropdownMenu.ItemIndicator>
              </DropdownMenu.RadioItem>
            ))}
          </DropdownMenu.RadioGroup>
          <DropdownMenu.Separator />
          <DropdownMenu.Item className="user-menu-item" onSelect={() => void signOut()}>
            <LogOut size={16} aria-hidden />
            Sign out
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  )
}
