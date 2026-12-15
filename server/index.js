import express from 'express'
import mysql from 'mysql2/promise'
import bcrypt from 'bcryptjs'
import jwt from 'jsonwebtoken'
const { DB_HOST, DB_USER, DB_PASSWORD, DB_NAME, JWT_SECRET, PORT = 4000 } = process.env
if (!JWT_SECRET) throw new Error('Set JWT_SECRET in .env')
const db = mysql.createPool({ host: DB_HOST, user: DB_USER, password: DB_PASSWORD, database: DB_NAME, dateStrings: true, decimalNumbers: true })
const app = express()
app.use(express.json())
const fail = (status, message) => { throw Object.assign(new Error(message), { status }) }
const q = async (sql, args = [], c = db) => (await c.execute(sql, args))[0]
const need = (b = {}, keys) => keys.map(k => String(b[k] ?? '').trim() || fail(400, k + ' is required'))
const notify = (c, user, msg) => q('INSERT INTO notifications(user_id,message) VALUES(?,?)', [user, msg], c)
async function tx(work) {
  const c = await db.getConnection()
  try {
    await c.query('SET TRANSACTION ISOLATION LEVEL READ COMMITTED')
    await c.beginTransaction()
    const out = await work(c); await c.commit(); return out
  } catch (e) { await c.rollback(); throw e } finally { c.release() }
}
const auth = (req, res, next) => {
  try { req.uid = jwt.verify(req.headers.authorization?.split(' ')[1], JWT_SECRET).id } catch { return res.status(401).json({ error: 'Please log in' }) }
  next()
}
const session = async id => ({ token: jwt.sign({ id }, JWT_SECRET, { expiresIn: '1d' }), user: (await q('SELECT id,name,is_rider FROM users WHERE id=?', [id]))[0] })

app.post('/api/register', async (req, res) => {
  const [name, email, phone] = need(req.body, ['name', 'email', 'phone'])
  const password = String(req.body.password || '')
  if (password.length < 8 || password.length > 72) fail(400, 'Password must be 8 to 72 characters')
  if (!/^\S+@\S+\.\S+$/.test(email) || !/^\d{10}$/.test(phone)) fail(400, 'Enter a valid email and 10-digit phone')
  const r = await q('INSERT INTO users(name,email,phone,password_hash,city) VALUES(?,?,?,?,?)', [name, email.toLowerCase(), phone, await bcrypt.hash(password, 10), req.body.city || null])
  res.status(201).json(await session(r.insertId))
})
app.post('/api/login', async (req, res) => {
  const [id, password] = need(req.body, ['id', 'password'])
  const [u] = await q('SELECT * FROM users WHERE email=? OR phone=?', [id.toLowerCase(), id])
  if (!u || !await bcrypt.compare(password, u.password_hash)) fail(401, 'Wrong login or password')
  res.json(await session(u.id))
})

