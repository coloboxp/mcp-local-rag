import { readFileSync } from 'node:fs'
import { resolve as resolvePath } from 'node:path'
import type { GroupingMode } from '../vectordb/index.js'

export interface RagProfile {
  dbPath?: string
  modelName?: string
  cacheDir?: string
  baseDir?: string
  device?: string
  dtype?: string
  maxFileSize?: number
  maxDistance?: number
  grouping?: GroupingMode
  hybridWeight?: number
  batchSize?: number
}

export interface RagProfilesConfig {
  profiles: Record<string, RagProfile>
  source: string
}

function parseNumber(value: unknown, label: string, profileName: string): number | undefined {
  if (value === undefined || value === null) return undefined
  const parsed =
    typeof value === 'number'
      ? value
      : typeof value === 'string'
        ? Number.parseFloat(value)
        : Number.NaN
  if (Number.isNaN(parsed)) {
    console.error(`Invalid ${label} for profile "${profileName}": ${String(value)}. Ignoring.`)
    return undefined
  }
  return parsed
}

function parseGrouping(value: unknown, profileName: string): GroupingMode | undefined {
  if (value === undefined || value === null) return undefined
  if (typeof value !== 'string') {
    console.error(`Invalid grouping for profile "${profileName}". Expected "similar" or "related".`)
    return undefined
  }
  const normalized = value.toLowerCase().trim()
  if (normalized === 'similar' || normalized === 'related') {
    return normalized
  }
  console.error(`Invalid grouping for profile "${profileName}": "${value}". Ignoring.`)
  return undefined
}

function parseHybridWeight(value: unknown, profileName: string): number | undefined {
  const parsed = parseNumber(value, 'hybridWeight', profileName)
  if (parsed === undefined) return undefined
  if (parsed < 0 || parsed > 1) {
    console.error(
      `Invalid hybridWeight for profile "${profileName}": ${parsed}. Expected 0.0-1.0. Ignoring.`
    )
    return undefined
  }
  return parsed
}

function normalizeProfile(value: unknown, profileName: string): RagProfile | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    console.error(`Profile "${profileName}" must be an object. Ignoring.`)
    return null
  }
  const raw = value as Record<string, unknown>
  const profile: RagProfile = {}

  if (typeof raw['dbPath'] === 'string') profile.dbPath = raw['dbPath']
  if (typeof raw['modelName'] === 'string') profile.modelName = raw['modelName']
  if (typeof raw['cacheDir'] === 'string') profile.cacheDir = raw['cacheDir']
  if (typeof raw['baseDir'] === 'string') profile.baseDir = raw['baseDir']
  if (typeof raw['device'] === 'string') profile.device = raw['device']
  if (typeof raw['dtype'] === 'string') profile.dtype = raw['dtype']

  const maxFileSize = parseNumber(raw['maxFileSize'], 'maxFileSize', profileName)
  if (maxFileSize !== undefined && maxFileSize > 0) {
    profile.maxFileSize = Math.floor(maxFileSize)
  }

  const maxDistance = parseNumber(raw['maxDistance'], 'maxDistance', profileName)
  if (maxDistance !== undefined && maxDistance > 0) {
    profile.maxDistance = maxDistance
  }

  const grouping = parseGrouping(raw['grouping'], profileName)
  if (grouping) profile.grouping = grouping

  const hybridWeight = parseHybridWeight(raw['hybridWeight'], profileName)
  if (hybridWeight !== undefined) profile.hybridWeight = hybridWeight

  const batchSize = parseNumber(raw['batchSize'], 'batchSize', profileName)
  if (batchSize !== undefined && batchSize > 0) {
    profile.batchSize = Math.floor(batchSize)
  }

  return profile
}

function extractProfiles(value: unknown): Record<string, RagProfile> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    throw new Error('Profiles config must be an object of profile definitions.')
  }
  const raw = value as Record<string, unknown>
  const profilesContainer =
    'profiles' in raw && typeof raw['profiles'] === 'object' && raw['profiles'] !== null
      ? (raw['profiles'] as Record<string, unknown>)
      : raw

  if (
    !profilesContainer ||
    typeof profilesContainer !== 'object' ||
    Array.isArray(profilesContainer)
  ) {
    throw new Error('Profiles config must be an object of profile definitions.')
  }

  const profiles: Record<string, RagProfile> = {}
  for (const [name, entry] of Object.entries(profilesContainer)) {
    const profile = normalizeProfile(entry, name)
    if (profile) {
      profiles[name] = profile
    }
  }

  if (Object.keys(profiles).length === 0) {
    throw new Error('Profiles config does not define any valid profiles.')
  }

  return profiles
}

export function loadProfilesConfig(profilesPath: string): RagProfilesConfig {
  if (!profilesPath) {
    throw new Error('Profiles path is required.')
  }
  const resolvedPath = resolvePath(profilesPath)
  const raw = readFileSync(resolvedPath, 'utf8')
  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch (error) {
    throw new Error(`Failed to parse profiles JSON at ${resolvedPath}: ${(error as Error).message}`)
  }

  const profiles = extractProfiles(parsed)
  return { profiles, source: resolvedPath }
}

export function selectProfile(
  profiles: Record<string, RagProfile>,
  profileName?: string
): { name: string; profile: RagProfile } | null {
  if (profileName) {
    const profile = profiles[profileName]
    if (!profile) {
      const available = Object.keys(profiles).join(', ')
      throw new Error(
        `Profile "${profileName}" not found. Available profiles: ${available || 'none'}.`
      )
    }
    return { name: profileName, profile }
  }

  if (profiles['default']) {
    return { name: 'default', profile: profiles['default'] }
  }

  return null
}
