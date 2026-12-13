// ============================================================
// PLUFF GAME SCENE METADATA v1.0
//
// @arkzen:meta:<engine>:scene:<name> for Godot, Unity and Unreal:
//
//   /* @arkzen:meta:godot:scene:main
//   title: Main Menu
//   description: Where the game starts
//   thumbnail: assets/menu.png
//   loading_image: assets/loading.jpg
//   tags: [menu]
//   */
//
// The generated project gets one arkzen_scenes.json manifest (plus the images)
// that game code can read, for example to build a level select screen.
// Nothing is written when no scene has metadata.
//
// Plain JS for the same reason as free-files.js: game export never loads parser.ts.
// ============================================================

import fs from 'node:fs'
import path from 'node:path'
import { createAssert, loadYaml, resolveAssetFile } from './index.js'

// root: where the files go inside the project. ref: how game code loads an image.
const ENGINES = {
  godot: { root: '', ref: relative => `res://${relative}` },
  unity: { root: 'Assets/Resources', ref: relative => relative.replace(/\.[^.]+$/, '') },
  // Content/PluffScenes is already staged into packaged builds.
  unreal: { root: 'Content/PluffScenes', ref: relative => `PluffScenes/${relative}` },
}

const IMAGE_FIELDS = ['thumbnail', 'loading_image']

/** Returns [{ name, title?, description?, thumbnail?, loading_image?, tags? }] for scenes with metadata. */
export function readSceneMeta(source, engine) {
  const assert = createAssert(`${engine} scene metadata`)
  const scenes = [...source.matchAll(new RegExp(`^[ \\t]*\\/\\*[ \\t]*@arkzen:${engine}:scene:([a-z][a-z0-9_-]*)[ \\t]*$`, 'gm'))].map(m => m[1])
  const found = []
  for (const [, name, body] of source.matchAll(new RegExp(`^[ \\t]*\\/\\*[ \\t]*@arkzen:meta:${engine}:scene:([A-Za-z0-9_-]+)[ \\t]*\\r?\\n([\\s\\S]*?)\\*\\/`, 'gm'))) {
    if (!scenes.includes(name)) continue
    const tag = `@arkzen:meta:${engine}:scene:${name}`
    assert(!found.some(s => s.name === name), `Duplicate ${tag}`)
    let data
    try {
      data = loadYaml(body) ?? {}
    } catch (error) {
      throw new Error(`${assert.prefix} Invalid YAML in ${tag}: ${error.message}`)
    }
    assert(data && typeof data === 'object' && !Array.isArray(data), `${tag} must contain a YAML mapping`)
    const entry = { name }
    for (const key of ['title', 'description', ...IMAGE_FIELDS]) {
      if (data[key] !== undefined && data[key] !== null) entry[key] = String(data[key])
    }
    if (data.tags !== undefined && data.tags !== null) entry.tags = [data.tags].flat().map(String)
    found.push(entry)
  }
  return found
}

export function writeSceneMeta(source, tatemonoDir, stagingDir, engine) {
  const scenes = readSceneMeta(source, engine)
  if (!scenes.length) return
  const assert = createAssert(`${engine} scene metadata`)
  const { root, ref } = ENGINES[engine]
  const write = (relative, copy) => {
    const target = path.join(stagingDir, root, relative)
    fs.mkdirSync(path.dirname(target), { recursive: true })
    copy(target)
  }
  for (const scene of scenes) {
    for (const field of IMAGE_FIELDS) {
      const value = scene[field]
      if (value === undefined) continue
      const label = `@arkzen:meta:${engine}:scene:${scene.name} ${field}`
      assert(/^assets\/[^\\]+\.(png|jpe?g)$/i.test(value) && !value.split('/').includes('..'), `${label} must be a .png or .jpg under assets/`)
      const file = resolveAssetFile(assert, tatemonoDir, value, label, 'image')
      const relative = `arkzen_meta/${scene.name}/${field}${path.extname(value).toLowerCase()}`
      write(relative, target => fs.copyFileSync(file, target))
      scene[field] = ref(relative)
    }
  }
  write('arkzen_scenes.json', target => fs.writeFileSync(target, `${JSON.stringify({ scenes }, null, 2)}\n`, 'utf8'))
}