const bikeValues = b => {
  const [model, reg] = need(b, ['model', 'reg_no'])
  if (!b.pillion) fail(400, 'Confirm the bike legally seats one passenger')
  return [model, reg.toUpperCase(), b.type || null, Number(b.cc) || null, !!b.helmet, true]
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

const RIDES = `SELECT r.id,r.rider_id,r.bike_id,u.name rider,r.src \`from\`,r.dest \`to\`,r.pickup,r.drop_at \`drop\`,r.ride_date date,
 TIME_FORMAT(r.ride_time,'%H:%i') time,r.price,r.hours,r.notes,r.seats,b.model bike,b.helmet,
 COALESCE((SELECT ROUND(AVG(v.rating),1) FROM reviews v JOIN bookings k ON k.id=v.booking_id JOIN rides x ON x.id=k.ride_id WHERE x.rider_id=u.id AND v.author_id<>u.id),'New') rating
 FROM rides r JOIN users u ON u.id=r.rider_id JOIN bikes b ON b.id=r.bike_id WHERE r.status='open'`
app.get('/api/rides', async (req, res) => {
  const { from = '', to = '', date = '' } = req.query
  res.json(await q(RIDES + " AND r.seats>0 AND r.ride_date>=CURDATE() AND r.src LIKE ? AND r.dest LIKE ? AND (?='' OR r.ride_date=?) ORDER BY r.ride_date,r.ride_time",
    [`%${from.trim()}%`, `%${to.trim()}%`, date, date || null]))
})
app.get('/api/my-rides', auth, async (req, res) => res.json(await q(RIDES + ' AND r.rider_id=?', [req.uid])))
app.get('/api/rides/:id', async (req, res) => {
  const [r] = await q(RIDES + ' AND r.id=?', [req.params.id])
  r ? res.json(r) : fail(404, 'Ride not found')
})
async function rideValues(b, uid, c) {
  const v = need(b, ['from', 'to', 'pickup', 'drop', 'date', 'time', 'price', 'hours', 'bike_id'])
  if (!(Number(b.price) > 0) || !(Number(b.hours) > 0)) fail(400, 'Price and duration must be positive')
  if (new Date(`${b.date}T${b.time}`) <= new Date()) fail(400, 'Departure must be in the future')
  if (!(await q('SELECT id FROM bikes WHERE id=? AND user_id=?', [b.bike_id, uid], c)).length) fail(400, 'Choose one of your bikes')
  return [...v, b.notes || null]
}
app.post('/api/rides', auth, async (req, res) => {
  const r = await q('INSERT INTO rides(src,dest,pickup,drop_at,ride_date,ride_time,price,hours,bike_id,notes,rider_id) VALUES(?,?,?,?,?,?,?,?,?,?,?)', [...await rideValues(req.body, req.uid), req.uid])
  res.status(201).json({ id: r.insertId })
})
// Every seat or ride change locks the ride row first, so requests run one at a time per ride.
async function lockOwnRide(c, id, uid) {
  const [r] = await q("SELECT * FROM rides WHERE id=? AND rider_id=? AND status='open' FOR UPDATE", [id, uid], c)
  return r || fail(404, 'Ride not found')
}
app.put('/api/rides/:id', auth, async (req, res) => {
  await tx(async c => {
    await lockOwnRide(c, req.params.id, req.uid)
    if ((await q("SELECT id FROM bookings WHERE ride_id=? AND status IN ('Pending','Accepted')", [req.params.id], c)).length) fail(409, 'A ride with active requests cannot be edited')
    await q('UPDATE rides SET src=?,dest=?,pickup=?,drop_at=?,ride_date=?,ride_time=?,price=?,hours=?,bike_id=?,notes=? WHERE id=?', [...await rideValues(req.body, req.uid, c), req.params.id], c)
  })
  res.json({ ok: true })
})
app.delete('/api/rides/:id', auth, async (req, res) => {
  await tx(async c => {
    await lockOwnRide(c, req.params.id, req.uid)
    for (const b of await q("SELECT passenger_id FROM bookings WHERE ride_id=? AND status IN ('Pending','Accepted')", [req.params.id], c)) await notify(c, b.passenger_id, 'A ride you requested was cancelled')
    await q("UPDATE bookings SET status='Cancelled' WHERE ride_id=? AND status IN ('Pending','Accepted')", [req.params.id], c)
    await q("UPDATE rides SET status='cancelled' WHERE id=?", [req.params.id], c)
  })
  res.json({ ok: true })
})

app.post('/api/bookings', auth, async (req, res) => {
  const [rideId, pickup] = need(req.body, ['ride_id', 'pickup'])
  if (req.body.helmet !== true) fail(400, 'Confirm you will wear a helmet')
  const id = await tx(async c => {
    const [r] = await q("SELECT * FROM rides WHERE id=? AND status='open' AND TIMESTAMP(ride_date,ride_time)>NOW() FOR UPDATE", [rideId], c)
    if (!r) fail(404, 'Ride not available')
    if (r.rider_id === req.uid) fail(400, 'You cannot book your own ride')
    if (r.seats < 1) fail(409, 'No seat left')
    await q('SELECT id FROM users WHERE id=? FOR UPDATE', [req.uid], c)
    const clash = await q("SELECT k.id FROM bookings k JOIN rides x ON x.id=k.ride_id WHERE k.passenger_id=? AND k.status IN ('Pending','Accepted') AND x.ride_date=?", [req.uid, r.ride_date], c)
    if (clash.length) fail(409, 'You already have a request on this date')
    const out = await q('INSERT INTO bookings(ride_id,passenger_id,pickup) VALUES(?,?,?)', [r.id, req.uid, pickup], c)
    await notify(c, r.rider_id, 'New seat request')
    return out.insertId
  })
  res.status(201).json({ id })
})
app.get('/api/bookings', auth, async (req, res) => res.json(await q(
  `SELECT k.id,k.pickup,k.status,r.src \`from\`,r.dest \`to\`,r.ride_date date,p.name passenger,d.name rider,k.passenger_id=? mine,
   IF(k.status='Accepted',IF(k.passenger_id=?,d.phone,p.phone),NULL) phone
   FROM bookings k JOIN rides r ON r.id=k.ride_id JOIN users p ON p.id=k.passenger_id JOIN users d ON d.id=r.rider_id
   WHERE k.passenger_id=? OR r.rider_id=? ORDER BY k.id DESC`, Array(4).fill(req.uid))))
app.patch('/api/bookings/:id', auth, async (req, res) => {
  const { status } = req.body
  await tx(async c => {
    const [first] = await q('SELECT ride_id FROM bookings WHERE id=?', [req.params.id], c)
    if (!first) fail(404, 'Booking not found')
    const [r] = await q('SELECT * FROM rides WHERE id=? FOR UPDATE', [first.ride_id], c)
    const [k] = await q('SELECT * FROM bookings WHERE id=? FOR UPDATE', [req.params.id], c)
    const cancel = status === 'Cancelled' && k.passenger_id === req.uid && ['Pending', 'Accepted'].includes(k.status)
    const decide = ['Accepted', 'Rejected'].includes(status) && r.rider_id === req.uid && k.status === 'Pending'
    if (!cancel && !decide) fail(409, 'That change is not allowed')
    if (status === 'Accepted') {
      if (r.seats < 1 || r.status !== 'open') fail(409, 'No seat left')
      await q('UPDATE rides SET seats=seats-1 WHERE id=?', [r.id], c)
    }
    if (cancel && k.status === 'Accepted') await q('UPDATE rides SET seats=seats+1 WHERE id=?', [r.id], c)
    await q('UPDATE bookings SET status=? WHERE id=?', [status, k.id], c)
    await notify(c, cancel ? r.rider_id : k.passenger_id, `Booking ${status.toLowerCase()}: ${r.src} to ${r.dest}`)
  })
  res.json({ ok: true })
})
app.get('/api/notifications', auth, async (req, res) => res.json(await q('SELECT * FROM notifications WHERE user_id=? ORDER BY id DESC LIMIT 10', [req.uid])))
app.use((err, req, res, next) => {
  const status = err.code === 'ER_DUP_ENTRY' ? 409 : err.status || 500
  if (status === 500) console.error(err)
  res.status(status).json({ error: err.code === 'ER_DUP_ENTRY' ? 'Email, phone or registration already used' : status === 500 ? 'Server error' : err.message })
})
app.listen(PORT, () => console.log('API on ' + PORT))
