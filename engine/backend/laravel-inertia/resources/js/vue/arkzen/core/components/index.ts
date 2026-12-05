// ============================================================
// ARKZEN ENGINE — COMPONENTS INDEX (Vue+Vite stack)
// Same export list as web-core/components/index.ts:
//   import { Modal, Table, useToast, motion } from '@/arkzen/core/components'
// The heavy components (Chart, FileUpload, Map, RichTextEditor,
// SortableList) are imported from their own modules, as on the React
// stacks, so pages that do not use them never load leaflet or tiptap:
//   import { Chart } from '@/arkzen/core/components/Chart'
// ============================================================

export { Modal } from './Modal'
export { Drawer } from './Drawer'
export { Toast, ToastProvider, useToast } from './Toast'
export { Dialog } from './Dialog'
export { Tooltip } from './Tooltip'
export { Breadcrumb } from './Breadcrumb'
export { Table } from './Table'
export { Form, Field } from './Form'
export { Pagination } from './Pagination'
export { Loading } from './Loading'
export { PageTransition } from './PageTransition'
export { Badge } from './Badge'
export { Avatar } from './Avatar'
export { EmptyState } from './EmptyState'

// Motion exports (motion-v, the Vue build of Motion / framer-motion)
export { motion, AnimatePresence } from 'motion-v'
