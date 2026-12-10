'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Activity, Menu, UserRoundPlus, UsersRound, X } from 'lucide-react';
import { useCloudStatus } from '@/lib/use-cloud-status';
import { PatientNavigation } from './patient-navigation';
import { useWorkspace } from './workspace-provider';

export function AppShell({ children }: { children: ReactNode }) {
  const { preview, href } = useWorkspace(), cloud = useCloudStatus(), path = usePathname();
  const patientPage = path.startsWith('/patients/') && path !== '/patients/new';
  const [menu, setMenu] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  function close() {
    setMenu(false);
    if (menu) toggle.current?.focus({ preventScroll: true });
  }
  useEffect(() => {
    if (!menu) return;
    function dismiss(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        setMenu(false);
        toggle.current?.focus({ preventScroll: true });
      }
    }
    window.addEventListener('keydown', dismiss);
    return () => window.removeEventListener('keydown', dismiss);
  }, [menu]);
  const connection = <span className="cloud-status" role="status" title={preview ? 'Fictional patient data' : cloud.message}><i style={{ background: cloud.color }}/>{cloud.label}</span>;
  return <>
    <a className="skip-link" href="#main-content">Skip to content</a>
    <header className="mobile-bar">
      <button ref={toggle} className="button" aria-controls="sidebar" aria-expanded={menu} aria-label="Toggle navigation"
        onClick={() => setMenu(!menu)}>{menu ? <X size={18}/> : <Menu size={18}/>}Menu</button>{connection}
    </header>
    {menu && <button className="scrim" tabIndex={-1} aria-label="Close navigation" onClick={close}/>}
    <aside id="sidebar" className={'sidebar' + (menu ? ' open' : '')} onBlur={event => {
      if (menu && event.relatedTarget && event.relatedTarget !== toggle.current && !event.currentTarget.contains(event.relatedTarget)) setMenu(false);
    }}>
      <Link href={href('/')} className="brand" onNavigate={close}><span className="brand-mark"><Activity size={26}/></span>Immortals</Link>
      <nav aria-label={patientPage ? 'Patient record' : 'Workspace'}>{patientPage ? <PatientNavigation close={close}/> : <>
        <span className="nav-label">Workspace</span>
        <Link className={'nav-item' + (path === '/' ? ' active' : '')} aria-current={path === '/' ? 'page' : undefined} href={href('/')} onNavigate={close}><UsersRound size={18}/>Patient directory</Link>
        <Link className={'nav-item' + (path === '/patients/new' ? ' active' : '')} aria-current={path === '/patients/new' ? 'page' : undefined} href={href('/patients/new')} onNavigate={close}><UserRoundPlus size={18}/>New patient</Link>
      </>}
      </nav>
      <div className="sidebar-status">{connection}</div>
    </aside>
    <div className="workspace">
      {preview && <div className="preview-notice">Preview workspace <span>·</span> Fictional patient data</div>}
      <main id="main-content" tabIndex={-1} className="page">{children}</main>
      <footer className="workspace-footer"><Activity size={15}/> Immortals <span>Patient monitoring</span></footer>
    </div>
  </>;
}
