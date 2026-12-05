import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { useLanguage } from '@/lib/language-context'

const steps = [
  { id: 'home', title: 'Your home', description: 'See your daily goal and a recommended lesson.', path: '/dashboard', action: 'Open dashboard' },
  { id: 'lessons', title: 'Learn letters', description: 'Choose a lesson and see each six-dot pattern before trying it.', path: '/lessons', action: 'Open lessons' },
  { id: 'practice', title: 'Try a pattern', description: 'Use keys 1 to 6 or the dot buttons, then press Enter or Check pattern. Repeat the spoken prompt whenever you need it.', path: '/practice', action: 'Open practice' },
  { id: 'progress', title: 'Check your progress', description: 'See your attempts and which letters are ready for review.', path: '/progress', action: 'Open progress' },
  { id: 'settings', title: 'Set your preferences', description: 'Choose whether to hear spoken guidance and set a daily goal.', path: '/settings', action: 'Open settings' },
] as const

export function WalkthroughPage() {
  const { t } = useLanguage()
  return <div className="route-page walkthrough-page">
    <div className="page-intro">
      <h1>{t('Find your way around sixdots.')}</h1>
      <p>{t('Start here, then open any area when you are ready.')}</p>
    </div>
    <nav className="walkthrough-toc" aria-label={t('On this page')}>
      <strong>{t('On this page')}</strong>
      <ol>{steps.map(step => <li key={step.id}><a href={`#${step.id}`}>{t(step.title)}</a></li>)}</ol>
    </nav>
    <div className="walkthrough-steps">
      {steps.map((step, index) => <section id={step.id} key={step.id} aria-labelledby={`${step.id}-title`}>
        <span className="walkthrough-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
        <div>
          <h2 id={`${step.id}-title`}>{t(step.title)}</h2>
          <p>{t(step.description)}</p>
          <Link className="text-link" to={step.path}>{t(step.action)} <ArrowRight size={17} aria-hidden="true" /></Link>
        </div>
      </section>)}
    </div>
  </div>
}
