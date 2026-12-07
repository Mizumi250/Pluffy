// ============================================================
// ARKZEN ENGINE — COMPONENTS INDEX (Angular stack)
// Same export list as web-core/components/index.ts:
//   import { Modal, Table, useToast } from '@/arkzen/core/components'
// The heavy components (Chart, FileUpload, Map, RichTextEditor,
// SortableList) are imported from their own modules, as on the React
// stacks, so pages that do not use them never load leaflet or tiptap:
//   import { Chart } from '@/arkzen/core/components/Chart'
//
// Every component is a standalone Angular component with an `ark-*`
// selector. Named content uses the arkSlot directive. The generator adds
// the matching classes to a page's `imports: [...]` automatically.
//
// Motion: playVariants / tween take framer-motion style variants
// (pageVariants); `animate` is Motion's imperative animate().
// ============================================================

export { Modal } from './Modal'
export { Drawer } from './Drawer'
export { Toast, ToastProvider, useToast } from './Toast'
export { Dialog } from './Dialog'
export { Tooltip } from './Tooltip'
export { Breadcrumb, type BreadcrumbItem } from './Breadcrumb'
export { Table, type TableColumn } from './Table'
export { Form } from './Form'
export { Field } from './Field'
export { Pagination } from './Pagination'
export { Loading } from './Loading'
export { PageTransition } from './PageTransition'
export { Badge } from './Badge'
export { Avatar } from './Avatar'
export { EmptyState } from './EmptyState'
export { ArkSlot } from '../lib/slot'
export { ArkPortal } from '../lib/portal'

export { playVariants, tween, setPose, animate } from '../lib/motion'
export type { Variants } from '../lib/motion'
