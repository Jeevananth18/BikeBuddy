import express from 'express'
import { DatabaseSync } from 'node:sqlite'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
import { mkdirSync, readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
const { DB_FILE, JWT_SECRET, PORT = 4000 } = process.env
if (!JWT_SECRET) throw new Error('Set JWT_SECRET in .env')
const dbPath = resolve(DB_FILE || fileURLToPath(new URL('./bikebuddy.sqlite', import.meta.url)))
mkdirSync(dirname(dbPath), { recursive: true })
const db = new DatabaseSync(dbPath)
db.exec('PRAGMA foreign_keys = ON; PRAGMA journal_mode = WAL;')
db.exec(readFileSync(new URL('./schema.sql', import.meta.url), 'utf8'))
const app = express()
app.use(express.json())
const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
function q(sql, args = []) {
  const statement = db.prepare(sql)
  if (/^\s*(SELECT|WITH)\b/i.test(sql)) return statement.all(...args)
  const result = statement.run(...args)
  return { insertId: Number(result.lastInsertRowid), affectedRows: result.changes }
}
const need = (b = {}, keys) => keys.map(k => String(b[k] ?? '').trim() || fail(400, k + ' is required'))
const notify = (user, msg) => q('INSERT INTO notifications(user_id,message) VALUES(?,?)', [user, msg])
function tx(work) {
  db.exec('BEGIN IMMEDIATE')
  try {
    const out = work()
    db.exec('COMMIT')
    return out
  } catch (e) {
    db.exec('ROLLBACK')
    throw e
  }
}
const auth = (req, res, next) => {
  try { req.uid = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET).id } catch { return res.status(401).json({ error: 'Please log in' }) }
  next()
}
const session = id => ({ token: jwt.sign({ id }, JWT_SECRET, { expiresIn: '1d' }), user: q('SELECT id,name,is_rider FROM users WHERE id=?', [id])[0] })

app.post('/api/register', async (req, res) => {
  const [name, email, phone] = need(req.body, ['name', 'email', 'phone'])
  const password = String(req.body.password || '')
  if (password.length < 8 || password.length > 72) fail(400, 'Password must be 8 to 72 characters')
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{10}$/.test(phone)) fail(400, 'Enter a valid email and 10-digit phone')
  const r = q('INSERT INTO users(name,email,phone,password_hash,city) VALUES(?,?,?,?,?)', [name, email.toLowerCase(), phone, await bcrypt.hash(password, 10), req.body.city || null])
  res.status(201).json(session(r.insertId))
})
app.post('/api/login', async (req, res) => {
  const [id, password] = need(req.body, ['id', 'password'])
  const [u] = q('SELECT * FROM users WHERE email=? OR phone=?', [id.toLowerCase(), id])
  if (!u || !await bcrypt.compare(password, u.password_hash)) fail(401, 'Wrong login or password')
  res.json(session(u.id))
})

const bikeValues = b => {
  const [model, reg] = need(b, ['model', 'reg_no'])
  if (!b.pillion) fail(400, 'Confirm the bike legally seats one passenger')
  return [model, reg.toUpperCase(), b.type || null, Number(b.cc) || null, Number(!!b.helmet), 1]
}
app.get('/api/bikes', auth, async (req, res) => res.json(await q('SELECT * FROM bikes WHERE user_id=?', [req.uid])))
app.post('/api/bikes', auth, async (req, res) => {
  const r = await q('INSERT INTO bikes(model,reg_no,type,cc,helmet,pillion,user_id) VALUES(?,?,?,?,?,?,?)', [...bikeValues(req.body), req.uid])
  await q('UPDATE users SET is_rider=1 WHERE id=?', [req.uid])
  res.status(201).json({ id: r.insertId })
})
app.put('/api/bikes/:id', auth, async (req, res) => {
  const r = await q("UPDATE bikes SET model=?,reg_no=?,type=?,cc=?,helmet=?,pillion=?,verification='unverified' WHERE id=? AND user_id=?", [...bikeValues(req.body), req.params.id, req.uid])
  if (!r.affectedRows) fail(404, 'Bike not found')
  res.json({ ok: true })
})

