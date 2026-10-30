import type { ReactNode } from "react";
import { cn, initials, relationLabels, riskLabels, sexLabels } from "../../lib/utils";
import type { Member } from "../../lib/types";

export function RiskBadge({
  level,
  className,
}: {
  level: string | null | undefined;
  className?: string;
}) {
  const key = level && level in riskLabels ? level : "UNKNOWN";
  const tone =
    key === "SEE_DOCTOR"
      ? "bg-risk-doctor-bg text-risk-doctor"
      : key === "REVISIT"
        ? "bg-risk-revisit-bg text-risk-revisit"
        : key === "ATTENTION"
          ? "bg-risk-attention-bg text-risk-attention"
          : "bg-bg-subtle text-text-2";
  return (
    <span
      className={cn(
        "inline-flex whitespace-nowrap rounded-tag px-2 py-0.5 text-2xs",
        tone,
        className,
      )}
    >
      {riskLabels[key] ?? key}
    </span>
  );
}

export function MemberAvatar({
  name,
  size = 32,
}: {
  name: string;
  size?: number;
}) {
  return (
    <span
      className="inline-flex shrink-0 items-center justify-center rounded-full bg-bg-subtle text-text-2"
      style={{ width: size, height: size, fontSize: Math.max(11, size * 0.38) }}
      aria-hidden="true"
    >
      {initials(name)}
    </span>
  );
}

export function MemberSwitcher({
  members,
  currentId,
  onSelect,
}: {
  members: Member[];
  currentId: string | null;
  onSelect: (id: string) => void;
}) {
  if (members.length === 0) {
    return <p className="px-2 text-xs text-text-3">还没有家庭成员</p>;
  }
  return (
    <div className="rounded-card border border-line p-2">
      <label htmlFor="member-switcher" className="sr-only">
        切换当前成员
      </label>
      <div className="flex items-center gap-2">
        <MemberAvatar
          name={members.find((member) => member.id === currentId)?.name ?? members[0].name}
          size={30}
        />
        <div className="min-w-0 flex-1">
          <select
            id="member-switcher"
            className="w-full cursor-pointer appearance-none truncate bg-transparent text-sm font-medium text-text focus:outline-none"
            value={currentId ?? ""}
            onChange={(event) => onSelect(event.target.value)}
          >
            {members.map((member) => (
              <option key={member.id} value={member.id}>
                {member.name} · {relationLabels[member.relation] ?? member.relation}
              </option>
            ))}
          </select>
          <p className="text-2xs text-text-3">
            {members.find((member) => member.id === currentId)
              ? `${sexLabels[members.find((member) => member.id === currentId)?.sex ?? ""] ?? ""} · ${members.find((member) => member.id === currentId)?.age ?? ""} 岁`
              : "选择成员"}
          </p>
        </div>
      </div>
    </div>
  );
}

function inline(text: string): ReactNode[] {
  const parts = text.split(/(\*\*[^*]+\*\*)/g).filter(Boolean);
  return parts.map((part, index) =>
    part.startsWith("**") && part.endsWith("**") ? (
      <strong key={index}>{part.slice(2, -2)}</strong>
    ) : (
      <span key={index}>{part}</span>
    ),
  );
}

export function Markdown({ content }: { content: string }) {
  const lines = content.split(/\r?\n/);
  const blocks: ReactNode[] = [];
  let list: string[] = [];
  const flush = () => {
    if (list.length) {
      blocks.push(
        <ul key={`ul-${blocks.length}`}>
          {list.map((item, index) => (
            <li key={index}>{inline(item)}</li>
          ))}
        </ul>,
      );
      list = [];
    }
  };
  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      flush();
      continue;
    }
    if (line.startsWith("- ")) {
      list.push(line.slice(2));
      continue;
    }
    flush();
    if (line.startsWith("### ")) {
      blocks.push(<h3 key={blocks.length}>{inline(line.slice(4))}</h3>);
    } else if (line.startsWith("## ")) {
      blocks.push(<h2 key={blocks.length}>{inline(line.slice(3))}</h2>);
    } else if (line.startsWith("# ")) {
      blocks.push(<h2 key={blocks.length}>{inline(line.slice(2))}</h2>);
    } else if (line.startsWith("> ")) {
      blocks.push(<blockquote key={blocks.length}>{inline(line.slice(2))}</blockquote>);
    } else {
      blocks.push(<p key={blocks.length}>{inline(line)}</p>);
    }
  }
  flush();
  return <div className="prose-clinical max-w-[680px]">{blocks}</div>;
}

export function MetricFlag({
  flag,
  label,
}: {
  flag: string;
  label?: string;
}) {
  const text = label ?? (flag === "H" ? "偏高" : flag === "L" ? "偏低" : "正常");
  const tone =
    flag === "H"
      ? "text-risk-revisit"
      : flag === "L"
        ? "text-risk-attention"
        : flag === "N"
          ? "text-text-2"
          : "text-text-3";
  return <span className={cn("text-sm", tone)}>{text}</span>;
}
