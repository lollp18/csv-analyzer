// SignupPage.jsx (React-Komponente für Next.js - export default)
// Verwende Tailwind CSS. Füge diese Datei z.B. in /components/SignupPage.jsx ein
"use client";
import React, { useState } from 'react'

export default function SignupPage() {
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [success, setSuccess] = useState(null)

  function validate() {
    if (!name.trim()) return 'Name ist erforderlich.'
    if (!/^\S+@\S+\.\S+$/.test(email)) return 'Ungültige E-Mail.'
    if (password.length < 8) return 'Passwort muss mindestens 8 Zeichen lang sein.'
    if (password !== confirm) return 'Passwörter stimmen nicht überein.'
    return null
  }

  function passwordStrength(pw) {
    let score = 0
    if (pw.length >= 8) score++
    if (/[A-Z]/.test(pw)) score++
    if (/[0-9]/.test(pw)) score++
    if (/[^A-Za-z0-9]/.test(pw)) score++
    return score // 0..4
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    const v = validate()
    if (v) { setError(v); return }
    setLoading(true)
    try {
      const res = await fetch('/api/auth/signup', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, password })
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data?.message || 'Fehler')
      setSuccess('Registrierung erfolgreich. Du kannst dich jetzt einloggen.')
      setName(''); setEmail(''); setPassword(''); setConfirm('')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const strength = passwordStrength(password)
  const strengthLabel = ['Sehr schwach','Schwach','OK','Gut','Stark'][strength]

  return (
    <div className="max-w-md mx-auto mt-12 p-10 bg-white rounded-2xl shadow-xl">
      <h1 className="text-2xl font-semibold mb-4">Registrieren</h1>

      {error && <div className="mb-3 text-sm text-red-700 bg-red-100 p-2 rounded">{error}</div>}
      {success && <div className="mb-3 text-sm text-green-800 bg-green-100 p-2 rounded">{success}</div>}

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium mb-1">Name</label>
          <input value={name} onChange={e => setName(e.target.value)} className="w-full border rounded px-3 py-2" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">E‑Mail</label>
          <input value={email} onChange={e => setEmail(e.target.value)} className="w-full border rounded px-3 py-2" />
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Passwort</label>
          <input type="password" value={password} onChange={e => setPassword(e.target.value)} className="w-full border rounded px-3 py-2" />
          <div className="flex items-center justify-between text-xs mt-2">
            <div>Stärke: <strong>{strengthLabel}</strong></div>
            <div className="flex-1 ml-3 h-2 bg-gray-100 rounded overflow-hidden">
              <div style={{ width: `${(strength/4)*100}%` }} className="h-full bg-gradient-to-r from-green-400 to-green-600"></div>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium mb-1">Passwort bestätigen</label>
          <input type="password" value={confirm} onChange={e => setConfirm(e.target.value)} className="w-full border rounded px-3 py-2" />
        </div>

        <button disabled={loading} className="w-full py-2 rounded-lg bg-blue-600 text-white font-medium hover:opacity-95">
          {loading ? 'Bitte warten...' : 'Registrieren'}
        </button>
      </form>

      <p className="text-xs text-gray-500 mt-4">Hinweis: Dies ist ein Beispiel. Ersetze die API-Route mit deiner Datenbank/Prisma/Whatever.</p>
    </div>
  )
}


/*
  API-Route (Next.js pages API) - /pages/api/auth/signup.js
  -> Kopiere diese Datei nach /pages/api/auth/signup.js
  -> In Produktionsprojekten: benutze eine echte DB (Prisma / MongoDB / Supabase), und sichere CORS/Rate-limits.
*/

// pages/api/auth/signup.js

/*
import bcrypt from 'bcryptjs'

// Achtung: das folgende ist ein Minimal-Beispiel / In-Memory-Store.
// In echten Projekten NICHT verwenden: benutze stattdessen eine Datenbank.

const users = new Map() // email -> { name, email, passwordHash }

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' })
  const { name, email, password } = req.body || {}
  if (!name || !email || !password) return res.status(400).json({ message: 'Fehlende Felder' })

  if (users.has(email)) return res.status(409).json({ message: 'E-Mail bereits registriert' })

  // Hash pw
  const salt = await bcrypt.genSalt(10)
  const hash = await bcrypt.hash(password, salt)

  const user = { name, email, passwordHash: hash, createdAt: new Date().toISOString() }
  users.set(email, user)

  // Return sanitized user
  return res.status(201).json({ message: 'OK', user: { name: user.name, email: user.email } })
}
*/

/*
  Beispiel mit Prisma (Kurzskizze)

  // 1) installiere: npm i @prisma/client prisma bcryptjs
  // 2) prisma schema: model User { id Int @id @default(autoincrement()) name String email String @unique password String createdAt DateTime @default(now()) }
  // 3) Use in API route:

import bcrypt from 'bcryptjs'
import prisma from '../../../lib/prisma' // deine prisma-client-Instanz

export default async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).json({ message: 'Method not allowed' })
  const { name, email, password } = req.body || {}
  if (!name || !email || !password) return res.status(400).json({ message: 'Fehlende Felder' })

  const exists = await prisma.user.findUnique({ where: { email } })
  if (exists) return res.status(409).json({ message: 'E-Mail bereits registriert' })

  const hash = await bcrypt.hash(password, 10)
  const user = await prisma.user.create({ data: { name, email, password: hash } })
  return res.status(201).json({ message: 'OK', user: { id: user.id, email: user.email, name: user.name } })
}

*/


/*
  Anleitung (kurz):
  1) Tailwind in Next.js einrichten (falls noch nicht): https://tailwindcss.com/docs/guides/nextjs
  2) Komponenten-Datei importieren und in /pages/signup.js oder in app/router als Client-Komponente verwenden.
  3) API-Route (/pages/api/auth/signup.js) hinzufügen.
  4) Ersetze den In-Memory-Store mit einer echten DB (Prisma/Supabase/Mongo).
  5) Optional: E-Mail-Verifizierung, Rate limit, Recaptcha, Logging.
*/
