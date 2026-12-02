// Stand-in for Electron's safeStorage when the bridge runs on its own (node mizumi.js bridge).
// API keys are encrypted with AES-256-GCM using a random key kept in ~/.pluffy/keybox (owner-only file).
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import crypto from 'node:crypto'

const FILE = path.join(os.homedir(), '.pluffy', 'keybox')
function key() {
  try { const b = fs.readFileSync(FILE); if (b.length === 32) return b } catch { /* make one */ }
  const k = crypto.randomBytes(32)
  fs.mkdirSync(path.dirname(FILE), { recursive: true })
  fs.writeFileSync(FILE, k, { mode: 0o600 })
  return k
}

export const keybox = {
  isEncryptionAvailable: () => true,
  encryptString(text) {
    const iv = crypto.randomBytes(12)
    const c = crypto.createCipheriv('aes-256-gcm', key(), iv)
    const enc = Buffer.concat([c.update(String(text), 'utf8'), c.final()])
    return Buffer.concat([iv, c.getAuthTag(), enc])
  },
  decryptString(buf) {
    const b = Buffer.from(buf)
    const d = crypto.createDecipheriv('aes-256-gcm', key(), b.subarray(0, 12))
    d.setAuthTag(b.subarray(12, 28))
    return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString('utf8')
  },
}
