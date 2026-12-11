import type { ReactNode } from "react";

/** Original line icons, drawn on a 24 px grid. */
const PATHS = {
  back: <path d="M14.5 5.5 8 12l6.5 6.5" />,
  layers: <path d="m12 4 8.5 4.5L12 13 3.5 8.5 12 4Zm-8.5 8.5L12 17l8.5-4.5M3.5 16.5 12 21l8.5-4.5" />,
  random: (
    <path d="M4 7h3.5c4 0 5 10 9 10H20m-3-3 3 3-3 3M4 17h3.5c1.4 0 2.4-1.2 3.2-2.7M20 7h-3.5c-1.4 0-2.4 1.2-3.2 2.7M17 4l3 3-3 3" />
  ),
  preview: (
    <>
      <path d="M3 12s3.2-6 9-6 9 6 9 6-3.2 6-9 6-9-6-9-6Z" />
      <circle cx="12" cy="12" r="2.6" />
    </>
  ),
  export: <path d="M12 15V4.5M8 8.5l4-4 4 4M5 13.5V19h14v-5.5" />,
  more: <path d="M5.5 12h.01M12 12h.01M18.5 12h.01" strokeWidth="3" />,
  undo: <path d="m8.5 5.5-4 4 4 4M5 9.5h8.5a5 5 0 0 1 0 10H10" />,
  redo: <path d="m15.5 5.5 4 4-4 4M19 9.5h-8.5a5 5 0 0 0 0 10H14" />,
  camera: (
    <>
      <path d="M4 8.5v-3A1.5 1.5 0 0 1 5.5 4h3M15.5 4h3A1.5 1.5 0 0 1 20 5.5v3M20 15.5v3a1.5 1.5 0 0 1-1.5 1.5h-3M8.5 20h-3A1.5 1.5 0 0 1 4 18.5v-3" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  rotate: <path d="M19.5 12a7.5 7.5 0 1 1-2.3-5.4M17.5 3.5v3.3h-3.3" />,
  straighten: <path d="M12 3.5v13M8.5 7 12 3.5 15.5 7M6 20.5h12" />,
  background: (
    <>
      <rect x="4" y="4.5" width="16" height="15" rx="3" />
      <path d="m4.5 17 5-5 4 4 2.5-2.5 3.5 3.5" />
      <circle cx="15.5" cy="9" r="1.3" />
    </>
  ),
  clear: <path d="M5 7h14M9.5 7V4.5h5V7M7 7l.8 12.5h8.4L17 7" />,
  collapse: <path d="m6 9 6 6 6-6" />,
  hidden: <path d="M4 4l16 16M9.5 6.4C10.3 6.1 11.1 6 12 6c5.8 0 9 6 9 6s-.9 1.7-2.6 3.3M6.3 7.9C4.2 9.6 3 12 3 12s3.2 6 9 6c1.3 0 2.5-.3 3.5-.8" />,
  up: <path d="m6 15 6-6 6 6" />,
  down: <path d="m6 9 6 6 6-6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
} satisfies Record<string, ReactNode>;

export type IconName = keyof typeof PATHS;

export function Icon({ name, className = "size-5" }: { name: IconName; className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      {PATHS[name]}
    </svg>
  );
}
