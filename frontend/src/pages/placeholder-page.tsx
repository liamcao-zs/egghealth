import { EmptyState, PageHeader } from "../components/ui";

export function PlaceholderPage({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState
        title="该模块正在接入"
        description="主流程骨架已可用。完成下一阶段后，这里会显示真实数据与操作。"
      />
    </>
  );
}

export function ForbiddenPage() {
  return (
    <>
      <PageHeader title="没有访问权限" description="当前账号不能访问这个页面。" />
      <EmptyState
        title="权限不足"
        description="管理员账号默认不能查看家庭成员健康数据；普通用户也不能进入管理后台。"
      />
    </>
  );
}

export function NotFoundPage() {
  return (
    <>
      <PageHeader title="页面不存在" description="链接可能已失效。" />
      <EmptyState title="找不到这个页面" description="请从左侧导航重新进入。" />
    </>
  );
}
