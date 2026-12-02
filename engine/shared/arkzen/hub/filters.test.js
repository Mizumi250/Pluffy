import test from 'node:test'
import assert from 'node:assert/strict'
import {
  classifyTatemonoTargets,
  matchesHubFilters,
  startModesOf,
} from './filters.js'

test('multi-target web and native tatemonos retain each target and start mode', () => {
  const result = classifyTatemonoTargets(
    '/* @arkzen:web:page:index */ /* @arkzen:native:page:index */',
    ['Next.js', 'Expo', 'Electron'],
    ['Laravel'],
  )

  assert.deepEqual(result.targetKinds, ['web', 'mobile', 'desktop'])
  assert.deepEqual(result.startModes, ['web', 'app', 'desktop'])
})

test('specialized targets are catalogued but not marked as start.js modes', () => {
  const result = classifyTatemonoTargets('/* @arkzen:godot:project */', [], [])
  const backendOnly = classifyTatemonoTargets('', [], ['Laravel'])

  assert.deepEqual(result.targetKinds, ['game'])
  assert.deepEqual(result.startModes, [])
  assert.deepEqual(startModesOf({ startModes: result.startModes }), [])
  assert.deepEqual(backendOnly.targetKinds, ['backend'])
  assert.deepEqual(backendOnly.startModes, [])
})

test('non-start.js project types stay outside start.js modes', () => {
  for (const [marker, kind] of [
    ['term', 'terminal'],
    ['os', 'os'],
    ['pkg', 'package'],
    ['ext', 'extension'],
  ]) {
    const result = classifyTatemonoTargets(`/* @arkzen:${marker}:project */`, [], [])
    assert.deepEqual(result.targetKinds, [kind])
    assert.deepEqual(result.startModes, [])
  }
})

test('active backend filtering preserves neutral tatemonos and combines with target/framework filters', () => {
  const filters = { target: 'web', frontend: 'Next.js', backend: 'active', activeBackend: 'laravel' }
  assert.equal(matchesHubFilters({ targetKinds: ['web'], frontend: ['Next.js'], backend: ['Laravel'] }, filters), true)
  assert.equal(matchesHubFilters({ targetKinds: ['web'], frontend: ['Next.js'], backend: [] }, filters), true)
  assert.equal(matchesHubFilters({ targetKinds: ['web'], frontend: ['Next.js'], backend: ['Express'] }, filters), false)
  assert.equal(matchesHubFilters({ targetKinds: ['mobile'], frontend: ['Next.js'], backend: [] }, filters), false)
  assert.equal(matchesHubFilters({ targetKinds: ['web'], frontend: ['Astro'], backend: [] }, filters), false)
  assert.equal(matchesHubFilters({ backend: ['Laravel'] }, { backend: 'active', activeBackend: 'laravel-inertia' }), true)
  assert.equal(matchesHubFilters({ backend: ['Laravel'] }, { backend: 'active', activeBackend: 'unknown' }), false)
  assert.equal(matchesHubFilters({ backend: [] }, { backend: 'active', activeBackend: 'unknown' }), true)
})
