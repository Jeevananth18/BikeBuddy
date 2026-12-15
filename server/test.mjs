import assert from 'node:assert/strict'
const call = async (method, path, body, token) => {
  const r = await fetch('http://localhost:4000/api' + path, { method, headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token }, body: body && JSON.stringify(body) })
  return { status: r.status, ...{ data: await r.json() } }
}
const ok = (r, s = 200) => (assert.equal(r.status, s, JSON.stringify(r.data)), r.data)
const n = Date.now() % 1e8
const users = []
for (const i of [0, 1, 2]) users.push(ok(await call('POST', '/register', { name: 'T' + i, email: `t${n}${i}@x.in`, phone: `9${n}`.padEnd(9, '0') + i, password: 'password123' }), 201).token)
const [rider, a, b] = users
ok(await call('POST', '/login', { id: `t${n}0@x.in`, password: 'password123' }))
ok(await call('GET', '/bikes'), 401)
const bike = { model: 'Yamaha MT-15', reg_no: 'TN' + n, pillion: true }
const { id: bike_id } = ok(await call('POST', '/bikes', bike, rider), 201)
ok(await call('PUT', '/bikes/' + bike_id, { ...bike, helmet: true }, rider)); ok(await call('GET', '/bikes', null, rider))
const ride = { from: 'Erode', to: 'Salem', pickup: 'A', drop: 'B', date: '2030-01-01', time: '08:00', price: 100, hours: 2, bike_id }
const { id } = ok(await call('POST', '/rides', ride, rider), 201)
ok(await call('PUT', '/rides/' + id, { ...ride, price: 120 }, rider))
ok(await call('GET', '/rides?from=Erode&to=Salem&date=2030-01-01')); ok(await call('GET', '/rides/' + id)); ok(await call('GET', '/my-rides', null, rider))
const book = t => call('POST', '/bookings', { ride_id: id, pickup: 'A', helmet: true }, t)
const twice = await Promise.all([book(a), book(a)])
assert.deepEqual(twice.map(r => r.status).sort(), [201, 409])
const first = twice.find(r => r.status === 201).data.id
const second = ok(await book(b), 201).id
const both = await Promise.all([first, second].map(k => call('PATCH', '/bookings/' + k, { status: 'Accepted' }, rider)))
assert.deepEqual(both.map(r => r.status).sort(), [200, 409])
assert.equal(ok(await call('GET', '/rides/' + id)).seats, 0)
const won = both[0].status === 200 ? 0 : 1
ok(await call('PATCH', '/bookings/' + [first, second][won], { status: 'Cancelled' }, [a, b][won]))
assert.equal(ok(await call('GET', '/rides/' + id)).seats, 1)
ok(await call('PATCH', '/bookings/' + [first, second][1 - won], { status: 'Rejected' }, rider))
ok(await call('GET', '/bookings', null, a)); ok(await call('GET', '/notifications', null, rider))
ok(await call('DELETE', '/rides/' + id, null, rider))
console.log('All API tests passed')
