<!--
  ARKZEN ENGINE — Table (Svelte). Port of web-core Table v2.0.
  Props: columns, data, loading, striped, hoverable, border (defaults from
  web:config table.*), sortKey, sortDir, emptyTitle, emptyDescription, rowKey,
  searchable, searchPlaceholder, columnToggles, filterable, className,
  tableClassName, headerClassName. Calls onSort(key).
  Column `render(value, row)` returns a string.
  Snippets (= React render props): row({ row, index }), head(), empty(),
  skeleton(), toolbar(), and per-cell `cells={{ <key>: snippet({ value, row }) }}`.
-->
<script module lang="ts">
  // Exported for pages: import type { TableColumn } from '@/arkzen/core/components/Table'
  export interface TableColumn<R> {
    key:         keyof R | string
    label:       string
    sortable?:   boolean
    filterable?: boolean
    render?:     (value: unknown, row: R) => string
    width?:      string
    align?:      'left' | 'center' | 'right'
    hidden?:     boolean
  }
</script>

<script lang="ts" generics="T extends Record<string, any>">
  import { untrack } from 'svelte'
  import type { Snippet } from 'svelte'
  import { scale } from 'svelte/transition'
  import { ChevronUp, ChevronDown, ChevronsUpDown, SlidersHorizontal, Search, X } from '@lucide/svelte'
  import EmptyState from './EmptyState.svelte'
  import { useArkzenConfig } from '../../lib/config.svelte'


  interface Props {
    columns:            TableColumn<T>[]
    data:               T[]
    loading?:           boolean
    striped?:           boolean
    hoverable?:         boolean
    border?:            'full' | 'row' | 'none'
    sortKey?:           string
    sortDir?:           'asc' | 'desc'
    emptyTitle?:        string
    emptyDescription?:  string
    rowKey?:            keyof T
    searchable?:        boolean
    searchPlaceholder?: string
    columnToggles?:     boolean
    filterable?:        boolean
    className?:         string
    tableClassName?:    string
    headerClassName?:   string
    onSort?:            (key: string) => void
    row?:               Snippet<[{ row: T; index: number }]>
    head?:              Snippet
    empty?:             Snippet
    skeleton?:          Snippet
    toolbar?:           Snippet
    cells?:             Record<string, Snippet<[{ value: unknown; row: T }]>>
  }
  let {
    columns, data, loading = false, striped: stripedProp, hoverable: hoverableProp, border: borderProp,
    sortKey, sortDir, emptyTitle = 'No data', emptyDescription = 'Nothing to show here yet.', rowKey,
    searchable = false, searchPlaceholder = 'Search...', columnToggles = false, filterable = false,
    className = '', tableClassName = '', headerClassName = '', onSort,
    row: rowSnippet, head, empty, skeleton, toolbar, cells = {},
  }: Props = $props()
  const config = useArkzenConfig()

  const striped   = $derived(stripedProp ?? config.value.table?.striped ?? true)
  const hoverable = $derived(hoverableProp ?? config.value.table?.hoverable ?? true)
  const border    = $derived(borderProp ?? (config.value.table?.border as 'full' | 'row' | 'none' | undefined) ?? 'row')

  let search = $state('')
  let columnFilters = $state<Record<string, string>>({})
  // Initial hidden columns only; the user toggles them afterwards
  let hidden = $state<Set<string>>(untrack(() => new Set(columns.filter(c => c.hidden).map(c => String(c.key)))))
  let showToggle = $state(false)

  const visible = $derived(columns.filter(c => !hidden.has(String(c.key))))

  const getValue = (r: T, key: string): unknown =>
    key.split('.').reduce<unknown>((acc, k) => (acc && typeof acc === 'object' ? (acc as Record<string, unknown>)[k] : undefined), r)

  const filtered = $derived.by(() => {
    let result = [...data]
    if (search.trim()) {
      const q = search.toLowerCase()
      result = result.filter(r => Object.values(r).some(v => String(v ?? '').toLowerCase().includes(q)))
    }
    for (const [key, val] of Object.entries(columnFilters)) {
      if (!val.trim()) continue
      const q = val.toLowerCase()
      result = result.filter(r => String(r[key] ?? '').toLowerCase().includes(q))
    }
    return result
  })

  function toggleColumn(key: string): void {
    const next = new Set(hidden)
    if (next.has(key)) next.delete(key); else next.add(key)
    hidden = next
  }
  function clearFilter(key: string): void {
    const n = { ...columnFilters }; delete n[key]; columnFilters = n
  }
  function setFilter(key: string, v: string): void {
    columnFilters = { ...columnFilters, [key]: v }
  }
  const alignText = (a?: string) => a === 'center' ? 'text-center' : a === 'right' ? 'text-right' : 'text-left'
  const alignFlex = (a?: string) => a === 'center' ? 'justify-center' : a === 'right' ? 'justify-end' : ''
  const keyOf = (r: T, idx: number) => rowKey ? String(r[rowKey]) : idx
  const cellText = (col: TableColumn<T>, r: T): string => {
    const value = getValue(r, String(col.key))
    if (col.render) return col.render(value, r)
    return String(value ?? '—')
  }
