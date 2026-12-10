import type {SVGProps} from 'react'

type IconProps = SVGProps<SVGSVGElement> & {size?: number}

function base(size: number, props: SVGProps<SVGSVGElement>) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.85,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    'aria-hidden': true as const,
    ...props,
  }
}

export function UploadCloudIcon({size = 22, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M4 14.9A7 7 0 1 1 15.7 8h1.8a4.5 4.5 0 0 1 2.5 8.2"/>
    <path d="M12 12v9"/>
    <path d="m16 16-4-4-4 4"/>
  </svg>
}

export function FileSpreadsheetIcon({size = 16, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/>
    <path d="M14 2v4a2 2 0 0 0 2 2h4"/>
    <path d="M8 13h2"/>
    <path d="M14 13h2"/>
    <path d="M8 17h2"/>
    <path d="M14 17h2"/>
  </svg>
}

export function ShieldCheckIcon({size = 15, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>
    <path d="m9 12 2 2 4-4"/>
  </svg>
}

export function DownloadIcon({size = 16, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
    <polyline points="7 10 12 15 17 10"/>
    <line x1="12" x2="12" y1="15" y2="3"/>
  </svg>
}

export function CheckCircle2Icon({size = 16, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <circle cx="12" cy="12" r="10"/>
    <path d="m9 12 2 2 4-4"/>
  </svg>
}

export function SparklesIcon({size = 16, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M9.937 15.5A2 2 0 0 0 8.5 14.063l-6.135-1.582a.5.5 0 0 1 0-.962L8.5 9.936A2 2 0 0 0 9.937 8.5l1.582-6.135a.5.5 0 0 1 .963 0L14.063 8.5A2 2 0 0 0 15.5 9.937l6.135 1.581a.5.5 0 0 1 0 .964L15.5 14.063a2 2 0 0 0-1.437 1.437l-1.582 6.135a.5.5 0 0 1-.963 0z"/>
  </svg>
}

export function AlertTriangleIcon({size = 16, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3"/>
    <path d="M12 9v4"/>
    <path d="M12 17h.01"/>
  </svg>
}

export function GlobeIcon({size = 15, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <circle cx="12" cy="12" r="10"/>
    <path d="M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20"/>
    <path d="M2 12h20"/>
  </svg>
}

export function CopyIcon({size = 15, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <rect width="14" height="14" x="8" y="8" rx="2" ry="2"/>
    <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2"/>
  </svg>
}

export function CheckIcon({size = 15, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M20 6 9 17l-5-5"/>
  </svg>
}

export function XIcon({size = 16, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M18 6 6 18"/>
    <path d="m6 6 12 12"/>
  </svg>
}

export function RotateCcwIcon({size = 15, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/>
    <path d="M3 3v5h5"/>
  </svg>
}

export function FileCodeIcon({size = 15, ...props}: IconProps) {
  return <svg {...base(size, props)}>
    <path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z"/>
    <path d="M14 2v4a2 2 0 0 0 2 2h4"/>
    <path d="m10 13-2 2 2 2"/>
    <path d="m14 17 2-2-2-2"/>
  </svg>
}
