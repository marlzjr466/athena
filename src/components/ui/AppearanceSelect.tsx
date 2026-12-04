import { Moon, Sparkles, Sun } from 'lucide-react'
import { appearanceModes, defaultAppearance, resolveAppearance, type AppearanceMode } from '../../../shared/appearance'
import { useAthena } from '../../store/athenaStore'
import { CustomSelect } from './CustomSelect'

const icons = { light: Sun, dark: Moon, starry: Sparkles }
const labels = { light: 'Light mode', dark: 'Dark mode', starry: 'Starry mode' }
const options = appearanceModes.map((value: AppearanceMode) => ({ value, label: labels[value], icon: icons[value] }))

export function AppearanceSelect({ inHeader = false }: { inHeader?: boolean }) {
  const appearance = useAthena((state) => state.snapshot?.settings.appearance ?? defaultAppearance)
  const update = useAthena((state) => state.update)
  return <CustomSelect ariaLabel="Appearance mode" value={appearance} options={options}
    iconOnly={inHeader} className={inHeader ? 'header-appearance' : undefined} menuClassName="appearance-menu"
    menuPlacement={inHeader ? 'down' : 'auto'} onChange={(value) => { if (value !== appearance) void update({ appearance: resolveAppearance(value) }) }} />
}
