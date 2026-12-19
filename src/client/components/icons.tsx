import type { ReactNode } from "react";

/** Inline stroke icons; they inherit `currentColor`. */

function Svg({ size = 20, sw = 1.8, children }: { size?: number; sw?: number; children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={sw}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

export const Icon = {
  Receipt: (p: { size?: number }) => (
    <Svg {...p}>
      <path d="M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </Svg>
  ),
  Camera: (p: { size?: number }) => (
    <Svg {...p}>
      <path d="M4 8h3l2-3h6l2 3h3v11H4z" />
      <circle cx="12" cy="13" r="3.5" />
    </Svg>
  ),
  Image: (p: { size?: number }) => (
    <Svg {...p}>
      <rect x="3.5" y="4.5" width="17" height="15" rx="2.5" />
      <circle cx="9" cy="10" r="1.8" />
      <path d="M20 16l-5-5-8 8.5" />
    </Svg>
  ),
  Back: (p: { size?: number }) => (
    <Svg size={22} {...p}>
      <path d="M15 5l-7 7 7 7" />
    </Svg>
  ),
  Chevron: (p: { size?: number }) => (
    <Svg size={18} {...p}>
      <path d="M9 5l7 7-7 7" />
    </Svg>
  ),
  Arrow: (p: { size?: number }) => (
    <Svg size={18} sw={2} {...p}>
      <path d="M5 12h14M13 6l6 6-6 6" />
    </Svg>
  ),
  Check: (p: { size?: number }) => (
    <Svg size={16} sw={2.4} {...p}>
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </Svg>
  ),
  Plus: (p: { size?: number }) => (
    <Svg size={16} sw={2} {...p}>
      <path d="M12 5v14M5 12h14" />
    </Svg>
  ),
  Close: (p: { size?: number }) => (
    <Svg size={16} sw={2} {...p}>
      <path d="M6 6l12 12M18 6L6 18" />
    </Svg>
  ),
  Lock: (p: { size?: number }) => (
    <Svg size={18} {...p}>
      <rect x="5" y="11" width="14" height="9" rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </Svg>
  ),
  Link: (p: { size?: number }) => (
    <Svg size={18} {...p}>
      <path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" />
      <path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" />
    </Svg>
  ),
  Phone: (p: { size?: number }) => (
    <Svg size={16} {...p}>
      <rect x="7" y="3" width="10" height="18" rx="2.5" />
      <path d="M11 18h2" />
    </Svg>
  ),
  Bell: (p: { size?: number }) => (
    <Svg size={18} {...p}>
      <path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z" />
      <path d="M10 20.5a2 2 0 0 0 4 0" />
    </Svg>
  ),
  Alert: (p: { size?: number }) => (
    <Svg size={16} sw={2} {...p}>
      <path d="M12 4l9 16H3z" />
      <path d="M12 10v4M12 17.5v.01" />
    </Svg>
  ),
  Pencil: (p: { size?: number }) => (
    <Svg size={18} {...p}>
      <path d="M4 20h4L19 9l-4-4L4 16z" />
    </Svg>
  ),
};
