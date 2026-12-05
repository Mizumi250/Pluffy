// ============================================================
// ARKZEN ENGINE — COMPONENTS INDEX (Svelte stack)
// Same export list as web-core/components/index.ts:
//   import { Modal, Table, useToast } from '@/arkzen/core/components'
// The heavy components (Chart, FileUpload, Map, RichTextEditor,
// SortableList) are imported from their own modules, as on the React
// stacks, so pages that do not use them never load leaflet or tiptap:
//   import { Chart } from '@/arkzen/core/components/Chart'
//
// Motion: Svelte has its own transitions, so `motion.div` /
// AnimatePresence map to transition directives. variantsIn / variantsOut
// take framer-motion style variants (pageVariants); `animate` is Motion's
// imperative animate(); the common svelte/transition functions are
// re-exported for convenience.
// ============================================================

export { Modal } from './Modal'
export { Drawer } from './Drawer'
export { Toast, ToastProvider, useToast } from './Toast'
export { Dialog } from './Dialog'
export { Tooltip } from './Tooltip'
export { Breadcrumb, type BreadcrumbItem } from './Breadcrumb'
export { Table, type TableColumn } from './Table'
export { Form, Field } from './Form'
export { Pagination } from './Pagination'
export { Loading } from './Loading'
export { PageTransition } from './PageTransition'
export { Badge } from './Badge'
export { Avatar } from './Avatar'
export { EmptyState } from './EmptyState'

export { variantsIn, variantsOut, pose, animate } from '../lib/motion'
export type { Variants } from '../lib/motion'
export { fade, fly, scale, slide, blur, draw } from 'svelte/transition'
