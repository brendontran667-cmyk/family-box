import { check } from './auth.js'
function valid(s) {
  let ok = (x, ks) => ks.every((k) => Number.isFinite(x[k]) && x[k] >= 0 && x[k] <= 1e8),
    group = (a) =>
      Array.isArray(a) &&
      a.every(
        (x) =>
          typeof x.name === 'string' && typeof x.id === 'string' && /^[a-zA-Z0-9-]+$/.test(x.id),
      ) &&
      new Set(a.map((x) => x.id)).size === a.length
  return (
    typeof s.name === 'string' &&
    ok(s, ['common']) &&
    [s.services, s.packs, s.modes].every(group) &&
    s.services.length &&
    s.modes.length &&
    s.services.every((x) => ok(x, ['r', 'min', 'w', 'mat'])) &&
    s.modes.every(
      (x) =>
        ok(x, ['k', 't', 'rate', 'fee', 'trip', 'fixed', 'per', 'material']) &&
        [0, 1].includes(x.material) &&
        typeof x.on === 'boolean' &&
        ['list', 'sale', 'cost'].includes(x.basis) &&
        x.rate <= 100 &&
        (x.basis === 'cost' || x.k + x.t <= 100),
    ) &&
    s.packs.every(
      (p) =>
        ok(p, ['q', 'z', 'w', 'r']) &&
        Number.isInteger(p.q) &&
        Number.isInteger(p.z) &&
        s.modes.some((m) => m.id === p.mode) &&
        Array.isArray(p.items) &&
        p.items.length &&
        p.items.every(
          (x) =>
            Number.isInteger(x.n) &&
            x.n > 0 &&
            x.n <= 10000 &&
            s.services.some((v) => v.id === x.s),
        ),
    )
  )
}

export async function profitWorkspace(store, uid, body, now) {
  const path = 'profitWorkspaces/' + encodeURIComponent(uid)
  const current = await store.snapshot(path)
  const version = current?.data.version ?? 0
  if (!body)
    return {
      version,
      updated: current?.data.updated ?? null,
      workspace: current ? JSON.parse(current.data.payload) : null,
    }
  const { workspace } = body
  let ok = false
  try {
    ok =
      Array.isArray(workspace.plans) &&
      workspace.plans.length &&
      Number.isInteger(workspace.i) &&
      workspace.plans[workspace.i] &&
      workspace.plans.every(valid)
  } catch {
    /* malformed nested objects */
  }
  check(ok, 400, 'Kịch bản hoặc đơn giá không hợp lệ.')
  const payload = JSON.stringify(workspace)
  check(
    new TextEncoder().encode(payload).length <= 900000,
    413,
    'Dữ liệu quá lớn. Hãy sao lưu và giảm số kịch bản.',
  )
  if (payload === current?.data.payload) return { version, updated: current.data.updated }
  check(version === body.version, 409, 'Kịch bản đã được sửa trên thiết bị khác.')
  // The update tag also guards the interval between the snapshot and the commit.
  await store.commit([
    [path, { version: version + 1, updated: now, payload }, current?.time ?? false],
  ])
  return { version: version + 1, updated: now }
}
