// Answers the data and storage requests of a page from the demo rows. Nothing reaches the local
// database: reads come from memory, read marks are accepted and forgotten, other writes are refused.

const CORS = {
  'access-control-allow-origin': '*',
  'access-control-expose-headers': 'content-range',
}

/** The subset of PostgREST filters the apps use. Unknown filters are ignored. */
function applyFilters(rows, params) {
  let result = rows
  for (const [column, filter] of params) {
    if (['select', 'order', 'limit', 'offset', 'or', 'and'].includes(column)) continue
    const separator = filter.indexOf('.')
    const operator = filter.slice(0, separator)
    const value = filter.slice(separator + 1)
    const compare = (test) =>
      (result = result.filter((row) => !(column in row) || test(row[column])))
    if (operator === 'eq') compare((cell) => String(cell) === value)
    else if (operator === 'neq') compare((cell) => String(cell) !== value)
    else if (operator === 'is') compare((cell) => String(cell) === value)
    else if (operator === 'gte') compare((cell) => cell !== null && String(cell) >= value)
    else if (operator === 'gt') compare((cell) => cell !== null && String(cell) > value)
    else if (operator === 'lte') compare((cell) => cell !== null && String(cell) <= value)
    else if (operator === 'lt') compare((cell) => cell !== null && String(cell) < value)
    else if (operator === 'in') {
      const list = value.slice(1, -1).split(',')
      compare((cell) => list.includes(String(cell)))
    } else if (operator === 'not' && value === 'is.null') compare((cell) => cell !== null)
  }
  // `or` is only used for the two directions of one conversation.
  const either = params.get('or')
  if (either) result = result.filter((row) => either.includes(row.client_id))
  return result
}

function applyOrder(rows, order) {
  if (!order) return rows
  const [column, direction] = order.split(',')[0].split('.')
  const sign = direction === 'desc' ? -1 : 1
  return [...rows].sort(
    (a, b) => sign * (a[column] < b[column] ? -1 : a[column] > b[column] ? 1 : 0)
  )
}

/** A neutral figure instead of a photograph: the pictures show no real person. */
function poseSvg(url) {
  const earlier = /poses\/[235]-|photos\/29-/.test(url)
  const side = url.includes('side')
  const width = side ? 50 : earlier ? 96 : 84
  const ground = earlier ? '#e4e4de' : '#d9dbe0'
  const figure = earlier ? '#a9a99d' : '#8f94a3'
  const legs = side ? [132, 138] : [112, 154]
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 400"><rect width="300" height="400" fill="${ground}"/><g fill="${figure}"><circle cx="150" cy="62" r="27"/><rect x="${150 - width / 2}" y="96" width="${width}" height="142" rx="30"/><rect x="${legs[0]}" y="222" width="34" height="150" rx="16"/><rect x="${legs[1]}" y="222" width="34" height="150" rx="16"/></g></svg>`
}

export async function mockApi(page, data, role) {
  const rowsOf = (table) =>
    table === 'messages' ? data.messagesFor[role] : (data.tables[table] ?? [])

  await page.route('**/rest/v1/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.continue()
    const url = new URL(request.url())
    const target = url.pathname.split('/rest/v1/')[1]
    const json = (body, status = 200, headers = {}) =>
      route.fulfill({ status, json: body, headers: { ...CORS, ...headers } })

    if (target === 'rpc/is_coach') return json(role === 'coach')
    if (target.startsWith('rpc/')) return json(data.rpc[target.slice(4)] ?? null)
    if (request.method() === 'PATCH') return json([])
    if (!['GET', 'HEAD'].includes(request.method())) {
      return json({ message: 'read only', code: '42501' }, 403)
    }

    const all = applyOrder(
      applyFilters(rowsOf(target), url.searchParams),
      url.searchParams.get('order')
    )
    const rows = all.slice(0, Number(url.searchParams.get('limit') ?? all.length))
    const range = { 'content-range': `0-${Math.max(0, rows.length - 1)}/${all.length}` }
    if (request.method() === 'HEAD') {
      return route.fulfill({ status: 200, body: '', headers: { ...CORS, ...range } })
    }
    if ((request.headers().accept ?? '').includes('pgrst.object')) {
      return rows[0]
        ? json(rows[0])
        : json({ code: 'PGRST116', message: 'no rows', details: 'The result contains 0 rows' }, 406)
    }
    return json(rows, 200, range)
  })

  await page.route('**/storage/v1/object/**', async (route) => {
    const request = route.request()
    if (request.method() === 'OPTIONS') return route.continue()
    if (request.method() === 'POST') {
      const signed = (path) => `/object/sign/${path}?token=demo`
      const { paths } = request.postDataJSON() ?? {}
      const body = paths
        ? paths.map((path) => ({ path, error: null, signedURL: signed(path) }))
        : { signedURL: signed(request.url().split('/object/sign/')[1]) }
      return route.fulfill({ json: body, headers: CORS })
    }
    return route.fulfill({ contentType: 'image/svg+xml', body: poseSvg(request.url()) })
  })
}
