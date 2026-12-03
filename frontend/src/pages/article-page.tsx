import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";
import { Markdown } from "../components/domain/common";
import { Button, EmptyState, PageHeader, Skeleton, Tag } from "../components/ui";
import { articleApi } from "../lib/api";

export function ArticlePage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const article = useQuery({
    queryKey: ["article", slug],
    queryFn: () => articleApi.get(slug!),
    enabled: Boolean(slug),
  });

  if (article.isLoading) {
    return (
      <>
        <PageHeader title="科普文章" />
        <div className="max-w-[680px] space-y-3">
          <Skeleton className="h-8 w-2/3 rounded" />
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-full rounded" />
          <Skeleton className="h-4 w-4/5 rounded" />
        </div>
      </>
    );
  }
  if (article.isError || !article.data) {
    return (
      <>
        <PageHeader title="科普文章" />
        <EmptyState
          title="文章不存在"
          description="链接可能已失效，回到科普列表继续阅读。"
          action={<Button onClick={() => navigate("/knowledge")}>返回科普列表</Button>}
        />
      </>
    );
  }

  const data = article.data;
  return (
    <article>
      <PageHeader
        title={data.title}
        description={`${data.publishedAt?.slice(0, 10) ?? ""} · 阅读 ${data.readMinutes} 分钟`}
        actions={<Button onClick={() => navigate("/knowledge")}>返回列表</Button>}
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <Tag>{data.category}</Tag>
        {data.tags.map((tag) => (
          <Tag key={tag}>{tag}</Tag>
        ))}
      </div>
      <div className="eh-card mx-auto max-w-[820px] px-5 py-6 sm:px-10 sm:py-8">
        <Markdown content={data.contentMd} />
        {data.relatedIndicators.length > 0 ? (
          <div className="mt-8 border-t border-dashed border-line pt-4">
            <p className="text-sm text-text">相关指标</p>
            <p className="mt-1 text-sm leading-6 text-text-2">
              {data.relatedIndicators.map((item) => item.name).join("、")}
            </p>
          </div>
        ) : null}
        <p className="eh-disclaimer mt-8 border-t border-dashed border-line pt-4">
          {data.disclaimer}
        </p>
      </div>
    </article>
  );
}
