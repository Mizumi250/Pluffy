// Sizes and addresses in os blocks: an integer, hex such as 0x1000, or a size such as 64K, 16M, 1G.
// Same rules as osNumber() in engine/shared/arkzen/engine-core/validator.ts. Returns a BigInt, or
// undefined when the value is not one. BigInt keeps 64-bit addresses exact.

export function osNumber(value) {
  if (typeof value === 'number') return Number.isInteger(value) && value >= 0 ? BigInt(value) : undefined
  if (typeof value !== 'string') return undefined
  const m = value.trim().replace(/_/g, '').match(/^(0x[0-9a-fA-F]+|\d+)\s*([KMG])?(?:i?B)?$/i)
  if (!m) return undefined
  const unit = m[2]?.toUpperCase()
  const mult = unit === 'K' ? 1024n : unit === 'M' ? 1024n * 1024n : unit === 'G' ? 1024n * 1024n * 1024n : 1n
  return BigInt(m[1]) * mult
}

export const hex = n => `0x${BigInt(n).toString(16).toUpperCase()}`
export const KIB = 1024n
export const MIB = 1024n * 1024n
export const GIB = 1024n * 1024n * 1024n

// A device or system path is never a valid output or argument (rule 4 of the plan).
export const DEVICE_PATH_RE = /^(?:\/dev\/|\\\\\.\\|\/proc\/|\/sys\/)/i
export const isDevicePath = text => typeof text === 'string' && DEVICE_PATH_RE.test(text.trim())
