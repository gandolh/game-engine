import type { ReactNode } from 'react'
import Link from '@docusaurus/Link'
import Heading from '@theme/Heading'

interface Action {
  text: string
  link: string
  variant?: 'primary' | 'secondary' | 'minimal'
}

interface Props {
  title: string
  tagline?: ReactNode
  actions?: Action[]
}

const variantClass = {
  primary: 'button button--primary button--lg',
  secondary: 'button button--secondary button--lg',
  minimal: 'doc-hero__minimal',
}

export default function Hero({ title, tagline, actions = [] }: Props) {
  return (
    <header className="doc-hero">
      <Heading as="h1" className="doc-hero__title">
        {title}
      </Heading>
      {tagline && <p className="doc-hero__tagline">{tagline}</p>}
      {actions.length > 0 && (
        <div className="doc-hero__actions">
          {actions.map((a) => (
            <Link key={a.text} className={variantClass[a.variant ?? 'primary']} to={a.link}>
              {a.text}
            </Link>
          ))}
        </div>
      )}
    </header>
  )
}
