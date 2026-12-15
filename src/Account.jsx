import { useState } from 'react'
import { useNavigate, Link } from 'react-router-dom'
import { useStore, useLoad, useAction, api, Status } from './store'

const values = e => Object.fromEntries(new FormData(e.target))

const Field = ({ label, name, type = 'text', value, required = true }) =>
  <label>{label}<input className="input" name={name} type={type} defaultValue={value} required={required} step={type === 'number' ? 'any' : undefined}/></label>

export function Auth() {
  const { user, signIn } = useStore()
  const nav = useNavigate()
  const [join, setJoin] = useState(false)
  const [state, run] = useAction()
  if (user) return <button className="alt" onClick={() => signIn(null)}>Log out {user.name}</button>
  const submit = e => {
    e.preventDefault()
    const d = values(e)
    if (join && d.password !== d.confirm) return run(() => { throw new Error('Passwords do not match') })
    run(async () => { signIn(await api(join ? '/register' : '/login', 'POST', d)); nav('/dashboard') })
  }
  return <form className="card max-w-md mx-auto space-y-3" onSubmit={submit}>
    <h1 className="text-2xl">{join ? 'Create account' : 'Log in'}</h1>
    {join ? <><Field label="Full name" name="name"/><Field label="Email" name="email" type="email"/><Field label="Mobile number" name="phone"/><Field label="City" name="city" required={false}/></>
      : <Field label="Email or mobile number" name="id"/>}
    <Field label="Password" name="password" type="password"/>
    {join && <Field label="Confirm password" name="confirm" type="password"/>}
    <Status {...state}/>
    <button className="btn" disabled={state.loading}>{join ? 'Register' : 'Log in'}</button>
    <button type="button" className="alt ml-2" onClick={() => setJoin(!join)}>{join ? 'I have an account' : 'Create account'}</button>
  </form>
}

function BikeForm({ bike = {}, done }) {
  const [state, run] = useAction()
  return <form className="card grid gap-3 md:grid-cols-2" onSubmit={e => {
    e.preventDefault()
    const d = values(e)
    run(async () => { await api('/bikes' + (bike.id ? '/' + bike.id : ''), bike.id ? 'PUT' : 'POST', { ...d, helmet: !!d.helmet, pillion: !!d.pillion }); done() }, 'Bike saved')
  }}>
    <Field label="Brand and model" name="model" value={bike.model}/><Field label="Registration number" name="reg_no" value={bike.reg_no}/>
    <Field label="Bike type" name="type" value={bike.type} required={false}/><Field label="Engine CC" name="cc" type="number" value={bike.cc} required={false}/>
    <label><input type="checkbox" name="helmet" defaultChecked={!!bike.helmet}/> I provide a passenger helmet</label>
    <label><input type="checkbox" name="pillion" required defaultChecked={!!bike.pillion}/> My bike legally seats one passenger</label>
    <button className="btn" disabled={state.loading}>{bike.id ? 'Save bike' : 'Add bike'}</button><Status {...state}/>
  </form>
}

const fields = [['from','Starting city'],['to','Destination city'],['pickup','Pickup location'],['drop','Drop location'],['date','Travel date','date'],['time','Departure time','time'],['price','Price per passenger (₹)','number'],['hours','Duration (hours)','number']]

function RideForm({ ride = {}, bikes, done }) {
  const [state, run] = useAction()
  return <form className="card grid gap-3 md:grid-cols-2" onSubmit={e => {
    e.preventDefault()
    const d = values(e)
    run(async () => { await api('/rides' + (ride.id ? '/' + ride.id : ''), ride.id ? 'PUT' : 'POST', d); done() }, 'Ride saved')
  }}>
    {fields.map(([n, l, t]) => <Field key={n} name={n} label={l} type={t} value={ride[n]}/>)}
    <label>Bike<select className="input" name="bike_id" defaultValue={ride.bike_id}>{bikes.map(b => <option key={b.id} value={b.id}>{b.model}</option>)}</select></label>
    <label>Instructions<textarea className="input" name="notes" defaultValue={ride.notes || ''}/></label>
    <button className="btn" disabled={state.loading || !bikes.length}>{ride.id ? 'Save ride' : 'Publish Ride'}</button><Status {...state}/>
  </form>
}

export function Publish() {
  const bikes = useLoad('/bikes')
  const nav = useNavigate()
  return <div className="space-y-4"><h1 className="text-2xl">Publish your ride</h1><Status {...bikes}/>
    {!bikes.loading && !bikes.data.length ? <><p>Add your bike first.</p><BikeForm done={bikes.reload}/></> : <RideForm bikes={bikes.data} done={() => nav('/dashboard')}/>}
  </div>
}

