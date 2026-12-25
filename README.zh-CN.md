# Zotero FileRenamer

Zotero FileRenamer 直接通过 INSPIRE-HEP API 获取参考文献与被引关系，为 Zotero 条目生成结构化标签并放在题名前面。插件可独立运行，无需安装 zotero-inspire。

示例：

- `[N1] 基础文献标题`
- `[N1-4] N1 的第 4 个参考文献`
- `[N1-C2] 第 2 篇引用 N1 的文献`
- `[N1][N2-C3] 同时和多个基础文献相关的条目`

插件在标题中显示标签前缀，在 `Extra` 中保存完整标签，保留 Zotero 原生标签不变。

## 功能概览

- 在标题前缀中直接显示标签
- 在 `Extra` 中保存插件管理状态，避免标签漂移
- 支持把选中文献标记为一级文献（basic / first-order）
- 根据 INSPIRE 的参考文献与被引关系更新派生标签
- 手动更新可编辑的 SQLite 引用数据库和选中条目的标签，离线时可使用本地数据
- 条目进入插件管理时，默认使用当前 Zotero 标题作为题名主体
- 文献进入插件管理后，用户仍可自由修改题名主体
- 错误与提示使用 Zotero 右下角/角落通知，不弹独立窗口
- 可分别设置一级文献和派生文献的标题颜色

## 兼容性

- 支持 Zotero 7、8、9 和 10（从 v1.1.0 起支持 Zotero 10）
- 一级文献和目标文献均需能匹配到 INSPIRE 记录

插件按以下顺序查找 INSPIRE 记录号（`recid`）。

1. `archive` 为 INSPIRE 或 INSPIRE-HEP 时，读取 `archiveLocation` 中的纯数字记录号。
2. 读取 `URL` 或 `Extra` 中的 INSPIRE 文献链接（如 `inspirehep.net/literature/...` 或 `.../record/...`），也支持 `Extra` 中单独一行的 `INSPIRE ID: 123456`。
3. `archive` 留空时，读取 `archiveLocation` 中的纯数字记录号。

如果没有记录号，插件会尝试用 DOI 或 arXiv ID 查询 INSPIRE。支持 Zotero 字段、`Extra` 中以 `DOI:` 或 `arXiv:` 开头的行，以及 `URL` 中的 DOI 或 arXiv 链接。首次查询需要联网，插件仅采用唯一匹配的记录。

## 安装

### 从 Release 安装

1. 从 GitHub Releases 下载最新 `.xpi`
2. 在 Zotero 中打开 `工具 -> 插件`
3. 点击右上角齿轮，选择 `Install Plugin From File...`
4. 选中下载的 `.xpi`
5. 如果 Zotero 提示重启，则重启 Zotero

### 本地构建

```bash
npm install
npm test
npm run build
```

打包后的插件位于 `build/` 目录。

## 基本使用流程

1. 把相关文献放在同一个分类中，或者直接在整个文库中操作
2. 检查文献是否有 INSPIRE 记录号、DOI 或 arXiv ID
3. 选中一篇或多篇一级文献，右键使用 `FileRenamer -> Mark`
4. 选中需要更新标签的文献，右键使用 `FileRenamer -> Update`。如需更新整个视图，先在条目列表中**全选**
5. 在 Zotero 设置中的 `FileRenamer` 面板调整参数

## 右键菜单说明

插件会在 Zotero 条目右键菜单中增加 `FileRenamer` 子菜单。

### Update

**只有点击 Update 才会查询 INSPIRE 或刷新引用数据库。** 启动 Zotero、修改条目、使用 `Mark` 或 `Clear`、浏览文库时都不会发起查询。插件也不会在后台定时更新。

