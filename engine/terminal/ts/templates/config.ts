// Generated support code: reads the settings of your program from its config file and environment.
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
/*__CONFIG_IMPORTS__*/

export interface ConfigDef {
  file: string
  format: 'json' | 'yaml' | 'toml'
  location: 'xdg' | 'home' | 'cwd'
  envPrefix: string | null
  defaults: Record<string, unknown>
  schema: Record<string, string>
  flagsOverride: boolean
}

/** Where the config file lives. <BINARY>_CONFIG_DIR overrides it. */
export function configDir(binary: string, location: ConfigDef['location'], env: NodeJS.ProcessEnv = process.env): string {
  const override = env[`${binary.toUpperCase().replace(/[^A-Z0-9]/g, '_')}_CONFIG_DIR`]
  if (override) return path.resolve(override)
  if (location === 'cwd') return process.cwd()
  if (location === 'home') return os.homedir()
  if (process.platform === 'win32') return path.join(env.APPDATA ?? path.join(os.homedir(), 'AppData', 'Roaming'), binary)
  return path.join(env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config'), binary)
}

function readText(format: ConfigDef['format'], text: string): unknown {
  /*__CONFIG_FORMATS__*/
  return JSON.parse(text)
}

function parseFile(def: ConfigDef, text: string): Record<string, unknown> {
  if (text.trim() === '') return {}
  const value = readText(def.format, text)
  if (value === null || typeof value !== 'object' || Array.isArray(value)) throw new Error('expected a set of settings')
  return value as Record<string, unknown>
}

function coerce(type: string | undefined, raw: string): unknown {
  switch (type) {
    case 'int': return /^[+-]?\d+$/.test(raw.trim()) ? Number(raw) : raw
    case 'float': return raw.trim() !== '' && Number.isFinite(Number(raw)) ? Number(raw) : raw
    case 'bool': return /^(true|yes|1|on)$/i.test(raw.trim()) ? true : /^(false|no|0|off)$/i.test(raw.trim()) ? false : raw
    case 'tags': return raw.split(',').map(s => s.trim()).filter(Boolean)
    default: return raw
  }
}

/**
 * Settings, lowest priority first: the defaults, the config file, environment variables
 * (PREFIX + the setting name in capitals), then flags with the same name when flagsOverride is on.
 */
export function loadConfig(binary: string, def: ConfigDef, flags: Record<string, unknown> = {}, env: NodeJS.ProcessEnv = process.env): Record<string, any> {
  const config: Record<string, any> = structuredClone(def.defaults)
  const file = path.join(configDir(binary, def.location, env), def.file)
  if (fs.existsSync(file)) {
    try {
      Object.assign(config, parseFile(def, fs.readFileSync(file, 'utf8')))
    } catch (error) {
      throw new Error(`cannot read ${file}: ${error instanceof Error ? error.message : String(error)}`)
    }
  }
  if (def.envPrefix) {
    const keys = new Set([...Object.keys(def.schema), ...Object.keys(def.defaults), ...Object.keys(config)])
    for (const key of keys) {
      const raw = env[def.envPrefix + key.toUpperCase().replace(/[^A-Z0-9]/g, '_')]
      if (raw !== undefined) config[key] = coerce(def.schema[key], raw)
    }
  }
  if (def.flagsOverride) {
    for (const key of Object.keys(config)) {
      const flag = flags[key.replace(/[-_.]+([a-z0-9])/gi, (_, c: string) => c.toUpperCase())]
      if (flag !== undefined && flag !== false) config[key] = flag
    }
  }
  return config
}
