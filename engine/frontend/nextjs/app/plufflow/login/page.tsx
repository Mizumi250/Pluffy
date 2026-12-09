'use client'
// ============================================================
// ARKZEN GENERATED PAGE — plufflow/login
// Layout: +guest | Auth guard: false | Guest-only: true
// DO NOT EDIT DIRECTLY. Edit the tatemono file instead.
// Generated: 2026-12-09T15:23:10.728Z
// ============================================================

import React, { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Acc } from '../components/Acc'
import { GlobeView } from '../components/GlobeView'
import { LeadDrawer } from '../components/LeadDrawer'
import { OutreachPanel } from '../components/OutreachPanel'
import { useArkzenRouter } from '@/arkzen/core/adapters/router'
import { GuestLayout } from '@/arkzen/core/layouts/GuestLayout'
import { arkzenFetch, setActiveTatemono, useAuthStore } from '@/arkzen/core/stores/authStore'

// Page component code (from @arkzen:page:login)
const LoginPage = () => {
  const router = useArkzenRouter()
  const { login, isLoading } = useAuthStore()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    try {
      await login(email, password)
      router.push('/plufflow/dashboard')
    } catch (err: any) {
      setError(err?.message ?? 'Sign in failed')
    }
  }
  return (
    <div className="pf pf-frame" style={{ display: 'grid', placeItems: 'center' }}>
      <form onSubmit={submit} className="pf-login">
        <h1 style={{ fontSize: 28, fontWeight: 600 }}>Plufflow</h1>
        <label>Email<input className="pf-input" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></label>
        <label>Password<input className="pf-input" type="password" required value={password} onChange={(e) => setPassword(e.target.value)} /></label>
        {error && <p role="alert" style={{ color: '#b3261e' }}>{error}</p>}
        <button className="pf-btn primary" style={{ justifyContent: 'center' }} disabled={isLoading}>{isLoading ? 'Signing in' : 'Sign in'}</button>
      </form>
    </div>
  )
}

// Wrapper for animation + layout
const ArkzenPage_Plufflow_Login = () => {
  const pageRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!pageRef.current) return
    // Animations are managed by the page or not defined
  }, [])

  return (
    <GuestLayout guestOnly={true}>
      <motion.div
        ref={pageRef}
        variants={{}}
        initial="initial"
        animate="animate"
        exit="exit"
      >
        <LoginPage />
      </motion.div>
    </GuestLayout>
  )
}

export default ArkzenPage_Plufflow_Login
