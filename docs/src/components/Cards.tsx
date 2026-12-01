import type { ReactNode } from 'react'
import Link from '@docusaurus/Link'

export function CardGrid({ children }: { children: ReactNode }) {
  return <div className="doc-card-grid">{children}</div>
}

interface CardProps {
  title: string
  href?: string
  children?: ReactNode
}

export function Card({ title, href, children }: CardProps) {
  const body = (
    <>
      <p className="doc-card__title">{title}</p>
      {children && <div className="doc-card__body">{children}</div>}
    </>
  )
  return href ? (
    <Link className="doc-card doc-card--link" to={href}>
      {body}
    </Link>
  ) : (
    <div className="doc-card">{body}</div>
  )
}
