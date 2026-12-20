import type { SVGProps } from "react";

export type IconName = "overview" | "control" | "history" | "users" | "fan" | "motor" | "temperature" | "humidity" | "vibration" | "logout" | "arrow" | "chevron" | "check" | "alert";

export function Icon({ name, size = 20, ...props }: { name: IconName; size?: number } & SVGProps<SVGSVGElement>) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true as const, ...props };
  const paths: Record<IconName, React.ReactNode> = {
    overview: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    control: <><path d="M4 21v-7m0-4V3m8 18v-9m0-4V3m8 18v-5m0-4V3"/><path d="M2 14h4m4-6h4m4 8h4"/></>,
    history: <><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5m4-1v5l3 2"/></>,
    users: <><path d="M16 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="10" cy="7" r="4"/><path d="M20 8v6m3-3h-6"/></>,
    fan: <><circle cx="12" cy="12" r="2"/><path d="M12 10c-1-4 0-7 2.7-7 2.1 0 3 2.1 1.4 4.4L13.5 11M14 12c4-1 7 0 7 2.7 0 2.1-2.1 3-4.4 1.4L13 13.5M12 14c1 4 0 7-2.7 7-2.1 0-3-2.1-1.4-4.4L10.5 13M10 12c-4 1-7 0-7-2.7 0-2.1 2.1-3 4.4-1.4L11 10.5"/></>,
    motor: <><rect x="5" y="6" width="14" height="12" rx="2"/><path d="M2 10v4m20-4v4M8 6V4m8 2V4m-8 14v2m8-2v2m-5-7h2"/></>,
    temperature: <><path d="M14 14.8V5a3 3 0 0 0-6 0v9.8a5 5 0 1 0 6 0Z"/><path d="M11 11v6"/></>,
    humidity: <><path d="M12 3.5S5.5 11 5.5 15.5a6.5 6.5 0 0 0 13 0C18.5 11 12 3.5 12 3.5Z"/><path d="M9 16a3 3 0 0 0 3 3"/></>,
    vibration: <><path d="M2 12h3l2.2-6 4.2 12 3.2-9 2.1 6H22"/></>,
    logout: <><path d="M10 17l5-5-5-5m5 5H3"/><path d="M12 3h6a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-6"/></>,
    arrow: <><path d="M7 17 17 7M7 7h10v10"/></>,
    chevron: <path d="m9 18 6-6-6-6"/>,
    check: <path d="m5 12 4 4L19 6"/>,
    alert: <><path d="M12 9v4m0 4h.01"/><path d="M10.3 3.9 2.5 17.4A1.8 1.8 0 0 0 4 20h16a1.8 1.8 0 0 0 1.5-2.6L13.7 3.9a2 2 0 0 0-3.4 0Z"/></>,
  };
  return <svg {...common}>{paths[name]}</svg>;
}
