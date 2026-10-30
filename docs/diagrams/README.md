# UML 图源文件

> 用途：报告第 5 章 / 第 16.5 节；比截图更清晰、可版本化。
> 工具：VS Code 装 `PlantUML` 扩展，或 `plantuml -tpng *.puml`；也可复制到 StarUML 重画。

| 文件 | 内容 | 报告位置 |
|---|---|---|
| `usecase.puml` | 用例图：USER/ADMIN/OCR/Agent，10 个用例 + include | 5.1 |
| `class-domain.puml` | 领域类图：Member/Report/Metric/Range/Assessment/Finding/RuleSet/Plan | 5.2 |
| `class-agent.puml` | 智能体类图：Condition 体系/Engine/Resolver/Confidence/Renderer | 5.3 / 16.5 |
| `sequence-ocr.puml` | OCR 上传→解析→校对→草稿 | 5.4 |
| `sequence-assess.puml` | 报告→事实→规则→冲突→置信度→解释→持久化 | 5.4 / 16.5 |
| `sequence-publish.puml` | 规则校验→dry-run→发布→审计 | 5.4 |

## 渲染

```bash
# 需要 Java + plantuml.jar
java -jar plantuml.jar -tpng docs/diagrams/*.puml
```

或在 VS Code：
1. 安装 `PlantUML` 扩展；
2. 打开 `.puml`；
3. `Alt+D` 预览，右键导出 PNG/SVG。

## 注意

- 报告里用 **PNG/SVG 图片**，不要贴源码；图下方写“图 5-1 …”与 3-5 行说明。
- 类图不要画 getter/setter；只画关键属性/方法/关系/多重性。
- 顺序图不要超过 20 条消息；太细拆成两张。
- 图里的中文/英文命名与代码一致（`RiskAssessment`、`FactBuilder`）。
- 如果老师要求 UML 2.x 严格符号：用例用椭圆/火柴人，类图用矩形/接口圆圈，顺序图用生命线/激活条；PlantUML 默认即可。
