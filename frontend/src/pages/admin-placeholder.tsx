import { PlaceholderPage } from "./placeholder-page";

export function AdminIndicatorsPage() {
  return (
    <PlaceholderPage
      title="指标库"
      description="维护指标编码、名称、分类、单位与参考区间。"
    />
  );
}

export function AdminRulesPage() {
  return (
    <PlaceholderPage
      title="规则集"
      description="查看已发布规则、条件、来源与命中统计；Lite 版规则只读。"
    />
  );
}

export function AdminAdvicePage() {
  return (
    <PlaceholderPage
      title="建议文案"
      description="按指标与风险级别维护可复用的建议标题、正文和来源。"
    />
  );
}

export function AdminAuditPage() {
  return (
    <PlaceholderPage
      title="审计日志"
      description="查看登录、查看报告、删除与后台变更记录；日志不含健康值。"
    />
  );
}