1. 插件查找**当前视图内所有一级文献**，包括未选中的一级文献。联网时，插件根据[最短更新间隔](#update-interval)向 INSPIRE 请求缺失或过期的数据。离线时只使用本地数据。
2. 每次点击都会重新计算**选中普通条目**的派生标签，即使这次无需联网。插件保留条目自身的一级标签，也会将只有一个合法手写一级标签的条目纳入管理。未标记条目如果匹配到引用关系，就会获得派生标签。未匹配的未标记条目和带有非法手写前缀的条目保持原样。
3. 插件移除失效的派生标签。请求失败时，仅保留暂时无法核实的关系所对应的已有标签，其他关系仍可正常更新。

**更新前请检查当前视图。** 如果筛选条件隐藏了 `[N1]`，即使数据库中仍有对应的引用关系，`Update` 也会移除选中条目上的 `[N1-4]` 等派生标签。当前视图中没有一级文献时，`Update` 会清除选中条目的全部派生标签。

### Mark

把选中文献标记为一级文献。`Update` 不会为文献分配新的一级标签。

例如：

- 前缀设置为 `N` 时：`N1`, `N2`, `N3`
- 前缀留空时：`1`, `2`, `3`

### Clear

从选中条目的标题和 `Extra` 中清除一级标签和派生标签，保留题名主体和 `FileRenamerBase:`。如果清除了某篇一级文献的标签，选中其他相关条目并运行 `Update`，即可移除从这篇文献派生的标签。

## 标签规则

### 一级标签（basic label）

一级标签用于表示根文献。

示例：

- `[N1]`
- `[A3]`
- `[1]`

合法格式：

```text
^(?:[A-Za-z]+)?\d+$
```

含义：

- 前缀只允许 ASCII 字母
- 末尾必须是数字
- 前缀可以为空
- 中文前缀或其他非 ASCII 前缀不会被识别为合法标签

### 派生标签（derived label）

派生标签来自一级文献与当前条目的 INSPIRE 关系。

示例：

- `[N1-4]`：该条目是 `N1` 的第 4 个参考文献
- `[N1-C2]`：该条目是第 2 篇引用 `N1` 的文献

合法格式：

```text
^(?:[A-Za-z]+)?\d+-(?:\d+|C\d+)$
```

规则：

- 同一层中，普通参考标签排在 citation 标签之前
- citation 使用 `C`
- 三层标签如 `[N1-2-3]` 会被丢弃
- 派生标签不能在未标记条目上手动创建

### 截断显示标签

如果一个条目的真实标签数量超过显示上限，标题中会显示 `[+N]`。

例如：

```text
[N1][N2-C1][+3] Some paper
```

注意：

- `[+N]` 只是显示摘要
- 它不被当作真实标签
- 每次刷新标题时都会根据真实元数据重新生成

## 手动命名规则

插件对手写前缀采用严格规则。

### 允许的情况

只有在条目当前没有标签时，才允许手动创建标签；而且标题前缀必须恰好是一个合法 basic 标签。

合法示例：

- `[N1] Paper`
- `[M2] Paper`
- `[3] Paper`

### 不允许的情况

以下写法不会被识别为插件标签，也不会被自动纠正：

- `[中文1] Paper`
- `[A-1] Paper`
- `[N1-C2] Paper`
- `[N1][N2] Paper`

如果条目已经处于 FileRenamer 管理之下，手动改动已有标签前缀会被恢复，以保持一致性。

## 标题与 `Extra` 的管理方式

插件把“标签前缀”和“题名主体”分开管理。

### 可见标题

Zotero 标题字段最终会显示为：

```text
[labels] base title
```

### `Extra` 中保存的内容

一篇文献同时拥有一级标签和派生标签时，`Extra` 中会出现以下三行。

```text
FileRenamerBasic: N1
FileRenamerDerived: N2-C3
FileRenamerBase: Base title without labels
```

含义：

- `FileRenamerBasic:` 保存条目自身的一级标签
- `FileRenamerDerived:` 保存完整的参考文献标签和被引标签
- `FileRenamerBase:` 保存不带标签前缀的题名主体

插件仍可读取旧版合并存储的 `FileRenamer:` 行。下次重写该条目的标签信息时，插件会将两类标签分开保存。

### 用户优先的题名主体

一旦条目进入插件管理：

- 用户修改题名主体时，插件会同步更新 `FileRenamerBase:`
- 插件保留现有标签，不会把用户改动的题名主体覆盖掉
- 之后再次刷新时，会用当前标签和保存的题名主体重新拼接标题

如果条目刚进入管理且还没有保存的主体标题，插件会直接使用当前 Zotero 标题文本作为初始题名主体。

## 插件如何收集并识别条目

### 作用范围

手动运行 `Update` 时，插件从当前 Zotero 视图中查找一级文献。在分类、文库、保存的搜索或筛选结果中，均以当前可见条目为准。

### 一级文献集合的识别

在当前范围内，插件会寻找满足以下条件的条目：

- 是普通 Zotero 条目
- 恰好有一个一级标签
- 能识别出 INSPIRE recid

这些条目构成当前的一级文献集合。

### 派生条目的识别

对于每个一级文献，插件会读取或抓取 INSPIRE 数据：

- 该一级文献引用了哪些文献
- 哪些文献引用了该一级文献

如果某条目的 recid 出现在对应列表中，就会得到：

- `Base-N` 形式的参考文献标签
- `Base-CN` 形式的被引标签

同一个条目可以同时从多个一级文献获得标签。

### 排序规则

- 参考文献按 INSPIRE 列表中的原始位置从 1 开始编号。没有记录号的条目也占用一个位置。重复出现的文献使用第一次出现的位置。
- 插件分页获取引用该一级文献的论文，支持超过 10,000 条的结果。被引标签按 `earliest_date` 从早到晚、从 1 开始编号。日期相同时按记录号的数值升序排列，缺少日期的文献排在最后。
- 同一篇一级文献的参考文献标签排在被引标签之前。

## 本地引用数据库

插件将 INSPIRE 引用关系和标识符映射保存在独立的 SQLite 文件中，路径为 Zotero 数据目录下的 `zoterofilerenamer/relations.sqlite`。标签和题名主体仍保存在 Zotero 条目上。表结构和编辑方法见[数据库指南](docs/database.md)。

手动编辑数据库后，选中受影响的条目并点击 `Update`，即可重新计算标签。为防止联网刷新覆盖本地修改，可先启用 `Offline Mode`。

升级后首次手动运行 `Update` 时，插件会将旧版按记录保存的 JSON 数据和标识符映射迁移到 SQLite。需要时仍可读取旧版 `localRelationCache` 和 `inspireCache` 首选项中的缓存。

## 设置项

插件会在 Zotero 设置中注册 `FileRenamer` 面板。

### Update interval

`Update` 下的 `Minimum update interval (hours)` 表示最短更新间隔，默认为 **24 小时**。设为 **0** 后，联网时每次点击 `Update` 都会请求最新数据。间隔设置不影响标签的重新计算。

插件分别检查每个标识符的查询时间，以及每篇一级文献的参考文献列表和被引列表的更新时间。例如，若刚更新过参考文献但缺少被引列表，`Update` 只需获取被引列表。

### Network

- `Offline Mode`：只用缓存，不访问 INSPIRE

开启后，插件不会发出网络请求。

### Labeling

- `Max labels shown per item`
- `Basic label prefix`
- `Highlight basic titles`
- `First-order title color`
- `Highlight derived titles`
- `Derived title color`

补充说明：

- basic 前缀留空时，一级标签直接使用 `1`, `2`, `3`
- 修改 basic 前缀只影响之后新生成的一级标签
- 现有标签不会被自动整批改写

## 提示与错误

插件使用 Zotero 角落通知显示状态。

常见提示包括：

- 当前范围内没有找到一级文献
- 缺少 INSPIRE recid
- 非法手写前缀被原样保留
- 某条目有多个一级标签，因此被跳过

## 限制

- 派生标签要求两篇文献均能匹配到 INSPIRE 记录
- `Update` 只改动选中条目的标签，一级文献集合来自当前视图
- 未标记条目只能手动创建一级标签，不能手动创建派生标签

## 更新日志

### 1.3.0

- 引用数据和标识符映射迁移到独立、可编辑的 SQLite 数据库。
- 取消后台自动更新。只有手动点击 `Update` 才会查询 INSPIRE，可设置最短更新间隔。
- 在 `Extra` 中分开保存一级标签和派生标签。更新时清除失效的派生标签，保留条目自身的一级标签。

### 1.2.0

- 右键菜单简化为 `Update`、`Mark`、`Clear`。使用 `Update` 即可同时刷新数据库和选中条目的标签。
- 直接查询 INSPIRE-HEP，支持通过 DOI 和 arXiv ID 匹配记录、分页获取被引列表并按时间排序编号。
- 新的本地 JSON 数据库支持离线使用。参考文献和被引列表可分别使用缓存，后台更新按文库独立处理。

### 1.1.0

- 支持 Zotero 10：manifest 允许的最高版本改为 `10.0.*`，Zotero 7-9 仍可使用。
- 适配 Zotero 10 重构后的条目列表，标题着色恢复正常（1.0.0 使用的渲染钩子在 Zotero 10 中已不存在）。
- 当前视图没有条目时，标签作用范围改为所有选中的 collection 或 library；在 Zotero 10 的分类栏中多选时不再报错。

## 开发

常用命令：

```bash
npm test
npm run build
npm start
```

`npm test` 使用 Vitest 运行自动化测试。建议使用 Node.js 24 运行 SQLite 集成测试。

主要源码位置：

- `src/modules/labeler.ts`：标签解析、存储与更新
- `src/modules/menu.ts`：右键菜单
- `src/modules/settings.ts`：设置读取
- `src/modules/titleStyler.ts`：标题颜色
- `src/modules/inspireApi.ts`：INSPIRE 数据与缓存管理
- `src/modules/relationDatabase.ts`：SQLite 表结构、数据迁移与存储
- `src/modules/inspireClient.ts`：INSPIRE 请求、分页和编号
- `src/modules/inspireIdentifiers.ts`：识别 INSPIRE 记录号、DOI 和 arXiv ID