</script>

<div class={['w-full space-y-3', className]}>
  {#if toolbar}
    {@render toolbar()}
  {:else if searchable || columnToggles}
    <div class="flex items-center justify-between gap-3 flex-wrap">
      {#if searchable}
        <div class="relative flex-1 min-w-48 max-w-xs">
          <Search size={15} class="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400" />
          <input bind:value={search} type="text" placeholder={searchPlaceholder} class="arkzen-input pl-9 pr-8 py-2 text-sm w-full" />
          {#if search}
            <button type="button" aria-label="Clear search" class="absolute right-2.5 top-1/2 -translate-y-1/2 text-neutral-400 hover:text-neutral-600" onclick={() => (search = '')}>
              <X size={13} />
            </button>
          {/if}
        </div>
      {/if}
      {#if columnToggles}
        <div class="relative">
          <button type="button" class="flex items-center gap-2 px-3 py-2 rounded-xl text-sm text-neutral-500 hover:text-neutral-800 dark:hover:text-neutral-200 hover:bg-neutral-100 dark:hover:bg-neutral-800 transition-colors border border-neutral-200 dark:border-neutral-700" onclick={() => (showToggle = !showToggle)}>
            <SlidersHorizontal size={14} />
            Columns
            {#if hidden.size > 0}<span class="w-4 h-4 rounded-full bg-neutral-900 dark:bg-white text-white dark:text-neutral-900 text-xs flex items-center justify-center font-semibold">{hidden.size}</span>{/if}
          </button>
          {#if showToggle}
            <div transition:scale={{ start: 0.96, duration: 150 }} class="absolute right-0 top-full mt-2 z-20 bg-white dark:bg-neutral-900 border border-neutral-200 dark:border-neutral-800 rounded-xl shadow-lg p-2 min-w-40">
              {#each columns as col (String(col.key))}
                <label class="flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-neutral-50 dark:hover:bg-neutral-800 cursor-pointer text-sm text-neutral-700 dark:text-neutral-300">
                  <input type="checkbox" checked={!hidden.has(String(col.key))} class="w-3.5 h-3.5 rounded accent-neutral-900" onchange={() => toggleColumn(String(col.key))} />
                  {col.label}
                </label>
              {/each}
            </div>
          {/if}
        </div>
      {/if}
    </div>
  {/if}

  <div class={['w-full overflow-x-auto rounded-xl', border === 'full' ? 'border border-neutral-200 dark:border-neutral-800' : '']}>
    <table class={['w-full text-sm', tableClassName]}>
      <thead>
        {#if head}
          {@render head()}
        {:else}
          <tr class="border-b border-neutral-200 dark:border-neutral-800">
            {#each visible as col (String(col.key))}
              <th
                style={col.width ? `width: ${col.width}` : undefined}
                class={['px-4 py-3 text-xs font-medium text-neutral-500 dark:text-neutral-400', alignText(col.align), col.sortable ? 'cursor-pointer select-none hover:text-neutral-900 dark:hover:text-neutral-100' : '', headerClassName]}
                onclick={() => col.sortable && onSort?.(String(col.key))}
              >
                <div class={['flex items-center gap-1', alignFlex(col.align)]}>
                  {col.label}
                  {#if col.sortable}
                    {#if String(col.key) !== sortKey}
                      <ChevronsUpDown size={14} class="text-neutral-300" />
                    {:else if sortDir === 'asc'}
                      <ChevronUp size={14} class="text-neutral-700 dark:text-neutral-300" />
                    {:else}
                      <ChevronDown size={14} class="text-neutral-700 dark:text-neutral-300" />
                    {/if}
                  {/if}
                </div>
              </th>
            {/each}
          </tr>
          {#if filterable && visible.some(c => c.filterable !== false)}
            <tr class="border-b border-neutral-100 dark:border-neutral-800/60 bg-neutral-50/50 dark:bg-neutral-900/50">
              {#each visible as col (String(col.key))}
                <td class="px-2 py-1.5">
                  {#if col.filterable !== false}
                    <div class="relative">
                      <input
                        type="text" value={columnFilters[String(col.key)] ?? ''} placeholder={`Filter ${col.label.toLowerCase()}...`}
                        class="w-full text-xs px-2.5 py-1.5 pr-6 rounded-lg border border-neutral-200 dark:border-neutral-700 bg-white dark:bg-neutral-900 text-neutral-700 dark:text-neutral-300 placeholder-neutral-300 focus:outline-none focus:border-neutral-400"
                        oninput={(e) => setFilter(String(col.key), (e.currentTarget as HTMLInputElement).value)}
                      />
                      {#if columnFilters[String(col.key)]}
                        <button type="button" aria-label="Clear filter" class="absolute right-1.5 top-1/2 -translate-y-1/2 text-neutral-300 hover:text-neutral-500" onclick={() => clearFilter(String(col.key))}>
                          <X size={11} />
                        </button>
                      {/if}
                    </div>
                  {/if}
                </td>
              {/each}
            </tr>
          {/if}
        {/if}
      </thead>
      <tbody>
        {#if loading}
          {#if skeleton}
            {@render skeleton()}
          {:else}
            {#each [1, 2, 3, 4, 5] as i (i)}
              <tr>
                {#each visible as col (String(col.key))}
                  <td class="px-4 py-3"><div class="h-4 bg-neutral-100 dark:bg-neutral-800 rounded animate-pulse"></div></td>
                {/each}
              </tr>
            {/each}
          {/if}
        {:else if filtered.length === 0}
          <tr>
            <td colspan={visible.length} class="py-16">
              {#if empty}{@render empty()}{:else}<EmptyState title={emptyTitle} description={emptyDescription} />{/if}
            </td>
          </tr>
        {:else}
          {#each filtered as r, rowIdx (keyOf(r, rowIdx))}
            {#if rowSnippet}
              {@render rowSnippet({ row: r, index: rowIdx })}
            {:else}
              <tr class={['border-b border-neutral-100 dark:border-neutral-800/60 last:border-0', striped && rowIdx % 2 === 1 ? 'bg-neutral-50/50 dark:bg-neutral-800/20' : '', hoverable ? 'hover:bg-neutral-50 dark:hover:bg-neutral-800/40 transition-colors' : '']}>
                {#each visible as col (String(col.key))}
                  {@const cell = cells[String(col.key)]}
                  <td class={['px-4 py-3 text-neutral-700 dark:text-neutral-300', alignText(col.align)]}>
                    {#if cell}
                      {@render cell({ value: getValue(r, String(col.key)), row: r })}
                    {:else}
                      <span>{cellText(col, r)}</span>
                    {/if}
                  </td>
                {/each}
              </tr>
            {/if}
          {/each}
        {/if}
      </tbody>
    </table>
  </div>
</div>
