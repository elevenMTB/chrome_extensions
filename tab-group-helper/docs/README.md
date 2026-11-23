# Tab Group Helper 文档索引

本目录集中存放 `tab-group-helper` 的产品、技术、使用和迭代设计文档，供后续需求讨论、实现和代码审查时作为上下文输入。

## 建议阅读顺序

1. [PRD.md](./PRD.md)
   - 产品背景、一期功能范围、规则和分组策略。
2. [TECH_DESIGN.md](./TECH_DESIGN.md)
   - 现有扩展架构、数据模型和一期技术方案。
3. [项目 README](../README.md)
   - 本地加载、使用方式和规则导入导出说明。
4. [GROUP_TAB_CLOSE_ACTIONS_DESIGN.md](./GROUP_TAB_CLOSE_ACTIONS_DESIGN.md)
   - 组内前方、后方和其他标签关闭功能的讨论方案。

## 作为上下文输入时

### 了解完整项目

依次提供：

```text
docs/PRD.md
docs/TECH_DESIGN.md
README.md
```

### 实现组内标签关闭功能

至少提供：

```text
docs/TECH_DESIGN.md
docs/GROUP_TAB_CLOSE_ACTIONS_DESIGN.md
```

如果实现过程中需要调整产品语义，再补充：

```text
docs/PRD.md
```

## 维护约定

1. 新的跨模块功能先在本目录增加设计文档，再进入实现。
2. 文档顶部应注明状态、更新时间和实现状态。
3. 已实现功能需要及时把“方案讨论稿”更新为“已实现”，并记录实际代码入口。
4. 产品语义修改同步更新 `PRD.md`。
5. 架构、存储模型或模块职责修改同步更新 `TECH_DESIGN.md`。
6. 加载方式或用户操作方式修改同步更新项目根目录的 `README.md`。
