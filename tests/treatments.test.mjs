import { test } from 'node:test'
import assert from 'node:assert/strict'
import { tnServices } from '../backend/tn-catalog.js'
import { settings, saveSettings, publicConfig } from '../backend/business.js'
import { database } from './db.mjs'
test('legacy menu adopts all 12 original procedures without reseeding or changing merchant prices', async () => {
  const env = database(),
    c = await settings(env)
  const items = tnServices(5)
  c.services.push(...items)
  const combo = items.find((s) => s.id === 39)
  combo.spa = [799000]
  combo.home = [899000]
  combo.description = 'Tùy chỉnh'
  await env.DB.prepare('INSERT INTO business(id,version,config) VALUES(1,7,?)')
    .bind(JSON.stringify(c))
    .run()
  const loaded = await settings(env)
  assert.equal(loaded.services.filter((x) => x.steps?.length).length, 12)
  const v = loaded.services.find((s) => s.id === 39)
  assert.equal(v.steps.length, 11)
  assert.equal(v.steps[0].vi, 'Đả huyệt body khô')
  assert.equal(loaded.services.find((s) => s.id === 40).steps.length, 24)
  const { steps, homeAddon, homeBody, ...before } = v
  assert.equal(homeBody, true)
  assert.equal(homeAddon, false)
  assert.deepEqual(before, JSON.parse(JSON.stringify(combo)))
  v.steps = []
  await saveSettings(env, loaded)
  const after = publicConfig(await settings(env)).services[39]
  assert.equal(after.spa[0], 799000)
  assert.deepEqual(after.steps, [])
  assert.equal(after.description, 'Tùy chỉnh')
})
