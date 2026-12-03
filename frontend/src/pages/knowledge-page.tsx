import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import {
  Button,
  EmptyState,
  ErrorState,
  Input,
  PageHeader,
  Skeleton,
  Tag,
} from "../components/ui";
import { Icon } from "../components/ui/icon";
import { articleApi } from "../lib/api";

const CATEGORIES = [
  { value: "", label: "全部" },
  { value: "LIPID", label: "血脂" },
  { value: "GLUCOSE", label: "血糖" },
  { value: "BP", label: "血压" },
  { value: "LIVER", label: "肝脏" },
  { value: "RENAL", label: "肾脏与尿酸" },
  { value: "BLOOD", label: "血常规" },
  { value: "GENERAL", label: "通用" },
];

const categoryLabel = Object.fromEntries(
  CATEGORIES.filter((item) => item.value).map((item) => [item.value, item.label]),
);

export function KnowledgePage() {
  const navigate = useNavigate();
  const [search, setSearch] = useSearchParams();
  const category = search.get("category") ?? "";
  const q = search.get("q") ?? "";
  const page = Number(search.get("page") ?? "0");
  const [query, setQuery] = useState(q);

  const articles = useQuery({
    queryKey: ["articles", category, q, page],
    queryFn: () => articleApi.list({ category: category || undefined, q: q || undefined, page }),
  });

  const update = (key: string, value: string) => {
    const next = new URLSearchParams(search);
    if (value) next.set(key, value);
    else next.delete(key);
    next.delete("page");
    setSearch(next, { replace: true });
  };

  return (
    <>
      <PageHeader
        title="科普知识"
        description="指标解释、复查思路与体检准备。内容不构成诊断或治疗建议。"
      />

      <div className="eh-toolbar">
        <div className="eh-chips" role="group" aria-label="科普分类">
          {CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={category === item.value}
              onClick={() => update("category", item.value)}
              className={`eh-chip ${category === item.value ? "is-active" : ""}`}
            >
              {item.label}
            </button>
          ))}
        </div>
        <form
          className="eh-toolbar-end"
          onSubmit={(event) => {
            event.preventDefault();
            update("q", query.trim());
          }}
        >
          <div className="eh-search">
            <Icon name="search" size={16} />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="搜索标题或摘要"
              aria-label="搜索科普文章"
              className="w-full sm:w-56"
            />
          </div>
          <Button type="submit">搜索</Button>
        </form>
      </div>

      {articles.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-20 rounded-card" />
          <Skeleton className="h-20 rounded-card" />
        </div>
      ) : articles.isError ? (
        <ErrorState
          message="文章加载失败，请稍后重试。"
          action={<Button onClick={() => void articles.refetch()}>重试</Button>}
        />
      ) : articles.data && articles.data.items.length > 0 ? (
        <>
          <div className="eh-card eh-card--flush px-3 sm:px-5">
            <div className="eh-knowledge-list">
              {articles.data.items.map((article) => (
                <button
                  key={article.slug}
                  type="button"
                  onClick={() => navigate(`/knowledge/${article.slug}`)}
                  className="eh-knowledge-item"
                >
                  <span className="title">
                    {article.title}
                    <Tag>{categoryLabel[article.category] ?? article.category}</Tag>
                  </span>
                  <span className="summary">{article.summary}</span>
                  <span className="meta">阅读 {article.readMinutes} 分钟</span>
                </button>
              ))}
            </div>
          </div>
          {articles.data.totalPages > 1 ? (
            <div className="mt-4 flex justify-end gap-2 text-sm text-text-2">
              <Button
                disabled={page <= 0}
                onClick={() => {
                  const next = new URLSearchParams(search);
                  next.set("page", String(page - 1));
                  setSearch(next);
                }}
              >
                上一页
              </Button>
              <span>
                {page + 1} / {articles.data.totalPages}
              </span>
              <Button
                disabled={page + 1 >= articles.data.totalPages}
                onClick={() => {
                  const next = new URLSearchParams(search);
                  next.set("page", String(page + 1));
                  setSearch(next);
                }}
              >
                下一页
              </Button>
            </div>
          ) : null}
        </>
      ) : (
        <EmptyState
          title="没有匹配的文章"
          description="换一个分类或关键词，或清空搜索条件。"
          action={
            <Button
              onClick={() => {
                setQuery("");
                setSearch(new URLSearchParams(), { replace: true });
              }}
            >
              清空筛选
            </Button>
          }
        />
      )}
    </>
  );
}
