import Link from 'next/link'
import Image from 'next/image'
import { redirect } from 'next/navigation'
import { ArrowLeft } from 'lucide-react'
import { createClient } from '@/utils/supabase/server'
import { isAdminUser } from '@/lib/security'
import ProductIntelligenceDashboard from './ProductIntelligenceDashboard'

export const dynamic = 'force-dynamic'

export default async function ProductIntelligencePage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/auth/login?next=/admin/product-intelligence')
  if (!isAdminUser(user)) redirect('/dashboard')

  return (
    <main className="pi-shell">
      <header className="pi-header">
        <Link className="pi-brand" href="/admin"><Image src="/logo.png" alt="Palama" width={23} height={23} /> PALAMA</Link>
        <div className="pi-crumb">Admin <span>/</span> Product Intelligence</div>
        <Link className="pi-back" href="/admin"><ArrowLeft size={14} /> Admin console</Link>
      </header>
      <ProductIntelligenceDashboard />
      <style>{`
        .pi-shell { min-height:100vh; background:radial-gradient(ellipse 75% 38% at 50% -8%,rgba(255,255,255,.055),transparent 70%),#000; color:#f4f4f5; }
        .pi-header { height:62px; display:flex; align-items:center; gap:24px; padding:0 28px; border-bottom:1px solid rgba(255,255,255,.09); position:sticky; top:0; z-index:20; background:rgba(0,0,0,.86); backdrop-filter:blur(16px); }
        .pi-brand { display:flex; align-items:center; gap:9px; color:white; text-decoration:none; font-size:.9rem; font-weight:650; letter-spacing:.04em; }
        .pi-crumb { color:#a1a1aa; font-size:.82rem; flex:1; }
        .pi-crumb span { color:#52525b; margin:0 8px; }
        .pi-back { display:inline-flex; align-items:center; gap:7px; height:34px; padding:0 12px; border-radius:999px; border:1px solid rgba(255,255,255,.14); color:#e4e4e7; text-decoration:none; font-size:.78rem; }
        @media(max-width:640px) { .pi-header { padding:0 14px; gap:12px; } .pi-crumb { font-size:.72rem; } .pi-back { padding:0 9px; } }
      `}</style>
    </main>
  )
}
