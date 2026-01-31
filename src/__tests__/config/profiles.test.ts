import { mkdir, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import { loadProfilesConfig, selectProfile } from '../../config/profiles.js'

describe('profiles config', () => {
  const tmpDir = join(process.cwd(), 'tmp', 'test-profiles')
  const configPath = join(tmpDir, 'profiles.json')

  beforeAll(async () => {
    await mkdir(tmpDir, { recursive: true })
    await writeFile(
      configPath,
      JSON.stringify(
        {
          default: {
            modelName: 'Xenova/all-MiniLM-L6-v2',
            dbPath: './lancedb/',
          },
          'bge-large': {
            modelName: 'Xenova/bge-large-en-v1.5',
            dbPath: './lancedb-bge/',
            maxFileSize: '209715200',
            hybridWeight: 0.7,
            device: 'cuda',
            dtype: 'fp16',
          },
        },
        null,
        2
      ),
      'utf8'
    )
  })

  afterAll(async () => {
    await rm(tmpDir, { recursive: true, force: true })
  })

  it('loads profiles and selects default', () => {
    const config = loadProfilesConfig(configPath)
    const selected = selectProfile(config.profiles)

    expect(selected).toBeTruthy()
    expect(selected?.name).toBe('default')
    expect(selected?.profile.modelName).toBe('Xenova/all-MiniLM-L6-v2')
  })

  it('selects named profile and parses numbers', () => {
    const config = loadProfilesConfig(configPath)
    const selected = selectProfile(config.profiles, 'bge-large')

    expect(selected).toBeTruthy()
    expect(selected?.profile.maxFileSize).toBe(209715200)
    expect(selected?.profile.hybridWeight).toBe(0.7)
    expect(selected?.profile.device).toBe('cuda')
    expect(selected?.profile.dtype).toBe('fp16')
  })

  it('throws for missing profile', () => {
    const config = loadProfilesConfig(configPath)
    expect(() => selectProfile(config.profiles, 'missing')).toThrow('Profile "missing" not found.')
  })
})
