type IconName =
  | "overview"
  | "reports"
  | "trends"
  | "risk"
  | "knowledge"
  | "family"
  | "plan"
  | "admin"
  | "logout"
  | "plus"
  | "chevron"
  | "search"
  | "close"
  | "back"
  | "check"
  | "edit"
  | "trash"
  | "upload"
  | "file"
  | "ocr"
  | "arrow";

const paths: Record<IconName, string> = {
  overview: "M3 10.5 12 3l9 7.5M5 9.5V21h14V9.5",
  reports: "M6 3h9l4 4v14H6zM15 3v5h4M9 12h6M9 16h6",
  trends: "M4 19V5M4 19h16M7 15l4-5 3 3 4-6",
  risk: "M12 3 3 20h18L12 3zM12 9v5M12 17.5v.1",
  knowledge: "M4 5.5A2.5 2.5 0 0 1 6.5 3H20v18H6.5A2.5 2.5 0 0 1 4 18.5zM4 18.5A2.5 2.5 0 0 1 6.5 16H20",
  family: "M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM16 12a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5zM2.5 20v-2a5.5 5.5 0 0 1 11 0v2M14.5 20v-1.5a4.5 4.5 0 0 1 7 0V20",
  plan: "M5 4h14v17H5zM8 2v4M16 2v4M8 10h8M8 14h5M8 18h3",
  admin: "M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM19 12a7 7 0 0 0-.1-1l2-1.5-2-3.4-2.3 1a7 7 0 0 0-1.7-1L14.5 3h-5l-.4 2.6a7 7 0 0 0-1.7 1l-2.3-1-2 3.4 2 1.5a7 7 0 0 0 0 2L3 14l2 3.4 2.3-1a7 7 0 0 0 1.7 1l.5 3.1h5l.4-2.6a7 7 0 0 0 1.7-1l2.3 1 2-3.4-2-1.5c.1-.3.1-.7.1-1z",
  logout: "M10 5H5v14h5M14 8l4 4-4 4M18 12H9",
  plus: "M12 5v14M5 12h14",
  chevron: "m7 9 5 5 5-5",
  search: "m20 20-4.2-4.2M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0z",
  close: "M6 6l12 12M18 6 6 18",
  back: "m15 18-6-6 6-6",
  check: "m5 12 4 4L19 6",
  edit: "M4 20h4L19 9l-4-4L4 16zM14 6l4 4",
  trash: "M4 7h16M9 7V4h6v3M7 7l1 14h8l1-14M10 11v6M14 11v6",
  upload: "M12 16V4M7 9l5-5 5 5M4 17v3h16v-3",
  file: "M6 3h9l4 4v14H6zM15 3v5h4",
  ocr: "M4 8V5a1 1 0 0 1 1-1h3M16 4h3a1 1 0 0 1 1 1v3M20 16v3a1 1 0 0 1-1 1h-3M8 20H5a1 1 0 0 1-1-1v-3M8 12h8M12 8v8",
  arrow: "M5 12h14M13 6l6 6-6 6",
};

export function Icon({
  name,
  size = 18,
  className,
  label,
}: {
  name: IconName;
  size?: number;
  className?: string;
  label?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.5}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden={label ? undefined : true}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      <path d={paths[name]} />
    </svg>
  );
}
