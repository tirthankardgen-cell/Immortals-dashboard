'use client';
import Link from 'next/link';
import { usePathname, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { ArrowLeft, AudioLines, ClipboardList, HeartPulse, UserRound } from 'lucide-react';
import { useWorkspace } from './workspace-provider';

const sections = [
  { id: 'information', label: 'Patient profile', icon: UserRound },
  { id: 'overview', label: 'Latest readings', icon: HeartPulse },
  { id: 'history', label: 'Visit history', icon: ClipboardList },
  { id: 'transcripts', label: 'Transcription', icon: AudioLines },
] as const;
type Section = (typeof sections)[number]['id'];
const findSection = (value: string | null) => sections.find(item => item.id === value)?.id;

export function usePatientNavigation() {
  const path = usePathname(), params = useSearchParams();
  function sectionHref(id: Section) {
    const query = new URLSearchParams(params.toString());
    query.set('section', id);
    return `${path}?${query}`;
  }
  return { section: findSection(params.get('section')) ?? 'information', sectionHref };
}

export function PatientNavigation({ close }: { close: () => void }) {
  const { href } = useWorkspace(), { section, sectionHref } = usePatientNavigation();
  const path = usePathname();
  useEffect(() => {
    // Bookmarks from the scrolling record used a fragment for the section.
    function openBookmark() {
      const url = new URL(window.location.href), id = findSection(url.hash.slice(1));
      if (!id) return;
      url.searchParams.set('section', id);
      url.hash = '';
      window.history.replaceState(null, '', url);
    }
    openBookmark();
    window.addEventListener('hashchange', openBookmark);
    return () => window.removeEventListener('hashchange', openBookmark);
  }, [path]);

  return <>
    <Link className="nav-return" href={href('/')} onNavigate={close}><ArrowLeft size={16}/>Back to directory</Link>
    <span className="nav-label">Patient record</span>
    {sections.map(({ id, label, icon: Icon }) => <Link key={id} href={sectionHref(id)}
      className={'nav-item' + (section === id ? ' active' : '')} aria-current={section === id ? 'page' : undefined}
      onNavigate={() => { close(); window.scrollTo(0, 0); }}><Icon size={17}/>{label}</Link>)}
  </>;
}
