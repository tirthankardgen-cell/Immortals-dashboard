'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Activity, ArrowLeft, AudioLines, ChevronRight, ClipboardList, HeartPulse, Menu, UserRound, UserRoundPlus, UsersRound, X } from 'lucide-react';
import { useCloudStatus } from '@/lib/use-cloud-status';
import { useWorkspace } from './workspace-provider';

export function AppShell({ children }: { children: ReactNode }) {
  const { preview, href } = useWorkspace(), cloud = useCloudStatus(), path = usePathname();
  const patientPage = path.startsWith('/patients/') && path !== '/patients/new';
  const [menu, setMenu] = useState(false);
  const close = () => setMenu(false);
  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    {menu && <button className="scrim" aria-label="Close navigation" onClick={close}/>}
    <aside className={'sidebar' + (menu ? ' open' : '')} aria-label="Main navigation">
      <Link href={href('/')} className="brand" onClick={close}><span className="brand-mark"><Activity size={26}/></span>Immortals</Link>
      <nav><span className="nav-label">Workspace</span>
        <Link className={'nav-item' + (path === '/' ? ' active' : '')} href={href('/')} onClick={close}><UsersRound size={18}/>Patient directory</Link>
        <Link className={'nav-item' + (path === '/patients/new' ? ' active' : '')} href={href('/patients/new')} onClick={close}><UserRoundPlus size={18}/>New patient</Link>
        {patientPage && <><span className="nav-label">Patient record</span>{[
          { id: 'information', label: 'Patient profile', icon: UserRound }, { id: 'overview', label: 'Latest readings', icon: HeartPulse },
          { id: 'history', label: 'Visit history', icon: ClipboardList }, { id: 'transcripts', label: 'Transcription', icon: AudioLines },
        ].map(item => <a key={item.id} className="nav-item" href={'#' + item.id} onClick={close}><item.icon size={17}/>{item.label}</a>)}</>}
      </nav>
      {patientPage && <Link href={href('/')} onClick={close} className="nav-return"><ArrowLeft size={15}/>Back to directory</Link>}
    </aside>
    <div className="workspace">
      <header className="topbar"><div className="breadcrumbs"><button className="icon-button mobile-menu" aria-label="Toggle navigation" aria-expanded={menu} onClick={() => setMenu(!menu)}>{menu ? <X size={18}/> : <Menu size={18}/>}</button>
        <span>Workspace</span><ChevronRight size={13}/><Link href={href('/')}>Patients</Link>
        {path !== '/' && <><ChevronRight size={13}/><strong>{patientPage ? 'Patient record' : 'New patient'}</strong></>}</div>
        <span className="cloud-status" role="status" title={cloud.message}><i style={{ background: cloud.color }}/>{cloud.label}</span>
      </header>
      {preview && <div className="preview-notice">Preview workspace <span>·</span> Fictional patient data</div>}
      <main id="main-content" className="page">{children}</main>
      <footer className="workspace-footer"><Activity size={15}/> Immortals <span>Patient monitoring</span></footer>
    </div>
  </>;
}
