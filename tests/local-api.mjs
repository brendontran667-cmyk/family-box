import { createServer } from 'node:http'
import worker from '../backend/worker.js'
import { database } from './db.mjs'
const env = database()
createServer(async (req, res) => {
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const body = chunks.length ? Buffer.concat(chunks) : undefined
  const headers = new Headers(req.headers)
  headers.delete('oai-authenticated-user-id')
  headers.delete('oai-authenticated-user-email')
  const result = await worker.fetch(
    new Request('http://127.0.0.1:8788' + req.url, { headers, method: req.method, body }),
    env,
  )
  res.writeHead(result.status, Object.fromEntries(result.headers))
  res.end(Buffer.from(await result.arrayBuffer()))
}).listen(8788, '127.0.0.1', () => console.log('FamilyBox test API http://127.0.0.1:8788'))