const Stat = ({ label, value }) => (
  <div className="rounded-2xl bg-navy p-4 text-white">
    <p className="text-sm font-semibold text-gold">{label}</p>
    <p className="text-right text-5xl font-extrabold">{String(value).padStart(2, '0')}</p>
  </div>
)

export function Dashboard() {
  const bikes = useLoad('/bikes'), rides = useLoad('/my-rides'), bookings = useLoad('/bookings'), notes = useLoad('/notifications')
  const [edit, setEdit] = useState({})
  const [state, run] = useAction()
  const refresh = () => { setEdit({}); [bikes, rides, bookings, notes].forEach(x => x.reload()) }
  const act = (path, method, body) => run(async () => { try { await api(path, method, body) } finally { refresh() } }, 'Updated')
  const button = (label, onClick, style = 'alt') => <button className={style} disabled={state.loading} onClick={onClick}>{label}</button>

  const today = new Date().toLocaleDateString('en-CA')
  const next = bookings.data
    .filter(b => b.status === 'Accepted' && b.date >= today)
    .sort((a, b) => a.date.localeCompare(b.date))[0]
  const days = next && Math.round((new Date(next.date) - new Date(today)) / 864e5)

  return <div className="space-y-4">
    <div className="grid gap-3 md:grid-cols-2">
      <div className="flex min-h-40 flex-col justify-end rounded-2xl bg-gradient-to-br from-neutral-900 to-neutral-600 p-5 text-white">
        {next ? <>
          <p className="text-4xl font-extrabold">{String(days).padStart(2, '0')}</p>
          <p className="font-semibold">Days To Go</p>
          <p className="text-lg">{next.from} to {next.to}</p>
          <p className="text-sm">{next.date}</p>
        </> : <>
          <p className="text-xl font-extrabold">No upcoming trip</p>
          <Link to="/search" className="text-orange underline">Find a ride</Link>
        </>}
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Stat label="Rides Published" value={rides.data.length}/>
        <Stat label="Open Seats" value={rides.data.reduce((n, r) => n + r.seats, 0)}/>
        <Stat label="Pending Requests" value={bookings.data.filter(b => !b.mine && b.status === 'Pending').length}/>
        <Stat label="Accepted Trips" value={bookings.data.filter(b => b.status === 'Accepted').length}/>
      </div>
    </div>
    <Status {...state}/><Status loading={bookings.loading} error={bikes.error || rides.error || bookings.error}/>

    <h2 className="text-2xl">Your bikes</h2>
    {bikes.data.map(b => <div key={b.id} className="card">{b.model}, {b.reg_no}, {b.verification} {button('Edit', () => setEdit({ bike: b }))}</div>)}
    {button('Add bike', () => setEdit({ bike: {} }))}
    {edit.bike && <BikeForm key={edit.bike.id || 'new'} bike={edit.bike} done={refresh}/>}

    <h2 className="text-2xl">Your published rides</h2>
    {rides.data.map(r => <div key={r.id} className="card flex flex-wrap gap-2"><Link to={'/ride/' + r.id} className="mr-auto">{r.from} to {r.to}, {r.date}, seats {r.seats}</Link>
      {button('Edit', () => setEdit({ ride: r }))}{button('Delete', () => act('/rides/' + r.id, 'DELETE'))}</div>)}
    {edit.ride && <RideForm key={edit.ride.id} ride={edit.ride} bikes={bikes.data} done={refresh}/>}

    <h2 className="text-2xl">Bookings and requests</h2>
    {!bookings.loading && !bookings.data.length && <p><Link to="/search" className="text-blue">Find your first ride</Link></p>}
    {bookings.data.map(b => { const set = status => () => act('/bookings/' + b.id, 'PATCH', { status })
      return <div key={b.id} className="card flex flex-wrap gap-2"><p className="mr-auto">{b.from} to {b.to}, {b.date}. {b.mine ? 'Rider: ' + b.rider : 'Passenger: ' + b.passenger}, pickup {b.pickup}. <b>{b.status}</b> {b.phone}</p>
        {!b.mine && b.status === 'Pending' && <>{button('Accept', set('Accepted'), 'btn')}{button('Reject', set('Rejected'))}</>}
        {!!b.mine && ['Pending','Accepted'].includes(b.status) && button('Cancel booking', set('Cancelled'))}</div> })}

    <h2 className="text-2xl">Notifications</h2>
    {notes.data.map(n => <p key={n.id}>{n.message}</p>)}
  </div>
}