const RIDES = `SELECT r.id,r.rider_id,r.bike_id,u.name AS rider,r.src AS "from",r.dest AS "to",r.pickup,r.drop_at AS "drop",r.ride_date AS date,
 r.ride_time AS time,r.price,r.hours,r.notes,r.seats,b.model AS bike,b.helmet,
 COALESCE((SELECT ROUND(AVG(v.rating),1) FROM reviews v JOIN bookings k ON k.id=v.booking_id JOIN rides x ON x.id=k.ride_id WHERE x.rider_id=u.id AND v.author_id<>u.id),'New') rating
 FROM rides r JOIN users u ON u.id=r.rider_id JOIN bikes b ON b.id=r.bike_id WHERE r.status='open'`
app.get('/api/rides', async (req, res) => {
  const { from = '', to = '', date = '' } = req.query
  res.json(q(RIDES + " AND r.seats>0 AND r.ride_date>=date('now','localtime') AND r.src LIKE ? AND r.dest LIKE ? AND (?='' OR r.ride_date=?) ORDER BY r.ride_date,r.ride_time",
    [`%${from.trim()}%`, `%${to.trim()}%`, date, date || null]))
})
app.get('/api/my-rides', auth, async (req, res) => res.json(await q(RIDES + ' AND r.rider_id=?', [req.uid])))
app.get('/api/rides/:id', async (req, res) => {
  const [r] = q(RIDES + ' AND r.id=?', [req.params.id])
  r ? res.json(r) : fail(404, 'Ride not found')
})
function rideValues(b, uid) {
  const v = need(b, ['from', 'to', 'pickup', 'drop', 'date', 'time', 'price', 'hours', 'bike_id'])
  if (!(Number(b.price) > 0) || !(Number(b.hours) > 0)) fail(400, 'Price and duration must be positive')
  if (new Date(`${b.date}T${b.time}`) <= new Date()) fail(400, 'Departure must be in the future')
  if (!q('SELECT id FROM bikes WHERE id=? AND user_id=?', [b.bike_id, uid]).length) fail(400, 'Choose one of your bikes')
  return [...v, b.notes || null]
}
app.post('/api/rides', auth, async (req, res) => {
  const r = q('INSERT INTO rides(src,dest,pickup,drop_at,ride_date,ride_time,price,hours,bike_id,notes,rider_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [...rideValues(req.body, req.uid), req.uid])
  res.status(201).json({ id: r.insertId })
})
function lockOwnRide(id, uid) {
  const [r] = q("SELECT * FROM rides WHERE id=? AND rider_id=? AND status='open'", [id, uid])
  return r || fail(404, 'Ride not found')
}
app.put('/api/rides/:id', auth, async (req, res) => {
  tx(() => {
    lockOwnRide(req.params.id, req.uid)
    if (q("SELECT id FROM bookings WHERE ride_id=? AND status IN ('Pending','Accepted')", [req.params.id]).length) fail(409, 'A ride with active requests cannot be edited')
    q('UPDATE rides SET src=?,dest=?,pickup=?,drop_at=?,ride_date=?,ride_time=?,price=?,hours=?,bike_id=?,notes=? WHERE id=?', [...rideValues(req.body, req.uid), req.params.id])
  })
  res.json({ ok: true })
})
app.delete('/api/rides/:id', auth, async (req, res) => {
  tx(() => {
    lockOwnRide(req.params.id, req.uid)
    for (const b of q("SELECT passenger_id FROM bookings WHERE ride_id=? AND status IN ('Pending','Accepted')", [req.params.id])) notify(b.passenger_id, 'A ride you requested was cancelled')
    q("UPDATE bookings SET status='Cancelled' WHERE ride_id=? AND status IN ('Pending','Accepted')", [req.params.id])
    q("UPDATE rides SET status='cancelled' WHERE id=?", [req.params.id])
  })
  res.json({ ok: true })
})

app.post('/api/bookings', auth, async (req, res) => {
  const [rideId, pickup] = need(req.body, ['ride_id', 'pickup'])
  if (req.body.helmet !== true) fail(400, 'Confirm you will wear a helmet')
  const id = tx(() => {
    const [r] = q("SELECT * FROM rides WHERE id=? AND status='open' AND datetime(ride_date || ' ' || ride_time)>datetime('now','localtime')", [rideId])
    if (!r) fail(404, 'Ride not available')
    if (r.rider_id === req.uid) fail(400, 'You cannot book your own ride')
    if (r.seats < 1) fail(409, 'No seat left')
    const clash = q("SELECT k.id FROM bookings k JOIN rides x ON x.id=k.ride_id WHERE k.passenger_id=? AND k.status IN ('Pending','Accepted') AND x.ride_date=?", [req.uid, r.ride_date])
    if (clash.length) fail(409, 'You already have a request on this date')
    const out = q('INSERT INTO bookings(ride_id,passenger_id,pickup) VALUES(?,?,?)', [r.id, req.uid, pickup])
    notify(r.rider_id, 'New seat request')
    return out.insertId
  })
  res.status(201).json({ id })
})
app.get('/api/bookings', auth, async (req, res) => res.json(await q(
  `SELECT k.id,k.pickup,k.status,r.src AS "from",r.dest AS "to",r.ride_date AS date,p.name AS passenger,d.name AS rider,k.passenger_id=? AS mine,
   CASE WHEN k.status='Accepted' THEN CASE WHEN k.passenger_id=? THEN d.phone ELSE p.phone END ELSE NULL END AS phone
   FROM bookings k JOIN rides r ON r.id=k.ride_id JOIN users p ON p.id=k.passenger_id JOIN users d ON d.id=r.rider_id
   WHERE k.passenger_id=? OR r.rider_id=? ORDER BY k.id DESC`, Array(4).fill(req.uid))))
app.patch('/api/bookings/:id', auth, async (req, res) => {
  const { status } = req.body
  tx(() => {
    const [first] = q('SELECT ride_id FROM bookings WHERE id=?', [req.params.id])
    if (!first) fail(404, 'Booking not found')
    const [r] = q('SELECT * FROM rides WHERE id=?', [first.ride_id])
    const [k] = q('SELECT * FROM bookings WHERE id=?', [req.params.id])
    const cancel = status === 'Cancelled' && k.passenger_id === req.uid && ['Pending', 'Accepted'].includes(k.status)
    const decide = ['Accepted', 'Rejected'].includes(status) && r.rider_id === req.uid && k.status === 'Pending'
    if (!cancel && !decide) fail(409, 'That change is not allowed')
    if (status === 'Accepted') {
      if (r.seats < 1 || r.status !== 'open') fail(409, 'No seat left')
      q('UPDATE rides SET seats=seats-1 WHERE id=?', [r.id])
    }
    if (cancel && k.status === 'Accepted') q('UPDATE rides SET seats=seats+1 WHERE id=?', [r.id])
    q('UPDATE bookings SET status=? WHERE id=?', [status, k.id])
    notify(cancel ? r.rider_id : k.passenger_id, `Booking ${status.toLowerCase()}: ${r.src} to ${r.dest}`)
  })
  res.json({ ok: true })
})
app.get('/api/notifications', auth, async (req, res) => res.json(await q('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 10', [req.uid])))
app.use((err, req, res, next) => {
  const sqliteErrors = {
    5: 'The local database is busy. Please retry.',
    8: 'The local database is read-only. Check its file permissions.',
    14: 'Cannot open the local database file. Check DB_FILE and its folder permissions.'
  }
  const duplicate = err.errcode === 1555 || err.errcode === 2067
  const status = duplicate ? 409 : err.status || (sqliteErrors[err.errcode] ? 503 : 500)
  if (status >= 500) console.error(err)
  res.status(status).json({ error: duplicate ? 'Email, phone or registration already used' : sqliteErrors[err.errcode] || (status === 500 ? 'Server error' : err.message) })
})
app.listen(PORT, () => console.log('API on ' + PORT))
