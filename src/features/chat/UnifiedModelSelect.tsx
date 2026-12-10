import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { Bot, Check, Cloud, Code2, Github, Search, Sparkles, X } from 'lucide-react'
import { SelectTrigger } from '../../components/ui/CustomSelect'
import { accountKey, type ModelSelection, type UnifiedAccountCatalog } from '../../../shared/unifiedAccounts'

interface Props { catalog: UnifiedAccountCatalog; value?: ModelSelection; disabled?: boolean; onChange(selection: ModelSelection): void }
const modelOnlyLabel = (label: string, provider: string) => {
  const providerParts = new Set(provider.split(/\s*·\s*/).map(part => part.toLocaleLowerCase()))
  const labelParts = label.split(/\s*·\s*/)
  while (labelParts.length > 1 && providerParts.has(labelParts.at(-1)!.toLocaleLowerCase())) labelParts.pop()
  return labelParts.join(' · ')
}
export function UnifiedModelSelect({ catalog, value, disabled, onChange }: Props) {
  const [open, setOpen] = useState(false), [query, setQuery] = useState(''), [highlight, setHighlight] = useState(0)
  const search = useRef<HTMLInputElement>(null), root = useRef<HTMLDivElement>(null)
  const trigger = useRef<HTMLButtonElement>(null)
  const menuId = useId()
  const selected = catalog.accounts.flatMap(account => account.models.map(model => ({ account, model }))).find(item => value && accountKey(item.account.route, item.model.id) === accountKey(value, value.model) || value && item.account.route.provider === value.provider && item.account.route.accountId === value.accountId && (Object.values(item.model.effortModelIds ?? {}).includes(value.model) || Object.values(item.model.fastModelIds ?? {}).some(pair => pair.enabled === value.model || pair.disabled === value.model)))
  const groups = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase()
    const canonical = catalog.accounts.find(account => account.route.provider === 'subscription' && account.route.accountId === 'codex-local')
    return catalog.accounts.filter(account => !account.legacyCodexRoute || !canonical?.enabled && account.models.some(model => model.available)).map(account => {
      const matches = account.models.filter(model => {
        const haystack = [model.label, model.id, ...(model.aliases ?? []), account.name, account.plan ?? ''].join(' ').toLocaleLowerCase()
        return !needle || haystack.includes(needle)
      })
      return { account, models: matches.slice(0, 200), more: matches.length > 200 }
    }).filter(group => group.account.enabled && group.models.length)
  }, [catalog, query])
  const optionFor = (account: UnifiedAccountCatalog['accounts'][number], model: string): ModelSelection => {
    const existing = account.route.accountId === 'codex-local' && selected?.account.legacyCodexRoute && selected.account.enabled &&
      selected.account.models.some(item => item.id === model && item.available) ? selected.account.route : account.route
    return { ...existing, model }
  }
  const choices = groups.flatMap(group => group.models.filter(model => model.available).map(model => optionFor(group.account, model.id)))
  useEffect(() => { if (open) { search.current?.focus(); setHighlight(0) } else setQuery('') }, [open])
  useEffect(() => {
    if (!open) return
    const outside = (event: PointerEvent) => { if (root.current && !root.current.contains(event.target as Node)) setOpen(false) }
    document.addEventListener('pointerdown', outside)
    return () => document.removeEventListener('pointerdown', outside)
  }, [open])
  const close = () => { setOpen(false); trigger.current?.focus() }
  const choose = (selection: ModelSelection) => { onChange(selection); close() }
  const keyboard = (event: React.KeyboardEvent) => {
    if (disabled) return
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault()
        setOpen(true)
      }
      return
    }
    if (event.key === 'Escape') { event.preventDefault(); close(); return }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      const direction = event.key === 'ArrowDown' ? 1 : -1
      setHighlight(index => Math.max(0, Math.min(choices.length - 1, index + direction)))
    }
    if (event.key === 'Enter' && event.target === search.current && choices[highlight]) {
      event.preventDefault()
      choose(choices[highlight])
    }
  }
  const selectedLabel = selected ? modelOnlyLabel(selected.model.label, selected.account.name) : undefined
  return <div ref={root} className={`custom-select conversation-model-selector unified-model-select${open ? ' is-open' : ''}`} onKeyDown={keyboard}>
    <SelectTrigger ref={trigger} role="button" aria-label="Conversation model" aria-expanded={open} aria-controls={open ? menuId : undefined} disabled={disabled}
      title={selected ? `${selectedLabel} · ${selected.account.name}${selected.account.enabled ? '' : ' · account disabled'}` : undefined} onClick={() => setOpen(value => !value)}>
      {selected ? `${selectedLabel}${selected.account.enabled ? '' : ' · account disabled'}` : value ? 'Selected model unavailable' : 'Choose model'}
    </SelectTrigger>
    {open && <div id={menuId} className="unified-model-menu" role="listbox" aria-label="Models from connected accounts">
      <div className="unified-model-search"><Search size={15} /><input ref={search} aria-label="Search models" placeholder="Search models..." value={query} onChange={event => { setQuery(event.target.value); setHighlight(0) }} />{query && <button type="button" aria-label="Clear model search" onClick={() => { setQuery(''); search.current?.focus() }}><X size={14} /></button>}</div>
      <div className="unified-model-results">{groups.length ? groups.map(({ account, models, more }) => <div className="unified-model-group" key={accountKey(account.route, '')}>
        <div className="unified-model-heading">{account.route.provider === 'copilot' ? <Github size={14}/> : account.route.provider === 'cursor' ? <Code2 size={14}/> : account.route.provider === 'cloud' || account.route.provider === 'third-party' ? <Cloud size={14}/> : account.route.provider === 'antigravity' ? <Sparkles size={14}/> : <Bot size={14}/>}<span>{account.name}{account.plan ? ` (${account.plan})` : ''}</span><small>{account.state !== 'connected' ? account.state : ''}</small></div>
        {models.map(model => { const option = optionFor(account, model.id), active = Boolean(value && value.provider === option.provider && value.accountId === option.accountId && (value.model === model.id || Object.values(model.effortModelIds ?? {}).includes(value.model) || Object.values(model.fastModelIds ?? {}).some(pair => pair.enabled === value.model || pair.disabled === value.model))), index = choices.findIndex(item => accountKey(item, item.model) === accountKey(option, option.model)); return <button key={model.id} type="button" role="option" aria-label={model.label} aria-selected={active} className={`unified-model-option ${index === highlight ? 'is-highlighted' : ''}`} disabled={!model.available} onMouseEnter={() => { if (index >= 0) setHighlight(index) }} onClick={() => choose(option)}><span><strong>{model.label}</strong>{model.localState && <small>{model.localState === 'installed' ? 'Ready to load' : model.localState}</small>}</span>{active && <Check size={15} />}{!model.available && <small>Unavailable</small>}</button> })}
        {more && <p className="unified-model-more">Showing the first 200 models. Search to find more.</p>}
      </div>) : <p className="unified-model-empty">No models match your search.</p>}</div>
    </div>}
  </div>
}
