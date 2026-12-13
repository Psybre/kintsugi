"use client";

import { useEffect, useRef, useState, type CSSProperties, type ElementType, type ReactNode } from "react";

/** Fades/lifts its children in the first time they scroll into view. */
export function Reveal({
  children,
  as: Tag = "div",
  delay = 0,
  className = "",
}: {
  children: ReactNode;
  as?: ElementType;
  delay?: number;
  className?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, 0.18, true);
  return (
    <Tag
      className={`k-reveal ${className}`}
      data-visible={visible}
      ref={ref}
      style={{ "--k-delay": `${delay}ms` } as CSSProperties}
    >
      {children}
    </Tag>
  );
}

export function useInView(ref: React.RefObject<Element | null>, threshold = 0.2, once = false): boolean {
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (!entry) return;
        if (entry.isIntersecting) {
          setInView(true);
          if (once) io.disconnect();
        } else if (!once) setInView(false);
      },
      { threshold },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [ref, threshold, once]);
  return inView;
}

/** Display type that rises line by line from behind a mask. Each child string is one line. */
export function Lines({
  lines,
  as: Tag = "h2",
  className = "",
  delay = 0,
  id,
}: {
  lines: ReactNode[];
  as?: ElementType;
  className?: string;
  delay?: number;
  id?: string;
}) {
  const ref = useRef<HTMLElement>(null);
  const visible = useInView(ref, 0.3, true);
  return (
    <Tag className={`k-lines ${className}`} data-visible={visible} id={id} ref={ref} style={{ "--k-delay": `${delay}ms` } as CSSProperties}>
      {lines.map((line, i) => (
        <span key={i}>
          <span style={{ "--l": i } as CSSProperties}>{line}</span>
        </span>
      ))}
    </Tag>
  );
}

/** Section marker: roman numeral, label and a hairline that draws across. */
export function Mark({ n, label }: { n: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const visible = useInView(ref, 0.5, true);
  return (
    <div className="k-mark" data-visible={visible} ref={ref}>
      <span className="k-mark-n">{n}</span>
      <span>{label}</span>
      <span aria-hidden="true" className="k-mark-rule" />
    </div>
  );
}
