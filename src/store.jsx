import { createContext, useContext, useState, useEffect, useCallback } from 'react'
const Ctx = createContext()
export const useStore = () => useContext(Ctx)
export async function api(path, method = 'GET', body) {
  const token = JSON.parse(localStorage.getItem('bb') || 'null')?.token
  const r = await fetch('/api' + path, { method, headers: { 'Content-Type': 'application/json', ...(token && { Authorization: 'Bearer ' + token }) }, body: body && JSON.stringify(body) })
  const data = await r.json().catch(() => ({ error: 'Server unavailable' }))
  if (r.status === 401 && token) { localStorage.removeItem('bb'); location.assign('/login') }
  if (!r.ok) throw new Error(data.error)
  return data
}
export function useLoad(path) {
  const [state, set] = useState({ loading: true, data: [] })
  const reload = useCallback(() => api(path).then(data => set({ data })).catch(e => set({ data: [], error: e.message })), [path])
  useEffect(() => { set({ loading: true, data: [] }); reload() }, [reload])
  return { ...state, reload }
}
export function Status({ loading, error, success }) {
  return <>{loading && <p role="status">Loading…</p>}{error && <p role="alert" className="text-red-600">{error}</p>}{success && <p role="status" className="text-green-700">{success}</p>}</>
}
export function useAction() {
  const [state, set] = useState({})
  const run = async (work, success) => {
    set({ loading: true })
    try { await work(); set({ success }) } catch (e) { set({ error: e.message }) }
  }
  return [state, run]
}
export function Provider({ children }) {
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('bb') || 'null')?.user)
  const signIn = s => { s ? localStorage.setItem('bb', JSON.stringify(s)) : localStorage.removeItem('bb'); setUser(s?.user) }
  return <Ctx.Provider value={{ user, signIn }}>{children}</Ctx.Provider>
}
