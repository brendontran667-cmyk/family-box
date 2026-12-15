import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { randomBytes } from 'node:crypto'
export function database(path = ':memory:') {
  const db = new DatabaseSync(path)
  if (!db.prepare("SELECT name FROM sqlite_master WHERE name='customers'").get())
    db.exec(readFileSync(new URL('../backend/drizzle/0001_booking.sql', import.meta.url), 'utf8'))
  if (!db.prepare("SELECT name FROM sqlite_master WHERE name='business'").get())
    db.exec(readFileSync(new URL('../backend/drizzle/0002_business.sql', import.meta.url), 'utf8'))
  const DB = {
    prepare(sql) {
      const stmt = db.prepare(sql)
      let params = []
      return {
        bind(...args) {
          params = args
          return this
        },
        first() {
          return stmt.get(...params) || null
        },
        all() {
          return { results: stmt.all(...params) }
        },
        run() {
          return stmt.run(...params)
        },
      }
    },
    batch(stmts) {
      db.exec('BEGIN')
      try {
        const result = stmts.map((s) => s.run())
        db.exec('COMMIT')
        return result
      } catch (e) {
        db.exec('ROLLBACK')
        throw e
      }
    },
  }
  const images = new Map()
  return {
    BUCKET: {
      async put(key, bytes) {
        images.set(key, bytes.slice())
      },
      async get(key) {
        return images.has(key) ? { body: images.get(key).slice() } : null
      },
      async delete(keys) {
        for (const key of keys) images.delete(key)
      },
    },
    DB,
    AUTH_KEY: randomBytes(32).toString('hex'),
    OWNER_EMAIL: 'owner@example.test',
    LOCAL_ORIGIN: 'http://127.0.0.1:5188',
  }
}
