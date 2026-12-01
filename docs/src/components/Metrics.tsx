import styles from './Metrics.module.css'

interface Item {
  v: string
  unit?: string
  k: string
}

export default function Metrics({ items }: { items: Item[] }) {
  return (
    <div className={styles.metrics}>
      {items.map((it) => (
        <div className={styles.metric} key={it.k}>
          <div className={styles.v}>
            {it.v}
            {it.unit && <span className={styles.u}>{it.unit}</span>}
          </div>
          <div className={styles.k}>{it.k}</div>
        </div>
      ))}
    </div>
  )
}
