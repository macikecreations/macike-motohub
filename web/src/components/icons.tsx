import type { ReactNode, SVGProps } from 'react'

type IconProps = SVGProps<SVGSVGElement> & { size?: number }

function Icon({ size = 20, children, ...props }: IconProps & { children: ReactNode }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      {...props}
    >
      {children}
    </svg>
  )
}

export function IconDashboard(props: IconProps) {
  return (
    <Icon {...props}>
      <rect x="3" y="3" width="7" height="9" rx="1" />
      <rect x="14" y="3" width="7" height="5" rx="1" />
      <rect x="14" y="12" width="7" height="9" rx="1" />
      <rect x="3" y="16" width="7" height="5" rx="1" />
    </Icon>
  )
}

export function IconLog(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 5v14M5 12h14" />
    </Icon>
  )
}

export function IconHistory(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 7v5l3 2" />
    </Icon>
  )
}

export function IconBike(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="6" cy="17" r="3" />
      <circle cx="18" cy="17" r="3" />
      <path d="M9 17h6M12 8l3 4M12 8H8l-2 4h5" />
    </Icon>
  )
}

export function IconTrip(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 12h16M14 6l6 6-6 6" />
    </Icon>
  )
}

export function IconFuel(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M6 4h8v16H6zM14 8h2l2 4v8h-4" />
      <path d="M9 8h2v4H9z" />
    </Icon>
  )
}

export function IconService(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M14.7 6.3a4 4 0 0 0-5.4 5.4L4 17v3h3l5.3-5.3a4 4 0 0 0 5.4-5.4l-2.1 2.1-3.3-3.3 2.1-2.1z" />
    </Icon>
  )
}

export function IconDailyKm(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M4 18V6M8 18V10M12 18V8M16 18V12M20 18V4" />
    </Icon>
  )
}

export function IconIncome(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3v18M7 8c0-2 2-3 5-3s5 1 5 3-2 3-5 4-5 2-5 4 2 3 5 3 5-1 5-3" />
    </Icon>
  )
}

export function IconExpense(props: IconProps) {
  return (
    <Icon {...props}>
      <path d="M12 3v18M17 8c0-2-2-3-5-3s-5 1-5 3 2 3 5 4 5 2 5 4-2 3-5 3-5-1-5-3" />
    </Icon>
  )
}

export function IconOdometer(props: IconProps) {
  return (
    <Icon {...props}>
      <circle cx="12" cy="12" r="9" />
      <path d="M12 8v4l3 2" />
      <path d="M8 12h.01M16 12h.01" />
    </Icon>
  )
}
