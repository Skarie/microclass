# Changelog

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 与 [语义化版本](https://semver.org/lang/zh-CN/)。

## [2.5.0] - 2026-12-07

**主题**：草稿从「题卡旁边一块画板」长成「能写、能画、能算、能回看」的演算纸，并在本版正式上线。全页透明批注层铺在题干与选项之上，笔宽三档、整笔 / 局部橡皮、曲线与平滑、文字标注、导出 PNG、双指缩放、工具记忆、白板网格依次补齐；带配图的题可以把题图拖出题卡；数学画板提供坐标系、函数图像与圆 / SSS / SAS 三角形 / 正多边形；交卷后草稿存入服务端，结果页与老师成绩单都能「查看草稿」。移动端按 44px 触控目标重排。

> **2.4.6 / 2.4.7 是草稿的过程版本**（内部草稿迭代按约定不单独占正式版本号，只以 `<正式版本>-draftN` 打预览镜像），**草稿功能以 2.5.0 为准**。本文件下文「草稿第三～七版」段落是过程留存，不再作为独立版本。

### 功能

- **全页透明批注**（draft3）：草稿不再分「侧边 / 原题 / 白板」三种外壳，而是一块铺满可视区的透明画布——题干、选项、答题卡都在墨迹下面，题干外的空白处也能直接写；顶部吸附半透明浮动工具条，白板换成不透明白纸并自动切深墨。
- **笔迹**（draft4）：笔宽 thin / medium / thick 三档（2/4/6px，落笔定格、换档不改旧笔迹）；橡皮拆成「整笔擦」与「局部擦」（`destination-out` 扣像素，可撤销）；新增曲线工具（Catmull-Rom 过锚点）；自由笔迹改用中点二次贝塞尔平滑。
- **标注与视图**（draft5）：文字标注（就地输入、可拖动、方向键微调、进同一撤销栈）、导出 PNG（整页 1×，网格 / 选中框 / 缩放不进图）、双指捏合与 `Ctrl/⌘+滚轮` 缩放（1×–4×）加平移、工具 / 笔宽 / 颜色 / 橡皮模式 / 字号会话记忆、白板 24px 方格纸。
- **移动题图**（draft4/5）：带配图的题可拖动 / 缩放题图，并且能拖出题卡外盖住选项（解除题干富文本 `overflow-x:auto` 裁切、抬 `z-index`）；退出批注保留，刷新还原。
- **数学画板**（draft6）：坐标系网格与刻度（1×/2×/4× 档位、刻度间距 ≥56px）、最多 5 条函数图像（**自写递归下降解析器，不使用 eval / new Function**，13 个函数 + `pi`/`e` + 参数 `a b c`，定义域空洞与渐近线断线）、圆 / SSS 三角形 / SAS 三角形 / 3–12 边正多边形（几何非法参数行内报错）；数学对象与手写笔迹共用同一个 `strokes` 数组与撤销栈，切回「批注」模式数学层保持可见。
- **交卷后回看**（draft7）：迁移 `0032_draft_snapshots.sql`（纯加法）新增 `draft_snapshots`；刷题 / 考试交卷时只把**有笔画**的题存到服务端（`POST/GET /api/v1/draft-snapshots`，本人可写、本人与教师/管理员可读，教师读他人写审计）；结果页每题下方「查看草稿」用同一渲染器重绘笔画、文字与数学图形，老师「成绩单 → 查看答卷」同样可见。
- **移动端适配**：工具条 ≤1023px 自动折行、8 个工具仍保持 44px 触控目标且不横向溢出；数学面板在窄屏改为底部抽屉（最高 58dvh）；Esc 逐层收口，画布 / 输入 / 开关补齐 `aria-label`、`aria-pressed`、`role=alert`。

### 迁移与数据

- `0032_draft_snapshots.sql`：`draft_snapshots(id, kind, attempt_id, question_id, payload, size_bytes, created_at)`，`UNIQUE(kind, attempt_id, question_id)` + `(kind, attempt_id)` 索引；删课时 / 删考试时先按 attempts / exam_attempts 子查询清快照再删主表。快照仍是「本次会话」数据，提交前草稿只在内存，不写 localStorage / sessionStorage / IndexedDB。
- 既有题目、作答、考试成绩与题库数据不受影响（迁移只增表）。

### 测试与门禁

- 单测：`vitest 1282 passed / 38 skipped`（2.4.5 基线 1155 → 草稿累计 **+127**，含解析器 / 几何 / 视口 / 快照 API / 采集 20 条）。
- E2E：**69 passed**（2.4.5 基线 43 → **+26**：`draft.spec.ts`、`draft-v2`–`draft-v7`）。
- `prettier --check .` / `eslint .` 0 error（4 条历史 warning）/ `npm run typecheck` / `npm run build` / `node tools/check-file-size.mjs`（694 文件、19 项技术债）全通过；E2E 实跑 **69 passed**；Impeccable detector `[]`；`design_review` 严重 / 高项逐条核对（触控 44px、图标按钮标签、深色模式、弹窗焦点与 Esc）。

### 部署与验证

- 镜像 `microclass:2.5.0`（sha `43f0df5b902e`，901 MB，构建完成 **2026-12-07 04:12:29**）；**保留** `microclass:2.4.7`（`c68231760564`，正式旧版）与 `2.4.7-draft7`（`d3b91647087a`，预览）以及 draft6–draft3 / 2.4.6 / 2.4.5 / 2.4.4。
- **移除预览 override**：`/tmp/compose-2.4.7-draft{3..7}.override.yml` 全部归档到 `archive-draft-overrides/` 并从 `/tmp` 删除；`.env` 的 `MC_VERSION=2.5.0`（备份 `.env.bak-2.5.0-20261207-041601`）、`.image-tag=2.5.0`；compose 只按 `compose.evo4.yml` + `.env`，`docker compose config` 解析出 `image: microclass:2.5.0`。
- 部署（维护锁）：force-recreate 后 readyz 第 **2 秒** 200；容器 `microclass:2.5.0 | running | healthy`、restarts=0；预热 5 个接口 **1.6–3.7 ms**；验证通过后 **04:18 删锁**。
- 线上复核：`.env MC_VERSION=2.5.0`、`MC_DB=pg`；version **2.5.0**、healthz 200、readyz `{"status":"ready","db":"ok","driver":"pg"}`、8092 / 8093 healthz 200、未登录读草稿 401；PG 与容器内 SQLite 迁移均 **32 条 / max 0032**；近 10 分钟 5xx **0**；dist 内可检索「查看草稿」「数学画板」「导出含坐标系」「三角形 SSS」「文字标注输入」「白板网格」「data-draft-unclipped」与版本号 2.5.0。
- 生产实测（`build/release-250/prod-verify-250.mjs`，**34/34 PASS**）：登录 admin、课程 **53** 条、题库目录 **11,515** 个、题目详情、刷题页、考试页、组卷 facets（`scope=course` / `all`）均 200。
  - **数学画板**：坐标系 `aria-pressed=true` → `y=x²` → 圆（半径 2 单位）→ SSS 三角形，几何列表 **2 个**，画布数学层 **109,685 px**；切回「批注」后数学层仍可见（**109,210 px**）。
  - **交卷回看草稿**：学员刷题交卷 → 服务端 1 份快照，`math.functions=["x^2"]`、`math.axes.enabled=true`、笔画含 `math-circle / math-triangle / free` → 结果页「查看草稿」弹窗重绘 **44,807 px**；考试交卷 → 1 份快照 → 学员结果页弹窗 **1,451 px**。
  - **老师视角**：考试管理 → 成绩单每行「查看答卷」→ 学员答卷页（`?userId=`）→「查看草稿」弹窗 **1,451 px**；390 宽同样可见。
  - 验证用临时课程 / 课时 / 题库 / 考试 / 学员已清理：`draft_snapshots` 复核 **0 行**、`attempts` 回到 **22**，`questions 396,505` / `banks 13,258` / `users 6` / `schema_migrations 32` 与上线前一致。
- 观察 **10 分钟**（20 次采样 / 30 s，admin 会话探测）：healthz / courses / banks **全 200，0 条非 200**；P50/P95 = **2/3 ms、24/35 ms、26/28 ms**；`restarts=0`、容器 healthy、api 5xx 日志 **0 条**、PG 连接数 2。
- 回滚点：`bash /vol1/1000/microclass-deploy/rollback-2.5.0.sh`（`.image-tag=2.4.7` + `.env MC_VERSION=2.4.7` + `redeploy.sh`，回正式旧版）；`2.4.7-draft7` 镜像仍在、override 已归档，必要时可临时回预览。预览脚本已统一加「仅调试用」抬头，说明见部署目录 `PREVIEW-SCRIPTS-README.md`。

## [Unreleased]

> 以下草稿第三～七版是 2.4.6 / 2.4.7 预览期的过程记录；草稿功能以 **[2.5.0]** 为准。

### 草稿第七版：交卷存快照 / 结果页回看（2.4.7-draft7 预览）（2026-12-07）

**主题**：草稿从「刷新即清」变成「交卷后可回看」——刷题与考试交卷时，把本次会话里**所有有笔画的题**存到服务端；结果页每题下方出现「查看草稿」，用同一个渲染器重绘笔画、文字与数学图形。学生本人可看，老师/管理员也能在学员答卷页看到学生的演算过程。**预览版本，不占正式版本号**。

**实现**

- 迁移 `0032_draft_snapshots.sql`（纯加法）：`draft_snapshots(id, kind, attempt_id, question_id, payload, size_bytes, created_at)`；`UNIQUE(kind, attempt_id, question_id)` + `(kind, attempt_id)` 索引；`kind` 限 `quiz` / `exam`（应用层校验，避免 SQLite 与 PG 生成器对 CHECK 的表达分叉）。`created_at` 是 TEXT（UTC），插入时用 `nowText(driver)` 由服务层赋值（PG `datetime('now')` 不可用），DDL 默认值仅作 SQLite 兜底。
- 仓储 `draftSnapshotRepository.ts`：`ownerOf`（quiz 查 attempts、exam 查 exam_attempts）、`save`（同事务批量 `ON CONFLICT … DO UPDATE` 幂等覆盖）、`list`、`deleteByAttempt`；另导出 `purgeDraftSnapshotsForLesson(s)` / `purgeDraftSnapshotsForExam`。删课时 / 删考试时**先**按 attempts / exam_attempts 子查询清快照再删主表（快照无外键，不清理会留孤儿）。
- API：`POST /api/v1/draft-snapshots` body `{kind, attemptId, items:[{questionId, strokes, board?, math?, size?}]}`——仅作答记录本人可写（老师也不能替学生写）；`items ≤ 200`、单题 payload ≤ 256KB、整批 ≤ 2MB；`attemptId/questionId` 正整数、`kind` 枚举、`questionId` 不重复；upsert 覆盖。`GET /api/v1/draft-snapshots?kind=quiz&attemptId=123` → `{items:[{questionId, strokes, board?, math?, size?, createdAt}]}`——本人可读，教师/管理员可读任意并写 `draft_snapshot.read` 审计；学员读他人 403、attempt 不存在 404、kind 非法 400。不提供删除接口。
- 前端采集：`api/draft.ts` + `use-draft-snapshot.ts` + `draft-snapshot-collect.ts`。只采集有笔画的题（空题不发请求），随身带白板标记、采集时画布尺寸与数学视图（坐标系/函数表达式/参数，函数回看时重新解析，不传 AST）；刷题在 `QuizView` 交卷成功后、考试在 `use-exam-take` 交卷成功后（含倒计时自动交卷）保存；失败只 toast「草稿未能保存」，不阻断交卷。**不写 localStorage / sessionStorage / IndexedDB**，提交前草稿仍只活在内存。
- 结果页：`QuizView` 当前题卡下方、`ExamResultView` 每题下方按快照显示「查看草稿」；`QuizDraftSnapshot.vue` 用 `draft-scene` 重放笔画/文字/几何，数学层从快照重建，按采集宽高比等比适配弹窗（不变形），白板铺白纸、透明批注层保持透明底，无指针编辑，Esc / 关闭退出。exam 结果页拆出 `views/exam-result/{ExamResultQuestion,ExamResultOptions,ExamResultAnswer}.vue` 与 `exam-result-format.ts`，`ExamResultView` 从 508 行降到 328 行。
- 教师视角：`GET /exams/:id/result?userId=<学员 id>`（教师/管理员；学员传他人 403），响应带回 `student`；成绩单每行新增「查看答卷」链接，学员答卷页同样显示「查看草稿」。
- 边界：只存当前会话采集到的笔画（题图移动、缩放/平移等视图状态不入快照）；函数图像保留表达式与参数、重新解析后重绘；不提供快照删除/编辑接口；`created_at` 为 UTC 文本。

**测试与门禁**

- 单测：`vitest 1282 passed / 38 skipped`（基线 1262 + **20**）——`draft-snapshots.test.ts` 14 条（本人写读、他人写 403、老师/管理员读 200、学员读他人 403、老师 `?userId` 看答卷、`attempt` 不存在 404、`kind` 非法 400、`questionId/attemptId` 非法、items 201 上限、单题 256KB、整批 2MB、upsert 覆盖、删考试/删课时清理）；`draft-snapshot-collect.test.ts` 6 条（空题过滤、白板/数学/尺寸、函数只序列化可重建字段、等比适配、store 采集、无草稿不发请求）。
- E2E：**69 passed**（基线 67 + **2**，`draft-v7.spec.ts`）——刷题画草稿→交卷→服务端确实有快照→结果页弹窗笔画可见→Esc 关闭；考试画草稿→交卷→学员结果页可见→管理员 `?userId` 学员答卷页可见并重绘。
- 门禁：`prettier --check .` / `eslint .` 0 error（4 条历史 warning）/ `npm run typecheck` / `npm run build` / `node tools/check-file-size.mjs`（694 文件、19 项技术债）全通过；Impeccable detector `[]`；`design_review` 严重/高项逐条核对（触控 44px、图标按钮标签、深色模式、弹窗焦点/Esc）。

**预览部署**

- 镜像 `microclass:2.4.7-draft7`（sha `d3b91647087a`，901 MB；镜像创建 **2026-12-07 03:32:53**；运行时 `MC_VERSION=2.4.7`，版本接口仍 2.4.7）；`.image-tag=2.4.7-draft7`；override `/tmp/compose-2.4.7-draft7.override.yml`；正式 `microclass:2.4.7`（`c68231760564`）与 draft6（`00da03cbd16e`）/ draft5 / draft4 / draft3 / 2.4.6 / 2.4.5 / 2.4.4 全部保留。
- 迁移：先 `apply-migration-0032.sh` 在 PG 建表 + 唯一键/索引 + `schema_migrations 0032`（checksum `d2d6ad8f1b84…`）；SQLite 侧随容器启动迁移。部署后复核 PG `32|0032`、容器内 SQLite `schema_migrations {c:32,v:'0032'}`。
- 部署（维护锁）：force-recreate 后 readyz 第 **12 秒** 200；容器 `microclass:2.4.7-draft7 | running | healthy`；`MC_VERSION=2.4.7`、`MC_DB=pg`、readyz `{"status":"ready","db":"ok","driver":"pg"}`、healthz 200、version 2.4.7；dist 内可检索到「查看草稿」「草稿未能保存」「只读回看」；`GET /draft-snapshots` 未登录 401。
- 生产预览实测（`prod-verify-v7.mjs`，**9/9 PASS**）：version 2.4.7；readyz pg；学员上报 100% 观看解锁；刷题交卷后服务端 1 份快照、弹窗重绘笔画 **1386 px**；考试交卷后 1 份快照、学员结果页弹窗 **1386 px**；老师 `?userId` 学员答卷页弹窗 **1386 px**；390 老师视角弹窗笔画可见。验证用临时课程/考试/学员已清理，`draft_snapshots` 复核 0 行。
- 截图：`build/draft-v7/1440-quiz-result-draft-button.png`、`1440-quiz-draft-modal.png`、`1440-teacher-student-result.png`、`1440-teacher-draft-modal.png`、`390-quiz-result-draft-button.png`、`390-quiz-draft-modal.png`、`390-teacher-student-result.png`、`390-teacher-draft-modal.png`；生产实测截图 `prod-draft7-1440-quiz-modal.png`、`prod-draft7-1440-teacher-result.png`、`prod-draft7-1440-teacher-modal.png`、`prod-draft7-390-teacher-result.png`、`prod-draft7-390-teacher-modal.png`。
- 回滚演练（全程维护锁）：`draft7 → draft6 → draft7 → 正式 2.4.7 → draft7`，每步 readyz/version 复核；最终 `.image-tag=2.4.7-draft7`、容器 `healthy`、维护锁已删。脚本保留并 `bash -n` 检查通过：`deploy-draft7.sh`、`rollback-draft7.sh`（回 draft6）、`rollback-draft7-formal.sh`（回正式 2.4.7）、`nas-rollback-drill-v7.sh`、`nas-verify-v7.sh`、`apply-migration-0032.sh`。
- 用户预览入口：刷题/考试交卷后，结果页每题下方「查看草稿」；老师从「考试管理 → 成绩单 → 查看答卷」进入学员答卷页同样可看。`http://192.168.1.10:8091/lessons/2147/quiz`。

### 草稿第六版：数学画板（坐标系 / 函数图像 / 几何构造）（2.4.7-draft6 预览）（2026-12-07）

**主题**：把草稿从「能写能画」推到「能算能画」——新增与自由批注共用同一块画布、同一套撤销栈的数学画板：坐标系网格与刻度、最多 5 条函数图像、圆 / SSS / SAS / 正多边形几何构造，导出 PNG 时可选是否带上坐标系。**预览版本，不占正式版本号**。

**实现**

- `views/quiz/draft-math/parser.ts`（299 行）：自写递归下降解析器，**不使用 eval / new Function**；语法为 `expression → term → unary → power → primary`，幂右结合（`2^3^2=512`）、支持一元正负号与科学计数法；运算 `+ - * / ^`，13 个函数 `sin cos tan asin acos atan sqrt abs ln log exp floor ceil`，常量 `pi e`，变量 `x` 与参数 `a b c`。安全边界：标识符只认白名单（构造不出属性访问）、长度 ≤240、嵌套 ≤32；错误带位置（`MathExpressionError.position`），面板显示「第 N 个字符」。
- `views/quiz/draft-math/plotter.ts`（187 行）+ `geometry.ts`（177 行）：纯函数、可单测。视口换算 `屏幕 = pan + zoom × (原点 + 单位 × 数学坐标)`，y 轴向上；`24px × 1×/2×/4×` 网格档位、`chooseLabelStep` 取 1/2/5×10ⁿ 保证刻度间距 ≥56px；`sampleFunction` 按屏幕像素列采样，**NaN/∞（定义域空洞）断线、相邻列跳变超过画布高度 1.5 倍（渐近线 / tan 极点）断线**、单点段丢弃；`hitMathShape` 圆按圆周距离、多边形按描边距离与射线法内部命中。
- 几何校验：SSS 先校验三角形不等式（含 3/4/7 这类近似退化），再用余弦定理求顶点与 A/B/C 内角；SAS 由两边 b、c 与夹角 A 先求第三边 a，再求 B、C；正多边形边数必须是 3–12 整数、半径 >0；非法参数抛 `GeometryError`，面板 `role=alert aria-live` 行内显示。
- `use-draft-math.ts`（228 行）+ `use-draft-math-shapes.ts`（222 行）：坐标系、函数、参数、选中态与几何动作。**几何对象不是另一套数据**：以 `kind:'math-circle' | 'math-triangle' | 'math-polygon' + math` 的笔画写进同一个 `strokes` 数组，因此撤销 / 重做 / 清空 / 切题与手写笔迹完全一致；`draft-types.ts` 抽出纯类型，`use-quiz-draft` 保持 264 行。
- 画布接入：`use-draft-math-canvas.ts`（72 行）接管数学模式指针——圆「点圆心 → 拖拽定半径」、空白处点选图形；`math-render.ts` / `math-axes.ts` / `math-shapes.ts` 负责网格、轴线箭头、刻度数字、原点 O、函数曲线、圆半径标注、三角形边长与内角标注、多边形名称；颜色全部读 tokens（`--mc-chart-1..5`、`--mc-ink-*`、`--mc-primary`），文字带底色描边（halo）。**切回「批注」模式时数学层保持可见**，用户可以在函数图像上继续手写演算；只有清空数学内容后才移除。
- 导出：`composeDraftCanvas` 增加可选 math 层，导出固定 1×；面板「导出含坐标系/网格」开关（默认开）控制是否把坐标系 / 函数 / 几何画进 PNG，关闭时只导出普通笔迹，和 v5 行为一致。
- 面板：`QuizDraftMathPanel.vue`（217 行）+ 坐标 / 函数 / 几何 / 表单 / 模式 6 个小组件（76–277 行，均低于 300 行硬上限）。桌面贴右侧固定面板；≤1023px 改为底部抽屉（最高 58dvh，可收起/展开），输入框 44px、按钮 44px、不横向溢出；`QuizDraftModes` 提供「批注 / 数学」模式切换，数学模式收起画笔工具，工具条在 390 宽保持两行。
- 无障碍：所有输入有 `<label>` / `aria-label`，错误 `role=alert aria-live=polite`，开关 `aria-pressed`，面板 `role=region aria-label`，Esc 逐层收口（取消选中 → 取消待定圆心 → 收起面板 → 退出批注），Delete 删除选中图形，画布 `aria-label` 播报坐标系/函数/图形数量。
- 边界：函数为单变量显函数 `y=f(x)`，不支持隐函数 / 参数方程 / 不等式；只做 5 条函数、3 个共享参数；构造对象可选中删除但不能拖拽移动；导出为整页 1×，不按当前缩放视口裁切；仍是纯内存演算纸，刷新即清。

**测试与门禁**

- 单测：`vitest 1262 passed / 38 skipped`（基线 1218 + **44**）——parser 18 条（优先级、右结合幂、13 函数、常量/参数、隐式乘法、未知符号、括号/长度/嵌套、无 eval 通道）、geometry 13 条（SSS 3-4-5、等边、不等式/退化/非正数、SAS 余弦定理与 0/180 边界、正六边形顶点/边长、重心平移、格式化）、plotter 13 条（双向映射、缩放平移、网格档位、可见范围、刻度步长、x² 连续、sqrt 定义域、1/x 两段、tan 多段、参数、圆/三角形命中）。
- E2E：**67 passed**（基线 58 + **9**，`draft-v6.spec.ts`）——开启/关闭坐标系、y=x² 曲线出现且隐藏/删除生效、切回批注后曲线仍在、非法表达式行内报错并改对、SSS 3/4/5 绘制 + 撤销/重做 + Delete + 非法三边、SAS 第三边与角度标注、圆点圆心/输入半径/像素单位、正多边形 3–12 校验、导出含/不含坐标系 PNG 非白像素对比、390 底部抽屉 + 输入 ≥44px + 无横向溢出。
- `prettier --check .` / `eslint .` 0 error（4 条历史 warning）/ `npm run typecheck` / `npm run build` / `node tools/check-file-size.mjs`（683 文件、19 项技术债）全通过；Impeccable detector `[]`；`design_review` 严重/高项逐条核对（移动端 44px、无 100vh、错误态/空态齐全）。
- 视觉回归：设计系统图标集未新增图标，明暗快照不变。
- 截图：`build/draft-v6/` 共 32 张（1440 / 390 × 明暗 × 坐标系、y=x²+sin(x)、两条函数、SSS 三角形、圆、正六边形、面板）+ 3 张生产实测图。

**预览部署**

- 镜像 `microclass:2.4.7-draft6`（sha `00da03cbd16e`，901 MB；构建完成 **2026-12-07 02:58:43**；运行时 `MC_VERSION=2.4.7`，版本接口仍 2.4.7）；`.image-tag=2.4.7-draft6`；override `/tmp/compose-2.4.7-draft6.override.yml`；正式 `microclass:2.4.7`（`c68231760564`）与 draft5（`37932757d4e7`）/ draft4 / draft3 / 2.4.6 / 2.4.5 / 2.4.4 全部保留。
- **02:58** 部署（维护锁；force-recreate 后 readyz 第 **2 秒** 200，容器 `healthy`）；NAS 侧复核 `.image-tag=2.4.7-draft6`、`MC_VERSION=2.4.7`、readyz `{"status":"ready","db":"ok","driver":"pg"}`、healthz 200、version 2.4.7；dist 内可检索到「数学画板」「导出含坐标系」「三角形 SSS」。
- 生产 Playwright 实测（`/lessons/2147/quiz`）：**19/19 PASS**——坐标系网格有像素、y=x² 曲线、切回批注后曲线仍在、SSS 3/4/5、圆 r=2、正六边形 R=2、导出 `draft-<题号>.png`（195,355 B，非白 449,285 px，含坐标系/函数/几何）、390 面板 `x=8 y=346.5 374×489.5`、函数输入 44px、无横向溢出、无页面运行时错误；截图 `build/draft-v6/prod-draft6-1440-curve.png`、`prod-draft6-1440-shapes.png`、`prod-draft6-390.png`。
- 回滚演练（全程维护锁）：`draft6 → draft5 → draft6 → 正式 2.4.7 → draft6`，每步 readyz/version 复核通过，最终 `.image-tag=2.4.7-draft6`、容器 `healthy`、维护锁已删；随后补一处「切回批注后数学层保持可见」修复，重构建 draft6 并重部署复测 **19/19 PASS**。脚本保留并 `bash -n` 语法检查通过：`deploy-draft6.sh`、`rollback-draft6.sh`（回 draft5）、`rollback-draft6-formal.sh`（回正式 2.4.7）、`nas-rollback-drill-v6.sh`。
- 用户预览入口：刷题页题号旁「草稿」→ 工具条「数学」→ 右侧/底部数学面板；`http://192.168.1.10:8091/lessons/2147/quiz`。

### 草稿第五版：文字标注 / 导出 PNG / 缩放平移 / 白板网格 / 移动题图越界修复（2.4.7-draft5 预览）（2026-12-07）

**主题**：把草稿从「能画」补成「能讲清楚」——新增文字工具，点画布就地写结论；支持把当前题草稿导出 PNG；补双指/滚轮缩放与平移，画大图不糊；白板可开 24px 方格纸；工具 / 笔宽 / 颜色 / 橡皮模式按会话记忆。同时修复移动题图只能在题卡内移动的回归：题干富文本的 `overflow-x:auto` 会裁掉平移出去的图，sticky 答题卡也会盖住它。**预览版本，不占正式版本号**。

**实现**

- `use-quiz-draft.ts`（289 行）：`DraftKind` 增加 `text`，文字是一种单点「笔画」（`points:[落点] + text + fontSize + ink`），与线条共用同一个数组与撤销栈；新增 `addText / fontSize / grid / view` 与 `replaceTransient / replaceFrom`（拖动中间帧不压栈，松手只补一步历史）；工具状态改为从 `draft-memory` 初始化；
- `draft-view.ts`（99 行）+ `use-draft-view-state.ts`：纯函数视图变换，`屏幕位置 = pan + zoom × 归一化坐标 × 画布尺寸`；缩放围绕焦点反解 pan，1×~4×、平移夹在 ±(画布×倍率)；`screenToDraft` 负责落笔逆映射；
- `use-draft-gesture.ts`（194 行）：双指捏合 / 双指平移、Ctrl(⌘)+滚轮缩放、空格+拖动与中键拖动平移；第二根手指落下时打断刚开始的笔画；视图只影响渲染，不改笔画坐标；
- `use-draft-text.ts`（190 行）：点空白就地输入（Enter/点空白确认、Esc 取消），点已有文字选中后可拖动、方向键微调（Shift 加速）、Delete 删除；全部进同一撤销栈；
- `draft-scene.ts`（104 行）：一帧合成「24px 方格纸 → 笔画 → 预览 → 未完成曲线 → 文字选中框」；`draft-render.ts` 增加文字绘制（`textBaseline=top`）；
- `draft-export.ts`（76 行）+ `use-draft-export.ts`（40 行）：在离屏画布按 1× 重放笔画/文字，透明批注层导出透明底、白板导出纸白底；**网格、选中框、缩放/平移都不进 PNG**；文件名 `draft-<题目id>.png`，移动端提示可长按保存；
- 工具条拆成 8 个小组件：`QuizDraftToolbar`（只排版）+ `QuizDraftHead` + `QuizDraftTools`（8 工具）+ `QuizDraftFontSizes`（14/18/24）+ `QuizDraftWidths` + `QuizDraftEraserModes` + `QuizDraftPalette` + `QuizDraftActions`（撤销/重做/清空/白板/网格/导出）+ `QuizDraftZoom`（倍率 + −/+ + 复位）+ `QuizDraftTextInput` + `QuizDraftToast`；390 宽 8 个 44px 工具仍塞进一行，规则行自动换行、无横向溢出；
- 工具记忆：`draft-memory.ts` 模块级会话状态（工具/颜色/笔宽/橡皮模式/字号），切题与路由往返不重置，整页刷新重置；刻意不写 localStorage/sessionStorage/IndexedDB；
- **移动题图越界修复**：`use-draft-image-move` 给有位移的图 `position:relative; z-index:30`，并给题干富文本宿主 `.rich` 挂 `data-draft-unclipped` → `overflow:visible`；图可拖到题卡外并盖住选项/答题卡，退出批注保留，复位/刷新自动还原；
- 无障碍：文字输入框 `aria-label="文字标注输入"`、导出按钮 `aria-label="导出 PNG"`、缩放倍率 `aria-live` + `aria-label="当前缩放 N%"`、画布 `aria-label` 带缩放与选中态；Esc 逐层收口（取消文字选中 → 取消曲线 → 退出）。

**边界**

- 文字为单行、无富文本/斜体/字重选择；暂不支持二次编辑内容（删除后重写），拖动与微调可撤销；
- 导出的是「整页草稿」而不是当前缩放视口：倍率只影响屏幕，不影响 PNG；
- 缩放/平移是视图状态，切题与退出批注复位到 1×；不做手势惯性；
- 白板网格 24px、墨色 8%，只在白板显示且不参与导出；
- 仍是纯内存演算纸：刷新即清，工具记忆也只在本次 SPA 会话内。

**测试与门禁**

- 单测：`vitest 1218 passed / 38 skipped`（基线 1198 + 20）——文字落字/撤销重做、空白文字、拖动中间帧、视图夹取与焦点逆变换、文件名/位图尺寸、网格开关、工具记忆跨 store 继承与重置、文字包围盒/命中；
- E2E：**58 passed**（基线 51 + 7）——新增 `draft-v5.spec.ts`：文字输入/撤销/删除/Esc 优先级、导出下载文件名与非空、白板+网格导出无网格、200% 缩放落笔位置与复位、网格开关、工具记忆（切题/刷新）、390 八工具 44px 不溢出、题干嵌图拖出题卡并校验 `.rich` 裁切解除 + z-index + 切题/刷新；
- 视觉回归基线更新：设计系统图标集 72 → **73**（新增 `text` 图标），明暗两张快照重建；
- `prettier` / `eslint` 0 error / `typecheck` 0 error / `build` / size guard 通过（664 文件 / 19 项技术债）。

**预览部署**

- 镜像 `microclass:2.4.7-draft5`（sha `37932757d4e7`，901 MB；运行时 `MC_VERSION=2.4.7`，版本接口不变）；`.image-tag=2.4.7-draft5`；override `/tmp/compose-2.4.7-draft5.override.yml` 指向 draft5；正式 `microclass:2.4.7`（`c68231760564`）与 draft4（`52910aa7dc7f`）/ draft3 / 2.4.6 / 2.4.5 / 2.4.4 全部保留；
- 2026-12-07 **02:21:12** 构建完成，**02:23:38** 部署（维护锁；force-recreate 后 readyz 第 **2 秒** 200，容器 `healthy`）；NAS 侧复核 `.image-tag=2.4.7-draft5`、`MC_VERSION=2.4.7`、readyz `{"status":"ready","db":"ok","driver":"pg"}`、healthz 200、version 2.4.7；dist 内可检索到「文字标注输入」「白板网格」「data-draft-unclipped」；
- 生产 Playwright 实测（`/lessons/2147/quiz`）：**41/41 PASS**——8 工具、文字输入/撤销/重做、导出 `draft-5649.png`（103,834 B）、200% 缩放与复位、白板网格线 alpha=38、题图拖到题卡外（x=50 < card=170）且 z-index=30 / `.rich` 裁切解除、390 八工具 44px 不溢出；截图 `build/draft-v5/prod-draft5-1440-text.png`、`prod-draft5-1440-grid.png`、`prod-draft5-1440-image.png`、`prod-draft5-390.png`；
- 回滚演练（全程维护锁）：`draft5 → draft4 → draft5 → 正式 2.4.7 → draft5`，每步 readyz/version 复核通过，最终 `.image-tag=2.4.7-draft5`、维护锁已删；脚本保留：`deploy-draft5.sh`、`rollback-draft5.sh`（回 draft4）、`rollback-draft5-formal.sh`（回正式 2.4.7）；
- 用户预览入口：刷题页题号旁「草稿」→ 全屏批注层；`http://192.168.1.10:8091/lessons/2147/quiz`。

### 草稿第四版：加粗笔迹 / 两种橡皮 / 曲线 / 移动题图（2.4.7-draft4 预览）（2026-12-07）

**主题**：按用户反馈把草稿从「能写」推到「顺手写」——默认墨迹从 2px 加粗到 4px 并给细/中/粗三档；橡皮拆成整笔擦与局部擦；补曲线工具；再对齐竞品的「移动题图」，让带配图的题可以把图拖开、放大看细节。工具条重排为 7 工具 + 笔宽/橡皮模式 + 四色 + 撤销重做清空白板 + 退出，桌面一行、移动端多行且按钮 ≥44px。**预览版本，不占正式版本号**。

**实现**

- `use-quiz-draft.ts`（250 行）：新增 `width`（thin/medium/thick）、`eraseMode`（stroke/pixel）、`curvePoints`/`curvePending` 与 `addCurvePoint / finishCurve / cancelCurve`；笔画增加 `width` 字段，落笔时定格当前笔宽，换档不改旧笔迹；曲线不足两点视为取消，切题/关层自动收口；`setTool('move')` 顺手退出白板（白板纸面会盖住题图）；
- `use-quiz-image-shifts.ts`（75 行）：`Map<题目 id, Map<图片序号, {dx,dy,scale}>>` 纯内存保存题图变换，按题隔离；缩放夹在 50%~300%，平移 ±4000px；`zoomImage` 每次 ±20%，退出批注不重置、刷新即清；
- `use-draft-canvas.ts`（299 行）：指针层承接自由笔/直线/矩形/圆/曲线/两种橡皮；曲线为点锚点交互（`detail≥2` 或 320ms 原地双击结束，Enter 完成，Esc 取消），悬停实时预览；局部擦除边拖边用 `destination-out` 预览，松手提交为 `kind:'erase'` 笔画；整笔擦按命中删整条，两者都走同一撤销栈；
- `draft-render.ts`（195 行）：笔宽 2/4/6px 统一作用于所有工具；自由笔迹改用「中点二次贝塞尔」平滑；曲线用 Catmull-Rom 转三次贝塞尔（严格过锚点）；`kind:'erase'` 用 `globalCompositeOperation='destination-out'` 扣像素，因为每帧都是「清空 → 按顺序重画」，擦除可重放、可撤销、缩放不跑；
- `draft-geometry.ts`（175 行）：新增 `INK_WIDTH_PX`、`ERASER_BRUSH_PX`、`catmullRomSegments`、`bezierPoint`、`curvePolyline`；曲线命中按采样折线判断，`erase` 轨迹不会被整笔擦误删；
- 工具条拆成 5 个小组件：`QuizDraftToolbar`（263 行，只负责排版）+ `QuizDraftTools`（70）+ `QuizDraftWidths`（106）+ `QuizDraftEraserModes`（97）+ `QuizDraftActions`（136）；桌面一行（提示 / 7 工具 / 笔宽或橡皮模式 / 四色 / 动作 / 退出），≤1023px 折成「7 工具+退出 / 笔宽或模式+四色 / 动作」三行；曲线上方单独一行「曲线 · N 个点 + 完成 / 取消」；移动端 7×44px 工具 + 44px 退出塞进一行，提示行默认隐藏，少盖 54px 题干；
- 题图移动：`QuizDraftImageMover`（111 行）+ `use-draft-image-move.ts`（216 行）。**事件穿透方式**：不把画布设成 `pointer-events:none`（否则题干链接/选项会一起变回可点），而是在画布 capture 阶段做「图片矩形命中转发」——指针落在 `#quiz-question img` 的 rect 内才进入拖图，其余位置画布照旧不响应；图片变换写内联 `transform: translate() scale()`（不改布局、不改题目数据）；选中后缩放条锚在图片下方（下方放不下翻到上方），另有方向键平移（8px / Shift 32px）与自动选中第一张作为非拖拽路径；
- 快捷键：Ctrl/Cmd+Z 撤销、Ctrl/Cmd+Shift+Z 重做、Esc 先取消未完成曲线再退出、Enter 完成曲线、B/E/L/R/C/M 切工具；工具条按钮 `aria-pressed`、曲线状态 `role=status`、缩放条 `aria-live`，画布 `aria-label` 带上「曲线进行中 N 点」；
- `QuizStage` 常驻挂 `QuizDraftImageMover`：退出批注后图片变换仍保留，切题按题恢复；`QuizDraftOverlay` 里移动模式只切光标类，不整层关掉指针。

**边界**

- 仍是纯内存演算纸：不写 localStorage / sessionStorage / IndexedDB，不上送服务端，刷新即清；题图变换也只在内存里；
- 曲线用 Catmull-Rom（过锚点）而不是可拖控制柄的贝塞尔编辑器，落笔后不支持再改锚点；曲线至少两个点才落笔；
- 局部擦除按像素扣，无法「恢复某一小块」——只能撤销整条擦除轨迹；
- 题图缩放会盖住周围内容（transform 不改布局），刷新即回原样；不提供复位按钮（刷新即复位）；
- 移动题图退出后保留变换（按用户可能继续看图答题的假设），刷新才回原样。

**测试与门禁**

- 单测新增 16 条：笔宽三档与落笔定格、两种橡皮、曲线落笔/取消/撤销、题图按题隔离与缩放/平移边界、Catmull-Rom 首尾与命中、erase 轨迹不可被整笔擦；
- 基线：`vitest 1198 passed / 38 skipped`（1182 + 16）；E2E **51 passed**（46 + 5，新增 `draft-v4.spec.ts`：笔宽像素密度、曲线、两种橡皮、移动题图拖动/缩放/方向键/切题/刷新、390 触控尺寸）；
- 视觉回归基线更新：设计系统页图标集 64 → 66（新增 `curve` / `move` 图标），`design-system-light/dark` 两张快照重新生成并复核；
- `prettier` / `eslint` 0 error / `typecheck` 0 error / `build` / size guard 通过（648 文件 / 19 项技术债）；Impeccable 检测器空结果；
- 截图：`build/draft-v4/`（1440 / 390 × 明暗 × 工具栏/加粗笔迹/整笔擦/局部擦/曲线/移动题图，24 张）。

**预览部署**

- 镜像 `microclass:2.4.7-draft4`（sha `52910aa7dc7f`，901 MB；运行时 `MC_VERSION=2.4.7`，版本接口不变）；`.image-tag=2.4.7-draft4`；override compose `/tmp/compose-2.4.7-draft4.override.yml` 指向 draft4，正式 `microclass:2.4.7`（`c68231760564`）/ 2.4.6 / 2.4.5 / 2.4.4 全部保留；
- 2026-12-07 **01:30:49** 首次构建完成（`569e7d44122e`），部署后复核发现桌面「移动题图」提示过长把「退出」挤到第二行，收短提示后 **01:36:43** 重建（`52910aa7dc7f`）、**01:38:04** 重新部署；force-recreate 后 readyz 第 **2 秒** 200；维护锁部署时加、完成后删；
- 生产 Playwright 实测（`/lessons/2147/quiz` 第 7 题，题干配图）：**24/24 PASS**——7 工具、笔宽三档且默认中 4px、曲线落笔、整笔擦默认/局部擦切换、选中图自动出缩放条、拖动 `translate(36px,20px)`、放大 120%、退出保留、390 工具 44×44 且无横向溢出；截图 `build/draft-v4/prod-draft4-1440-toolbar.png`、`prod-draft4-1440-move.png`、`prod-draft4-390.png`；
- 生产接口复核：version 仍 `2.4.7`、readyz `{"status":"ready","db":"ok","driver":"pg"}`、healthz 200、近 10 分钟 5xx=0、容器 `healthy`；
- 回滚演练：`bash /vol1/1000/microclass-deploy/rollback-draft4.sh` → 正式 `microclass:2.4.7`（readyz 200 / version 2.4.7），再 `deploy-draft4.sh` 回到 draft4；两次均成功，回滚脚本保留；用户预览入口：刷题页题号旁「草稿」→ 全屏批注层（有配图的题可直接用「移动题图」拖图）。

### 草稿第三版：全屏批注层（2.4.7-draft3 预览）（2026-12-07）

**主题**：删掉侧边抽屉与「在题目上写」的模式切换，草稿只剩**一块铺满可视区的透明画布**——题干、选项、答题卡都在墨迹下面，题干外的空白处也能直接写。顶部吸附一条半透明浮动工具条（提示 / 笔·直线·矩形·圆·橡皮 / 四色 / 撤销·重做·清空·白板 / 退出）；题号旁的入口胶囊打开后变「退出草稿」并抬到画布之上。批注时选项、翻页与交卷禁用，Esc 或「退出」恢复；白板仍是全屏，换成不透明白纸，墨色自动切深。**预览版本，不占正式版本号**。

**实现**

- 新增 `QuizDraftOverlay.vue`（129 行）：`position: fixed; top: var(--mc-topbar-height); bottom: 0`，画布铺满可视区；顶栏不被覆盖，主题/导航按钮仍可点。画布 z-index=modal、工具条单独 teleport 到 body 并高一档，入口胶囊打开时再高一档（z=modal+1），三者不互相压住；
- 重写 `QuizDraftToolbar.vue`（285 行）：桌面一行排完（提示 / 工具 / 四色 / 编辑 / 白板 / 退出）；≤1023px 自动折三行（提示+退出 / 五工具 / 四色+撤销重做清空白板），移动端退出与工具均 ≥44px，色块 32px 视觉 + 44px 热区；
- 删除 `QuizDraftPad.vue`（219 行）、`QuizDraftModeSwitch.vue`（84 行）、`QuizDraftAnnotatedCard.vue`（53 行）、`QuizDraftAnnotateBar.vue`（132 行）、`QuizDraftBoard.vue`（196 行）、`QuizDraftSurface.vue`（143 行）：侧边 / 批注 / 白板三种外壳合并为一块画布，草稿组件从 9 个降到 4 个；
- `use-quiz-draft`（170 行）去掉 `mode` / `annotating` / `setMode`，只保留 `open` / `board`；每题 Map、撤销重做各 20 步、纯内存刷新即清全部保留；
- `use-draft-canvas` / `draft-render`：`readInkPalette(scope)` 从画布自身读墨色；新增 `styles/base/draft-paper.css`，白板用「纸白底 + 深墨」——`--mc-ink-*` 由 `--mc-paper-fg` 与语义色 `color-mix` 派生，暗色主题下浅墨画白纸不会看不见；色块在暗色工具条上加纸白描边，选中勾改纸白；
- 批注时 `QuizQuestionCard` 的选项/填空/简答全部 `disabled`，收起「标记疑问」；`QuizActionBar` 的翻页/答题卡/标记禁用；桌面答题卡保持可见但不接受键盘操作（`inert`）；交卷按钮由页面接收 `draft-open-change` 后禁用；
- 无障碍：Esc 关闭并 `preventDefault`；关闭后焦点回到入口胶囊；画布 `role=application` + `aria-label`（第 N 题全屏批注层），工具/色块/白板 `aria-pressed`，清空二次确认按钮的 `aria-label` 同步；
- 进入批注锁页面滚动（fixed 画布与滚动内容不会错位），退出 / 路由离开时还原。

**边界**

- 仍然只做本次会话的演算纸：不写 localStorage / sessionStorage / IndexedDB，也不上送服务端，刷新即清空；
- 不做无限撤销：撤销 / 重做各 20 步封顶；几何图形只存起止两点，落笔后不支持二次拖拽改形；
- 批注层不改题干与选项数据；退出后选项恢复，已判分的题继续保持禁用；
- 白板与透明层是同一份笔画，换纸面不新增撤销步；关闭草稿顺手关白板。

**测试与门禁**

- `apps/web/test/quiz-draft.test.ts` 17 → 18 条：模式相关用例改为「全屏批注层只有一块画布」；新增「白板与透明层共用同一份笔画，切换不新增撤销步」「关闭后重新打开仍能撤销」；
- `tests/e2e/draft.spec.ts`（3 条）+ `tests/e2e/draft-v3.spec.ts`（3 条）替换原 6 条：进入全屏批注层、题干外空白处真实落笔（并从 canvas 像素确认）、选项与交卷禁用、退出恢复、几何工具/撤销重做/橡皮/清空、白板不透明白底且仍全屏、Esc/焦点回收/aria-pressed、390 无横向溢出；
- 基线：`vitest 1182 passed / 38 skipped`（1181 + 1）；E2E **46 passed**（1.5 min）；`typecheck` 0 error；`eslint` 0 error；`prettier`；`build`；size guard 通过（641 个文件 / 待偿还技术债 19 个）；Impeccable 检测器空结果；
- 截图：`build/draft-v3/`（1440 / 390 × 明暗：entry / overlay / toolbar / board，16 张）+ 生产预览实测 5 张。

**预览部署**

- 镜像 `microclass:2.4.7-draft3`（sha `dbc103707802`，901 MB；运行时 `MC_VERSION=2.4.7`，版本接口不变）；`.image-tag=2.4.7-draft3`；保留 `microclass:2.4.7`（`c68231760564`）/ 2.4.6 / 2.4.5 / 2.4.4 回滚；
- 2026-12-07 **00:26:34** 部署（维护锁；force-recreate **5 s**，readyz 第 **2 秒**）；NAS 验证 **13/13 PASS**（含 `readyz` driver=pg、容器 `MC_VERSION=2.4.7`、批注层 `data-draft-overlay/data-draft-canvas` 在 dist、入口 chunk 200、近 10 分钟 5xx=0）；**00:27 删锁**；
- 生产 Playwright 实测（管理员 → `/lessons/38/quiz`）：画布 `x=0 y=56` 铺满 1440×844、题干外空白 `x=85`（题卡左缘 170）落笔 1 条 + 题干 1 条、3/3 选项与交卷禁用、退出后 3/3 恢复且焦点回入口、白板 `rgb(255,255,255)` 全屏、390 无横向溢出且退出 **76×44**；截图 `build/draft-v3/prod-*.png`；
- **首次 00:21:39 部署失败**：Windows 打的源码包把 `db/migrations` 打成 700，容器以 `1000:1000` 启动时 `EACCES` 重启；**立即回滚 2.4.7**（00:22 起 readyz 200），补运行时 `chmod -R a+rX /app/db /app/apps /app/ops/scripts`（commit `8b08199`）后重建部署成功；
- 回滚：`bash rollback-draft3.sh`（`.image-tag=2.4.7` + `MC_VERSION=2.4.7` + `redeploy.sh`）；用户预览入口：刷题页题号旁「草稿」→ 全屏批注层；`http://192.168.1.10:8091/lessons/38/quiz`。

### 2.4.7：草稿第二版（原题批注层 / 几何工具 / 四色 / 撤销重做 / 全屏白板）（2026-12-06）

**主题**：「草稿」从"旁边一块空画板"升级为"能在原题上演算"——题干与选项上直接铺一层透明墨迹，圈关键词、划掉错误项、连辅助线都行；批注期间选项自动禁用（指针与键盘都关住），按 Esc 或点「退出批注」立刻恢复答题。同时补齐直线／矩形／圆、四色墨迹、撤销／重做与全屏白板。侧边抽屉、原题批注、全屏白板三块画板共用同一份按题存的笔画，切来切去不丢线。

**实现**

- `use-quiz-draft`（193 行）：三种展示共用 `Map<题目 id, 笔画[]>`；撤销、重做各一条按题快照栈，上限 20 步，落新笔清空重做栈；`mode` / `board` / `annotating` 由同一 store 派生，`setMode` 顺手打开草稿，`close` 一并关白板；
- `QuizDraftSurface`（146 行）：一块 canvas 三种外壳（`pad` / `annotate` / `board`），`data-draft-surface` 标识当前形态、`data-strokes` 暴露笔数；批注层透明、绝对定位铺满题卡，不遮文字也不改布局；
- `QuizDraftAnnotatedCard`（57 行）：激活时给题卡加虚线框并覆盖墨迹层；关住选项靠两层——覆盖层 `pointer-events` 挡指针，父级同时把题卡 `disabled` 挡 Tab，少了任意一层都能被绕开；
- `use-draft-canvas`（重构后 184 行）+ `draft-render`（92 行）+ `draft-geometry`（107 行）：Pointer Events 落笔，坐标归一化；自由笔 / 直线 / 矩形 / 圆统一渲进同一 canvas；矩形任意方向拖都得非负宽高，圆半径按像素距离换算（200×100 画布上也是正圆），橡皮按描边命中（矩形内部、圆心不误删）；
- `QuizDraftAnnotateBar`（135 行）：题卡上方吸顶工具条，常驻「批注模式：Esc 退出后答题」提示、模式切换与「退出批注」；移动端没有 Esc，退出按钮补到 44px；
- `QuizDraftModeSwitch`（86 行）：侧边草稿 / 在题目上写两段式按钮，`aria-pressed` 同步；`QuizDraftPalette`（111 行）：墨黑 / 红 / 蓝 / 绿四色，色块选中加勾与主色环（不单靠颜色表达），移动端 32px 视觉 + 44px 热区；
- `QuizDraftToolbar`（219 行）：笔 / 直线 / 矩形 / 圆 / 橡皮 / 撤销 / 重做 / 清空 / 全屏白板；`QuizDraftBoard`（199 行）：铺满视口、题干顶部作参照、锁页面滚动，Esc 或按钮退出后回到进入前的模式；
- `QuizStage`（226 行）：`cardDisabled = 已判分 || 批注中`；Esc 逐层收口（白板 → 草稿）；草稿打开时键盘热键让位（`blocked: drawerOpen || draftOpen`），桌面答题卡自动收起；
- 草稿入口 `QuizDraftToggle` 贴到题号同一行（水平距离 <120px），移动端仍是 ≥44px 悬浮按钮；新增 `pen-line` / `shrink` 等图标；`tokens.css` 增加 `--mc-ink-black|red|blue|green` 四个墨色 token；
- 组件从 `QuizDraftPad` 拆成 8 个小组件（Pad / Surface / Toolbar / Palette / ModeSwitch / AnnotateBar / AnnotatedCard / Board），单文件都压在 300 行以内，样式继续跟组件走。

**边界**

- 仍然只做本次会话的演算纸：不写 localStorage / sessionStorage / IndexedDB，也不上送服务端，刷新即清空；
- 批注层只画在题面之上，不改题干与选项数据；退出批注后选项恢复原状，已判分的题继续保持禁用；
- 不做无限撤销：撤销 / 重做各 20 步封顶；几何图形只存起止两点，落笔后不支持二次拖拽改形（要改就撤销重画）；
- 侧边 / 批注 / 白板不是三份数据：只是同一份笔画换一块画布挂载，所以来回切不丢线。

**测试**

- 新增 `apps/web/test/draft-geometry.test.ts`（9 条）：归一化夹取、矩形反向拖、圆半径像素换算、点到线段距离、橡皮命中（自由笔迹 / 直线 / 矩形描边 / 圆周 / 老数据缺省 kind）；
- 扩充 `apps/web/test/quiz-draft.test.ts`（7 → 17 条）：撤销后可重做、重做到底即停、落新笔清空重做栈、20 步上限也约束重做、切模式与开关草稿不丢笔画、白板不碰笔画、草稿相关文件不得出现持久化 API；
- 新增 `tests/e2e/draft-v2.spec.ts`（3 条）：批注模式选项全部 disabled → 圆 / 直线 / 矩形真实落笔 → 撤销重做 → 切回侧边笔画仍在 → Esc 后选项恢复可点并选中 → 刷新清空；白板铺满视口、Esc 回原模式；移动端 390 入口 ≥44px、批注条可见、白板无横向溢出；
- 基线：`vitest 1181 passed / 38 skipped`（2.4.6 为 1162 / 38，+19）；E2E **46 passed**（43 + 3）；`typecheck` 0 error；`eslint` 0 error（4 条既有 warning）；`prettier`；`build`；size guard 通过（645 个文件 / 待偿还技术债 19 个）。

**发布与回滚**

- 镜像 `microclass:2.4.7`（sha `c68231760564`，895 MB）；**保留 `2.4.6`（`97039c750a95`）、`2.4.5`、`2.4.4` 用于回滚**；`.env` 保持 `MC_DB=pg`，`MC_VERSION` 随 `.image-tag` 同步为 2.4.7（备份 `.env.bak-2.4.7-20261206-232831`）；
- 低峰部署（2026-12-06 23:28:31，带 `.maintenance` 维护锁）：redeploy 就绪 **2 s**（总耗时 16 s），运行镜像校验为 `microclass:2.4.7`；预热五个接口 **1.6–3.1 ms**；验证通过后已删维护锁（看门狗 cron 仍 1 条）；
- 线上验证 **24/24 全绿**（另 5 项状态记录）：`version=2.4.7`、`healthz 200`、`readyz {status:ready, db:ok, driver:pg}`；登录（admin）、课程 53 条、题库 13,258 个、题目详情、刷题页 `/lessons/38/quiz`（3 题，SPA HTML 200）、考试页 `/exams/20/take` HTML 200、8092 healthz 与首页 200；
  - **批注构建产物证据**：`use-quiz-flow-RC95WwAv.js` 内含「在题目上写」「data-draft-surface」「批注模式：Esc 退出后答题」，入口 chunk `/assets/index-kjnnz1WQ.js` HTTP 200（27,478 B）；
  - **Playwright 生产实测**（管理员登录 → `/lessons/38/quiz`）：题号旁「草稿」入口（与题号同排，水平距离 32px）→ 切「在题目上写」→ `data-draft-surface=annotate`，3 个选项 radio **全部 disabled** → 红色「圆」工具画圆（`data-strokes 0→1`，canvas 有效像素 **2,375**）→ 截图 → Esc → 批注层消失、radio **disabled 3→0**、点选项成功选中（`checked=true`）；截图 `build/deploy-247/annotate-1440-{before,open,after-esc}.png`；
  - 组卷 facets：`scope=course` 200（0.49 s，total=3）、`scope=all` 200（0.31 s，total=396,505）；公告建 / 改 / 删 200，`audit_logs` 29,669→29,672（PG 写入）；
- 观察 **10 分钟**（20 次采样 / 30 s）：healthz / courses / banks **全 200，0 条非 200**；P50/P95 = **12/17 ms、14/17 ms、9/11 ms**；`restarts=0`（api 与 db 均 0）、容器 healthy、api 5xx 日志 **0 条**、PG 连接 2；
- 数据面：临时考试 / 临时公告均已删除（`exams=0`、`announcements=0`）；`questions 396,505`、`attempts 22`、`schema_migrations 31` 与上线前一致；8092 版本同步显示 2.4.7；
- 失败回滚：`printf '2.4.6' > .image-tag && sed -i 's/^MC_VERSION=.*/MC_VERSION=2.4.6/' .env && bash redeploy.sh`（数据层不变，PG 数据不受影响）。

### 2.4.6：刷题 / 考试页草稿板（每题独立、刷新即清空）（2026-12-06）

**主题**：练习页与考试页新增「草稿板」——题卡右上角一键打开，随手演算，不用再找纸。每道题一份独立草稿，切题自动保留、切回来仍在；数据只存在 `QuizStage` 组件内存里，**刷新即清空**，不写 localStorage / sessionStorage / IndexedDB，也不上送服务端。

**实现**

- `useQuizDraft`（90 行）：`Map<题目 id, 笔画[]>` + 每题独立的 20 步撤销栈；`select` 只切当前题号，`replace` / `undo` / `clear` 只动当前题；空画板清空不产生撤销步；
- `useDraftCanvas`（241 行）：Canvas 2D + Pointer Events；坐标归一化到 `[0,1]` 存储，`devicePixelRatio` 适配，窗口尺寸变化按新尺寸重绘不丢笔画，`touch-action: none` 防移动端滚动抢手势；
- `QuizDraftPad.vue`（295 行）：桌面右侧滑出面板（`clamp(360px, 27vw, 420px)`，起于顶栏下方，避开题头与题干）；≤1023px 变 55vh 底部抽屉；`role=dialog` + `aria-labelledby`，Esc 关闭，打开时焦点进面板；
- `QuizDraftToggle.vue`（90 行）：桌面挂在题卡右上角（「草稿」图标 + 文案），移动端变右下悬浮按钮（≥44px，固定在底部答题操作条上方、不压「下一题」）；已落笔时带小圆点，`aria-pressed` 表达开合；
- `QuizDraftToolbar.vue`（166 行）：画笔（2px，`--mc-text` 墨色）/ 橡皮（整条擦除，不按像素擦）/ 撤销（最多 20 步）/ 清空（二次确认，清空后仍可撤销回来）；
- 练习页 `QuizView` 与考试页 `ExamTakeView` 都传 `draft`，错题本不开启；草稿打开时键盘热键让位（`blocked: drawerOpen || draftOpen`），桌面端答题卡自动收起、移动端保留；
- 新增 `eraser` / `undo` 图标；设计系统页图标集变高，同步更新明暗两套视觉基线。

**边界**

- 只做「本次会话内的演算纸」：不跨刷新、不跨设备，也不进错题本与解析；
- 切题只切题号，不清笔画；关闭面板不清笔画；只有刷新 / 离开页面才清空；
- 不做无限撤销：历史 20 步封顶，超出丢最早一帧（长演算不吃内存）。

**测试**

- 新增 `apps/web/test/quiz-draft.test.ts`（7 条）：切题独立、未选中不串题、撤销 / 清空可恢复、20 步上限、空题清空不产生撤销步、开关不清笔画、实现里不得出现本地存储 API；
- 新增 `tests/e2e/draft.spec.ts`（3 条）：练习页真实落笔画两笔 → 改窗口尺寸笔画不丢 → 切题空 / 切回在 → 撤销到 0 → 橡皮整条擦除 → 清空二次确认并可撤销 → 刷新清空；考试页同一套画板 + Esc 关闭重开内容还在 + 刷新清空；移动端 390 悬浮入口 ≥44px、抽屉约 55vh、无横向溢出；
- 基线：`vitest 1162 passed / 38 skipped`（2.4.5 为 1155 / 38，+7）；E2E **43 passed**（+3）；`typecheck` 0 error；`eslint` 0 error（4 条既有 warning）；`prettier`；`build`；size guard 通过（636 个文件 / 待偿还技术债 19 个）。

**发布与回滚**

- 镜像 `microclass:2.4.6`（sha `97039c750a95`，895 MB）；**保留 `2.4.5`（`3f7572db3ffe`）与 `2.4.4`（`911fe77da712`）用于回滚**；`.env` 保持 `MC_DB=pg`，`MC_VERSION` 随 `.image-tag` 同步为 2.4.6（备份 `.env.bak-2.4.6-20261206-222052`）；
- 低峰部署（2026-12-06 22:21，带 `.maintenance` 维护锁）：redeploy 就绪 **2 s**，运行镜像校验为 `microclass:2.4.6`；预热五个接口 **1.6–2.8 ms**；验证通过后已删维护锁（看门狗 cron 仍 1 条）；
- 线上验证 **23/23 全绿**：`version=2.4.6`、`healthz 200`、`readyz {status:ready, db:ok, driver:pg}`；登录（admin）、课程 53 条、题库 13,258 个、题目详情、刷题页 `/lessons/38/quiz` HTML 200、考试页 `/exams/19/take` HTML 200、8092 healthz 与首页 200；
  - **草稿入口证据**：构建产物 `use-quiz-flow-DJxrrPdD.js`（35,485 B）内含「切换题目自动保留」「草稿画板」「data-strokes」，HTTP 实取该 chunk 200；
  - **Playwright 生产实测**（管理员登录 → `/lessons/38/quiz`）：按钮 `aria-label=打开草稿` → 面板 `role=dialog` 出现（`aria-pressed=true`，提示「切换题目自动保留 · 刷新页面后清空」）→ 画一笔 `data-strokes 0→1`、canvas 有效像素 **993** → 下一题 0 / 切回 1（每题独立）→ Esc 关闭；截图 `build/deploy-246/draft-1440-{before,open,closed}.png`；
  - 组卷 facets：`scope=course` 200（0.47 s，total=3）、`scope=all` 200（3.71 s，total=396,505）；公告建 / 改 / 删 200，`audit_logs` 29,657→29,660（PG 写入）；
- 观察 **10 分钟**（20 次采样 / 30 s）：healthz / courses / banks **全 200，0 条非 200**；P50/P95 = **14/19 ms、16/18 ms、13/13 ms**；`restarts=0`（api 与 db 均 0）、容器 healthy、api 5xx 日志 **0 条**、PG 连接 2；
- 数据面：临时考试 / 临时公告均已删除（`exams=0`、`announcements=0`）；`questions 396,505`、`attempts 22`、`schema_migrations 31` 与上线前一致；
- 失败回滚：`printf '2.4.5' > .image-tag && bash redeploy.sh`（同时把 `.env` 的 `MC_VERSION` 改回 `2.4.5`；数据层不变，PG 数据不受影响）。

### 2.4.5：修复 PG 下组卷选题树 facets 500（2026-11-28）

**主题**：`GET /api/v1/exams/:id/facets?scope=course|all` 在 PG 上**必 500**，组卷向导第①步「选范围」不可用。根因是 SQL 不满足 PG 的 `GROUP BY` 严格性（SQLite 宽松，sqlite 用例与 E2E 都抓不到，只有真库会撞出来）。修掉这一条，并把全仓同类写法审计了一遍。

**根因**

- `apps/api/src/db/repositories/exam-facets.ts` 的题库维度：`SELECT q.bank_id, COALESCE(b.name,''), COUNT(*) … GROUP BY q.bank_id` —— `b.name` 既不在 GROUP BY 也不在聚合里，PG 报 `column "b.name" must appear in the GROUP BY clause or be used in an aggregate function`；
- 生产 PG **只读**复现（`docker exec microclass-db psql`，course=18）：同一条 SQL 直接报上述错误；`/taxonomy` 正常，所以只有 facets 挂；
- 书册/题型/难度三条查询本身合法（PG 允许 GROUP BY 引用输出别名），真正的 500 只有题库那一条。

**修复**

- 题库维度改 `COALESCE(MAX(b.name), '')`：每个 `bank_id` 只对应一行 `banks`，`LEFT JOIN` 失配时 MAX 为 NULL 再 COALESCE 成空串，语义与 SQLite 时代一致；
- 册次/章节、难度档、知识点清单把分组键抽成 SQL 常量（`BOOK_KEY_SQL` / `CHAPTER_KEY_SQL` / `POINT_KEY_SQL`），**SELECT 与 GROUP BY 引用同一个字符串**。顺带修掉 PG 的另一个坑：`GROUP BY book` 这类裸别名在 PG 里优先匹配**输入列**，`NULL` 与 `''` 会被拆成两组（树上出现两个「未标注」），SQLite 则按输出别名分组；
- 生产 PG 只读实测（course=18，26,814 题）：册次 35 组 / **105 ms**、题库 50 组 / **125 ms**；`scope=all` 册次 1,042 组 / **183 ms**。

**同类审计（全仓 `GROUP BY` / `HAVING` / `SELECT DISTINCT` + `ORDER BY`）**

- **修**（都是「GROUP BY 裸别名被 PG 当输入列」的 NULL/'' 拆组，生产数据当前无 NULL，属潜在问题）：`bankCatalogQueries.catalogUnboundBooks`、`bankRepository.kindStats`、`bankSectionQueries` 的 `view=book` / `view=course`、`question-stats.difficultyStats`（改 `GROUP BY 1,2,3,4`）、`questionStatsRepository`（改 `GROUP BY 1`）；
- **记**（本仓未发现）：`HAVING` 引用输出别名（PG 不允许）；`SELECT DISTINCT` + `ORDER BY` 表达式不在 select list；
- **不在范围内**：`bankFolderBackfill` / `bankFolderReorg` / `practiceLinkBackfill` 是只在 SQLite 上跑的一次性运维脚本（`MC_DB=pg` 不触发）；
- 方言清单新增 **#32 / #33**（`docs/postgres-migration.md`），含症状与守卫位置。

**测试**

- 新增 `apps/api/test/pg-facets.test.ts`：真 PG 装配**整站**走 HTTP 路由，facets `scope=course` / `scope=all` 均 200，断言册次→章节分组、题型/难度/题库计数、NULL 册次/章节只出现一棵「未标注」、题库名非空；points 两个 scope 同验（3 条用例）；
- 扩充 `apps/api/test/exam-facets.test.ts`：sqlite 下 `scope=course`（只本课程）/ `scope=all`（跨课程）、空册次/章节/知识点归到「未标注」、题库计数（13 条用例）；
- PG 套件在 NAS **一次性容器**（`microclass_test` 库、`--cpus 2 --memory 2g`、跑前 `guard-io.sh` 实测 `/vol1 util=21%`）实跑：**7 files / 59 tests passed**（含新增 pg-facets 3 条）；全程未启第二份 API、生产库 `questions` 396,505 行未变；
- 基线：`vitest 1155 passed / 38 skipped`（改前 1152 / 35，+3 通过、+3 条 PG 用例默认 skip，只增不减）、`typecheck` 0 error、`eslint` 0 error（4 条既有 warning）、`prettier`、`build`、size guard（631 文件 / 技术债 19）。

**发布与回滚**

- 镜像 `microclass:2.4.5`（sha `3f7572db3ffe`，895 MB）；**保留 `2.4.4`（`911fe77da712`）用于回滚**；`.env` 保持 `MC_DB=pg`，`MC_VERSION` 随 `.image-tag` 同步为 2.4.5；
- 低峰部署（2026-11-28 01:02，带 `.maintenance` 维护锁）：redeploy **22 s**、readyz 第 **2 秒** 200、预热五个接口均 <4 ms；验证通过后已删除维护锁（看门狗 cron 仍 1 条）；
- 线上验证（新建临时考试 id=15，课程 18）：`version=2.4.5`、`healthz 200`、`readyz {status:ready, db:ok, driver:pg}`；
  - **`GET /exams/15/facets?scope=course` → 200**（0.60 s，total **26,814** / 3 册次 / 35 章节 / 2 题型 / 3 难度 / 50 题库，books 计数合计 = total）；
  - **`GET /exams/15/facets?scope=all` → 200**（0.32 s，total **396,505** / 103 册次 / 1,042 章节 / 5 题型 / 3 难度 / 50 题库，books 计数合计 = total）；
  - `excludeInExam=1` 同 200；组卷第①步同入口的 `/points?scope=course|all`（200，200 条）与 `/taxonomy`（200，106 个知识点）均正常；
  - 其他关键接口：课程 200、题库目录 200（23 ms）、目录章节 200（392 ms）、题目列表 200、课时 quiz/practice 200、公告/设置 200、`/practice-links?bankId=6743` 200（不带 bankId 的 400 是既有参数校验）、8092 宿主进程 200；
- 观察 **10 分钟**（20 次采样 / 30 s）：healthz / readyz / courses / banks **全 200，0 条非 200**；P50/P95 = **15.8/19.7 ms、2.5/3.4 ms、13.4/19.4 ms、26.2/32.7 ms**；`restarts=0`（api 与 db 均 0）、容器 healthy、api 日志 `level=50` 与 `statusCode=5xx` 均 **0 条**；
- 数据面：临时考试已删除（`exams=0`），生产 `questions` 396,505 行未变、`microclass_test` 只在测试库重建 schema；
- 失败回滚：`printf '2.4.4' > .image-tag && bash redeploy.sh`（数据层不变，PG 数据不受影响）。

### 2.4.4：难度校准批量化 + 题库筛选折叠（2026-11-27）

**主题**：两件独立改动 —— ① 难度校准不再逐题查库，10 万题从 1520 ms 降到 858 ms、落库从 1822 ms 降到 1188 ms（PG 下少 10 万次往返）；② 题库筛选条把低频条件折进「更多筛选」，首屏只留题型/难度/关键词，次级条件数挂在按钮上。

**难度校准批量化（`45bf4f9`）**

- **批量取数**：新增 `difficultyScoresByIds`，按 500 个 id 一条 `IN` 查询取先验分；`calibrate` 把候选按 500 题分块、块间让出事件循环，替代逐题 `difficultyScoreOf`；
- **内存计算**：校准数学抽到 `domain/difficultyCalibration`（批量与逐题同口径），先验分、样例顺序、返回结构与 dry-run 语义保持不变；
- **批量落库**：`setDifficulty` 先写临时表（多行 `VALUES`，500 行/条），再用一条 `UPDATE` 关联回 `questions`；PG 走 `UPDATE ... FROM`（hash join），SQLite 走 `id IN` + 相关子查询（SQLite 的 `UPDATE ... FROM` 会全表扫目标表：396,000 行实测 7.2 s vs 1.8 s）；
- **preview/apply** 的逐题打分抽到 `services/difficultyScoring`，页大小 2000→1000 并让出事件循环；`apply` 仍跳过 manual/calibrated、`calibrate` 仍按作答样本做 Beta 收缩；
- **实测**（本地临时 SQLite：396,000 题 / 100,000 题有作答 / 500,000 条 attempts）：先验分取数 **873 ms（100,000 次查询）→ 210 ms（200 次 IN 查询）**；校准全程（含 answerStats 647 ms）**1520 ms → 858 ms**；落库 100,000 条 **1822 ms → 1188 ms**；PG 下 100,000 次往返变 200 条 INSERT + 1 条 UPDATE（LAN 按 0.2–0.5 ms/次估算 20–50 s → <1 s）。`difficultyService.ts` 385 → 289 行，从行数基线移除。

**题库筛选折叠（`0fa0135`）**

- **首屏三个高频条件**：题型、难度、关键词；章节、小节、题组、标签、知识点、只看「解析只有图片」、显示偏好与重置收进「更多筛选」面板；
- **按钮计数**：`更多筛选 · N` 的 N = 已启用的次级条件数（标签/知识点按单个值计数），与收起时那行可删除 chips 一一对应；选 ≥2 项且「同时包含」时 chip 带后缀；chip 的 `×` 与面板走同一套 setter / search；
- **展开状态**记在 sessionStorage：分页、切题、切视图、刷新都不收起；重置只清条件、不收起面板；展开/收起 150 ms，只动透明度与位移；
- ≤900 px 纵向排列，按钮 / 输入 / 下拉 / 移除按钮均 44 px，无横向溢出；`FilterMultiSelect` 的标签与下拉包成一对，空间不足时整对换行；
- 组件拆为 `QuestionFilters.vue`（195 行）+ `QuestionFiltersMore.vue`（159 行）+ `QuestionFilterChips.vue`（95 行）；筛选语义与接口参数不变。

**质量**

- 新增 `apps/api/test/difficulty-batch.test.ts`（批量 vs 逐题分数/等级/样例逐题一致、0/1/恰好一块/跨块、dry-run 不写库、跨 500 行分块落库）+ `apps/api/test/perf-difficulty.ts`（性能对照）；
- 基线：`vitest 1152 passed / 35 skipped`（只增不减）、E2E 40/40、typecheck 0 error、eslint 0 error、prettier、build、size guard（631 文件 / 技术债 19）。

**发布与回滚**

- 镜像 `microclass:2.4.4`（sha `911fe77da712`）；保留 `2.4.3`（`04fc99e56cfa`）用于回滚；`.env` 保持 `MC_DB=pg`，`MC_VERSION` 由残留的 2.4.2 同步为 2.4.4（NAS UI 重构不会再拉到旧镜像）；
- 线上验证（2026-11-28 00:00 低峰 redeploy，带维护锁，**23/23 全绿**）：`version=2.4.4`、`readyz {db:ok,driver:pg}`、登录、课程 53 门（7 个分类 + 3 门未归类）、题库 13,258 库、题目详情、刷题（课时 38 / 3 题，提交 score 1/3）、组卷（建考试→随机抽 2 题→卷面 2 题→删除）、公告建改删、设置读取、8092 healthz 与首页全部 200；新接口 `GET /questions/difficulty` 200（首调 838 ms 冷查询、复调 160 ms）与 `POST /questions/difficulty/calibrate` dry-run 200；题库筛选页 `/admin/banks` 200、`/banks/:id/questions` 带筛选参数 200；PG `attempts` 20→22、`audit_logs` 29,580→29,594、`schema_migrations` 31、临时考试已删（exams=0）；
- 观察 10 分钟（20 次采样 / 30 s）：healthz/courses/banks 全 200，**P50/P95 = 2.3/3.9 ms、26.2/40.3 ms、11.3/14.4 ms**；`restarts=0`（api 与 db 均 0）、api 5xx 日志 0 条；慢查询 1 条（00:00:15 难度 stats 首调 831 ms，复调 160 ms，已在部署窗口内焐热）；维护锁按时删除、watchdog cron 保持 1 条；
- 失败回滚：`printf '2.4.3' > .image-tag && bash redeploy.sh`（数据层不变，PG 数据不受影响）。

### 2.4.3：非法 id 返回 400（不再 500）+ 看门狗维护锁（2026-11-27）

**主题**：修 2.4.2 切 PG 后暴露的两个小问题 —— ① 路径里的非数字 id 被 PG 当 bigint 绑参，
抛 `invalid input syntax for type bigint`（22P02）变成 **500**；② 维护窗口里看门狗会把
刚停下的 api 又 `docker restart` 拉起来。两处都只动边界，业务语义不变。

**修复**

- **非数字 `:id` → 400**：新增 `apps/api/src/http/idParams.ts`
  - `parseIntegerId(raw, label)`：只接受正的安全整数，否则抛 `AppError.badRequest`；
  - `registerIntegerIdGuard(v1)`：在 `/api/v1` 插件作用域挂 `preValidation`，统一校验所有路由的
    `id` / `qid` / `questionId` 路径参数 —— **新增 `:id` 路由自动受保护**，不需要每个 handler 记得写；
    `:hash` / `:file` 等非主键参数不受影响；
  - 鉴权钩子是根级 `preValidation`、先执行：未登录访问 `/questions/abc` 仍是 **401**，登录后才是 **400**；
  - 错误信封与项目一致：`{error:{code:'BAD_REQUEST',message:'id 非法（必须是正整数）',requestId}}`；
  - `banks-folders` / `tags` 里原有的手写 id 校验改为复用 `parseIntegerId`（单一实现）。
  - 覆盖清单（全部 `:id` / `:qid` / `:questionId` 路由）：questions、banks、banks/folders、
    banks/:id/questions、questions/:id/{tags,groups,image}、exams（含 paper/paper.html/paper.docx/pool/
    facets/points/taxonomy/blueprint/compose/parallel/structure/take/submit/result/scores/scores.csv）、
    exams/:id/questions/:qid（candidates/replace/PUT/DELETE）、courses、categories、lessons（含 knowledge/
    video/video-sources/hls/notes/quiz/practice/probe）、knowledge、media-roots、lesson-covers、course-cover、
    stats/lessons|courses、notes、tags、practice-links、question-groups（含 items/:questionId）、
    admin/announcements、question-images、users。
- **PG 的 `SUM(bigint)` 聚合回 string（真 PG 套件发现，顺带修）**：`SUM(bigint)` / `AVG(...)` 在 PG 里是
  numeric（OID 1700），node-postgres 默认回 string —— 生产 `/banks/catalog` 实测
  `"questionCount":"2068"`（不是 `2068`），前端累加会变字符串拼接。`db/pg/pool.ts` 把 1700 也解析成
  number（本库没有 numeric 列，聚合值远小于 2^53），与 SQLite 语义对齐。
- **看门狗维护锁**：`ops/deploy/watchdog.sh`
  - 重启前检查 `/vol1/1000/microclass-deploy/.maintenance`（或用 `MC_MAINTENANCE=1`）；
    存在时只记一行 `维护中（...），跳过重启` 并退出：不探测、不计数、不重启，同时清空失败计数；
  - 在「健康检查」前与「真要 docker restart」前各查一次 —— 维护窗口刚好开在两次失败之间也不会误重启；
  - 锁路径可用 `MC_MAINTENANCE_FILE` 覆盖；`docs/deploy.md` §9、`docs/postgres-migration.md` §12.2、
    `docs/pg-cutover-runbook.md` §3.2 补「先 `touch .maintenance` 并停 watchdog cron，结束后删除」。

**测试**

- 新增 `apps/api/test/id-params.test.ts`（10 条）：`/questions/abc`、`/banks/abc`、`/exams/abc` → 400（含
  统一错误信封断言）、嵌套 `:id` 路由 → 400、`0/-1/1.5/1e3/超长数字` → 400、未登录仍 401、
  合法 id 仍 200/404、`parseIntegerId` 与 `assertIntegerIdParams` 边界；
- 新增 `apps/api/test/pg-http-id.test.ts`（3 条，`MC_PG_TEST_URL` 下运行）：第一个**以 `MC_DB=pg` 装配整站**
  的测试 —— 真 PG 上 `/questions/abc`、`/banks/abc`、`/exams/abc` → 400，合法数字 id 仍 404；
- 基线：`vitest 1145 passed / 35 skipped`（改前 1134 / 31，只增不减：+11 通过、+4 条 PG 用例默认
  skip）、E2E 40/40、typecheck 0 error、eslint 0 error、prettier、build、size guard（626 文件 / 技术债 20）。

**发布与回滚**

- 镜像 `microclass:2.4.3`（sha `04fc99e56cfa`）；保留 `2.4.2`、`2.3.3-stable`；`.env` 保持 `MC_DB=pg`；
- 线上验证（2026-11-27 04:27 低峰 redeploy，带维护锁）：`version=2.4.3`、`readyz {db:ok,driver:pg}`、
  登录、课程（53 门）、题库（13,258 库）、题目详情、刷题（课时 38 / 3 题）、组卷（建考试→抽 2 题→
  细目表→试卷→删）、公告（建改删）、8092 全部 200；`/questions/abc`、`/banks/abc`、`/exams/abc`
  均 400 `BAD_REQUEST`；观察 10 分钟（20 次采样）healthz/readyz/courses/announcements 全 200、
  `restarts=0`；维护锁按时删除、watchdog cron 保持原样；
- 失败回滚：`printf '2.4.2' > .image-tag && bash redeploy.sh`（数据层不变，PG 数据不受影响）。

### 2.4.2：PG 切流（生产已切 `MC_DB=pg`）（2026-11-27）

**主题**：把最后 3 处仍用同步 `Db` 的仓储迁到 `AsyncDb`（`MC_DB=pg` 下审计/练习链接/体检缓存
不再落回 SQLite），并**于 2026-11-27 02:59 完成生产切流**：`MC_DB=pg`、镜像 `microclass:2.4.2`、
24 项验证全绿、观察 20 分钟无异常。切流前 SQLite 与 PG 的 30 表行数（454,135 行）与 10 组聚合指纹完全一致。

**切流结果**

- `microclass:2.4.2`（sha `c1279ce13772`）运行在 PG 上；`readyz` 报 `driver=pg`；
- 24 项验证含写路径证据：刷题提交 `attempts` 13→15、审计 `audit_logs` 29,538→29,541（**全部落 PG**）、
  组卷建/抽/读/删、公告建/改/删、`schema_migrations` 31=31、PG 连接 2；
- 预热对照：`/banks/catalog` 2.8 ms（2.4.1 SQLite 冷页 **54.6 s**）、`/courses` 1.7 ms；
- 备份：SQLite 库 tar 311 MB（sha `0303f4c3…`）+ `pg_dump -Fc` 121 MB（sha `c09c691e…`）；
- 回滚点：`2.4.2 + MC_DB=sqlite`（L1）/ `2.4.1`（L2）/ `2.3.3-stable`（L3），SQLite 卷全程未动；
- 可复跑命令与证据路径：**`docs/pg-cutover-runbook.md`**；
- 切流后修复（`b8fa57d`）：`/banks/catalog` 与 `/banks/catalog-sections` 在 PG 下 500 —— `?1` 编号占位符被
  `?`→`$n` 重写器拆成 `$11`，以及 `HAVING`/`ORDER BY` 引用裸 camelCase 别名被折叠成 `bankcount`；
  修 SQL + 新增 `test/bank-catalog-async.test.ts`（6 条源码守卫 + sqlite 计数对照）与 1 条真 PG 用例，
  重建镜像 `e1e6d3f6f13c` 后复验 24/24、慢查询 0 条。

**代码**

- `auditRepository`：`write` / `flush` / `recent` 全异步（71 个调用点补 `await`，`onClose` 优雅关闭时
  `await flush()`）；`writeBuffered` 仍是「攒 200 ms 或 50 条一次事务」，审计失败不影响主流程；
- `practiceLinkQueries`（`PracticeLinkRepository`）：10 个方法异步；方言 #27 `question_id IS ?` →
  `nullSafeEq`（PG 用 `IS NOT DISTINCT FROM`）、#22 `INSERT OR IGNORE` → `ON CONFLICT (link_id, lesson_id)
DO NOTHING`、#14 `lastInsertRowid` → `RETURNING id`，id/外键 int8 在仓储边界收敛（#17）；
- `bankHealthCacheRepository`：`get` / `save` / `checkpoint` 异步；`checkpoint()` 在 PG 模式是空操作
  （`PRAGMA wal_checkpoint` 是 SQLite 专有，PG 没有 WAL 文件回收语义）；`BankHealthCoordinator` 的
  `get` / `status` / `ensureFresh` 随之异步，`/banks/health` 与 `/banks/health/status` 补 `await`；
- 新契约测试 `apps/api/test/repo-async-audit-links.test.ts`（14 条）：3 个仓储「返回 Promise 且只经
  `AsyncDb`」（同步 `Db` 桩一碰就抛）、4 个方言表达式、int8 收敛、装配层注入断言、sqlite 真库读写一轮
  （create → findById、课时关联幂等、覆盖式设置）；
- `/readyz` 改探**当前驱动**（`AsyncDb`）并回报 `driver`：原先只 ping 同步 SQLite，`MC_DB=pg` 之后
  即使 PG 挂了也永远 200，而 `redeploy.sh` 正是拿 readyz 当部署成功闸门。

**质量**：`vitest 1128 passed / 30 skipped`、E2E **40/40**、typecheck 0 error、eslint 0 error、
prettier、build、size guard（625 文件 / 技术债 20）。

**切流动作（详见 `docs/pg-cutover-runbook.md` 与 `docs/pg-migration-progress.md` §7.11）**：
`microclass:2.4.2` 镜像、`verify-parity.sh`（30 表行数 + 10 组指纹）、备份（SQLite 库 tar + `pg_dump -Fc` + sha256）、
最终 Runbook（步骤 / 时间 / 验证清单 / 回滚命令）；`load-pg.sh` 顺手加了「导出产物 `chmod a+rX`」
（切流时踩到 root 0600 导致 COPY `Permission denied`）。

### 2.4.1：修复 SQLite `mmap_size` 过大导致的请求阻塞（2026-11-27）

2.4.0 上线后 `/banks/catalog` 等大聚合接口把事件循环卡住 25 s+：mmap 设成 2 GB 时，机械盘上的冷页是
**按页同步缺页**（每页一次随机读，约 12 ms/页），一次大扫描就变成逐页读盘风暴。
`mmap_size` 回退到 **256 MB**（可用 `MC_SQLITE_MMAP_MB` 覆盖），大扫描退回 `read()` + 内核预读；
`cache_size` 保留 256 MB。**默认行为不变，仍 `MC_DB=sqlite`。**

### 2.4.0：数据层异步化（默认仍 SQLite）+ 题库域 PostgreSQL 就绪（2026-11-27）

**主题**：为切 PostgreSQL 做的数据访问层改造。**默认行为不变**（`MC_DB=sqlite`），
生产上线后仍是 SQLite；`MC_DB=pg` 是代码路径，等剩余域迁完再切。

**已完成迁移的域**

- 公告（announcements）
- 题库（banks）**读写全量**：目录/章节/列表/详情/统计 + 创建/更新/删除/绑定/批量回填
- 题目（questions）**写入**：创建/编辑/删除/批量插入/批量删除/难度/回填/指纹重算
- 设置（settings）：写走数据库、读走进程内快照（`load()` 在启动时装载，写后同步更新）

**关键机制**

- `AsyncDb` 端口：`?` → `$n` 占位符自动改写；`transaction(async tx)` 保证同一连接、抛错整批回滚
- 自增统一 `INSERT … RETURNING id`；难度阈值等 JSON 仍存 settings
- 体检子进程按 `MC_DB` 选择设置来源；题库/题目聚合仍读 SQLite（剩余域迁完再切）

**稳定性**

- SQLite 读内存化：页缓存 64→256 MB、`mmap_size` 256 MB→2 GB、只读连接 `query_only=ON`
- api 容器 healthcheck：`start_period` 20→60 s、`retries` 3→5（避免部署/冷启动被看门狗误判）

**质量**：`vitest 939 passed / 6 skipped`、E2E **40/40**、eslint 0 error、build/size guard 全绿；
新增事务回滚测试（banks / questions 各一组）。

### 2.3.3：SQLite 读内存化 + 设置读取走内存快照（2026-11-26）

**问题**：生产两次整站无响应（约 3 分钟），根因一致 —— 同步 `node:sqlite` 在机械盘上读页阻塞事件循环，
`/api/v1/healthz` 连续超时，只能靠看门狗重启恢复。

**改动**：

- SQLite 连接参数（`apps/api/src/db/client.ts`，仅 `MC_DB=sqlite`）：
  `cache_size` 64→**256 MB**、`mmap_size` 256 MB→**2 GB**、只读连接加 `query_only=ON`；
  `synchronous=NORMAL` / `busy_timeout=5000` / `journal_size_limit=64MB` 不变。
- 设置读取改走**进程内快照**（`SettingsRepository.load()/getSync`）：写仍走数据库（sqlite / PG 双栈），
  写完同步更新快照；体检子进程启动时 `await load()`。为后续 PG 迁移铺路，同时不再让同步读设置阻塞请求。

**实测**：NVMe 副本上接口 P50 几乎不变（热页已命中），收益在机械盘冷页；容器 RSS 80→104 MB（上限 2 GiB），
WAL 77→121 KB，`quick_check=ok`。

**质量**：`vitest 924 passed / 5 skipped`、E2E **40/40**、eslint 0 error、prettier、size guard、build 全绿。

### 2.3.1：题库体检改为后台 worker（修复冷缓存全站卡死，2026-11-20）

**问题**：`GET /api/v1/banks/health` 是同步驱动的 SQLite 全表聚合（生产 39.6 万题 / 库 1.2GB、
NAS 机械盘），冷缓存时把 Node 事件循环占住约 **6.5 分钟**：期间所有接口超时、健康检查 unhealthy，
而管理端「总览」首页恰好会请求它（缓存键 `bankId|limit`，预热用的 limit 与总览的 limit 不同，等于必中冷缓存）。

**改法**：

- 迁移 `0031_bank_health_cache.sql`：单行表 `bank_health_cache(id CHECK(id=1), computed_at, payload)` 持久缓存（进程重启保留）；
- 体检聚合搬进 `worker_threads`（自己的只读 SQLite 连接，`apps/api/src/workers/bankHealthWorker.ts`），主线程不再阻塞；
- 接口语义：缓存未过期（TTL 24h）→ 200 全量结果；否则触发一次 worker 并**立即 202**
  `{status:'computing', startedAt, retryAfterMs:3000}`；新增轻量 `GET /banks/health/status`（ready/computing/stale）；
  `?refresh=1` 强制重算（教师/管理员，审计 `bank.health.refresh`）；同一时刻只允许一个 worker；
- 启动预热：listen 后 30s 检查缓存，过期才在后台触发（不再阻塞启动）；
- 前端：管理端总览与题库体检弹窗把 202 当正常中间态 —— 显示「体检计算中（后台进行，可继续操作）」，
  每 3s 轮询 status，完成后自动刷新；失败显示原因 + 重试按钮；
- 兼容：带 `bankId` 的按库体检体量小，仍同步 200，旧契约不变。

**性能**：冷缓存时 `/banks/health` < 200ms 返回 202，期间 `/healthz` 仍 200（旧实现会整体卡住）；
worker 算完写缓存，之后请求直接命中（实测预热结果 `ms≈388000` 的那次阻塞不再发生在请求线程）。
**质量**：单测 +10（202/缓存命中/过期/status/refresh 权限/并发只起一个 worker/结果落库/单行表约束/耗时断言）。

### 2.3.0：题组与变式 + 自由标签与高级检索（2026-11-11）

**版本**：2.2.1 → 2.3.0（P0「题组 / 变式关联」+ P1「自由标签与高级检索」，均为净室自主实现，未引入第三方代码）

**P0 题组与变式关联**

- 数据：迁移 `0029_question_groups.sql`：`question_groups`（标题 / 备注 / 创建人）、`question_group_items`（role = `stem` 母题 / `variant` 变式，组内 sort），外键 `ON DELETE CASCADE`，一道题可同属多个组
- 接口：`/api/v1/question-groups` 增删改查 + `POST /:id/items` 批量加入（已存在则更新角色）+ `DELETE /:id/items/:questionId` + `GET /api/v1/questions/:id/groups`；题库题目列表与组卷题池支持 `groupId` 筛选；一个组最多 50 题、标题 1~100 字、备注 ≤2000 字
- 界面：题库页「题目 / 题组」视图切换；题组列表（母题数 / 变式数 / 总题数）+ 详情（母题在前、变式按 sort，可移出）；题目编辑弹窗「所属题组」（下拉 + 母题/变式 + 移出）；筛选条「题组」下拉；组卷挑题左栏按题组筛、中栏「整组加入（母题在前）」

**P1 自由标签与高级检索**

- 数据：迁移 `0030_tags.sql`：`tags`（名字唯一，大小写不敏感）、`question_tags`（题目 ↔ 标签多对多，外键级联）；同迁移给 `question_groups` 补 `updated_at` 并在改标题/加题/移题时刷新（列表排序与接口 `updatedAt` 改用它）
- 接口：`/api/v1/tags` 增删改查（重名 409、名称归一、带题目数聚合）、`GET/POST /api/v1/questions/:id/tags`（覆盖式设置）、`POST /api/v1/questions/tags`（批量 add / remove / replace）、`GET /api/v1/questions`（跨题库列表）；题目列表与组卷题池新增 `tagIds` + `tagMode=any|all`，知识点多选新增 `points` + `pointMode=any|all`
- 界面：题库页第三个视图「标签」（列表 + 新建/重命名/删除）；筛选条标签多选 + 任意/全部 + 「筛选出 X / Y」；知识点多选 + 任意/全部；题目表格批量条「加标签 / 去标签」（弹窗内可新建标签）；题目编辑弹窗标签 chips；组卷挑题左栏标签筛选
- 权限与审计：读接口登录即可，写接口教师 / 管理员；审计 `tag.create/update/delete`、`question.tags.set/batch`、`question_group.*`

**质量**：单测 +41 条（P0 20 + P1 18 + 回归 3）；E2E 40/40；prettier / eslint / typecheck / vitest / build / 文件行数守卫全绿。

**修复（验收后）**：移动端触控目标修正 —— 组卷题型/难度 chip、批量打标「加/去标签」切换、筛选条复选框行在 ≤900px 补到 44px；标签 chip 的移除按钮桌面 20→24px、移动端仍走 44px 兜底。

### 信息架构：首页拆为数据看板，课程大厅去掉冗余（2026-10-17）

**首页（/）** = 数据看板 + 快捷跳转：问候与现状、我的学习看板（学习时长/已完成课时/
完成练习/错题待复习 + 等级与升级差额 + 总进度）、学习资产、最近在学、12 个快捷跳转
（学习入口 4 个 + 教学管理入口 8 个，管理员可见）。课程不再放首页。

**课程大厅（/hall）** = 纯浏览页。删掉与别处重复的四块：

- 主视觉（品牌主张 + 大搜索 + 「浏览全部课程」+ 刷新）—— 首页已有品牌与看板
- 实力数据带（课程/课时/分类/已学完/在学）—— 首页看板已有
- 分类金刚区 —— 与工具条的"分类"下拉完全重复
- 继续学习主推块 —— 首页「最近在学」与「我的课程」已覆盖
  保留：标题描述（含刷新）→ 搜索/分类/只看收藏/只看未学完/卡片-列表切换 → 按分类分组的课程
  其中「重置」只在有筛选条件时出现（无筛选时是废按钮）。

### 对标主流学习平台：播放器增强 + 对标与差距文档（2026-10-17）

**做法**：不再凭感觉调界面，而是逐项对照主流在线学习产品，并用代码审计验证。
新增 `docs/benchmark.md`：6 类对标对象、20 项能力矩阵、差距清单与优先级。

**结论**：多数能力已对齐；**题库组卷、观看完整性（防"拖到最后"）、无障碍**三项领先；
真正缺的是**全局搜索**与**移动端走查**。

**本轮落地（播放器）**：

- 倍速 0.75/1/1.25/1.5/2，选择记入 localStorage 并在下次自动应用
- 快捷键：空格/k 播放暂停、←→ 快退快进 5 秒、f 全屏、m 静音、< > , . 调速
- 播完自动下一节：5 秒倒计时横幅，可「立即播放」或「取消」
- 安全边界：快捷键**仅在播放器进入视口且非输入状态**时接管，避免抢走页面空格滚动

**顺带纠正一个验证漏洞**：观看页真实路由是 `/lessons/:id/watch`，此前截图脚本用的
`/watch/:id` 一直是 404 —— 也就是说之前几轮"观看页截图"其实从未真正审到该页。
现已修正，并新增 `tests/e2e/watch-player.spec.ts`（倍速生效/记忆/快捷键/不抢键）把该能力锁住。

### 结构重做：课程大厅从"同构卡片网格"改为「主推块 + 紧凑列表」（2026-10-16）

**问题**：连续几版改配色都无效，因为命中的是结构类反模式 ——
#20 英雄指标卡（每页顶部 4 张同构卡）、#21 同构卡片网格（一屏 8 张一模一样的卡）、
#24 什么都包卡（筛选条、说明文字都塞进盒子）。这类"模板感"换颜色救不了。

**改法**：

- 顶部 4 张指标卡 → **一行可扫读的文字指标**（课程 8 · 已学完课时 0 · 已完成练习 0 · 待归类课时 0）
- 同构卡片网格 → **一个主推块**（优先"学到一半"的课程：封面 + 分类/状态标签 + 名称 + 简介 + 进度 + 主按钮）
- 其余课程 → **按分类分组的紧凑列表**：缩略图 + 名称 + 元信息 + 进度 + 收藏/动作，一屏能看 8~10 门
- 动作文案统一为「开始学习 / 继续学习」（原来列表里是「开始/继续」，用户要学两套词）
- 窄屏（≤900px）自动改为上下布局并隐藏进度列

**验证**：设计门禁 12 条 / 单测 488 / E2E 32-32（含 axe）/ prettier+eslint+typecheck+build 全绿；视觉基线重生成。

### 视觉体系 2.1：配色与样式全面翻新（2026-10-15）

**诉求**：配色要"旗帜鲜明"、样式贴合现代风格（圆角 / 阴影 / 动态卡片），要丝滑、要极致美学。

**做法（tokens-first）**：本项目样式几乎全部走令牌（1866 处 `var(--mc-*)`，硬编码色值仅个位数），
因此**换令牌即可整站换脸**，再逐个升级关键组件与"门面"页面。

| 维度   | 之前                     | 现在                                                                                                                             |
| ------ | ------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| 品牌色 | 通用蓝 `#1f6feb`         | **靛蓝 `#4f46e5` × 紫罗兰 `#7c3aed` × 青 `#06b6d4`** 三色体系（旗帜鲜明、有辨识度）                                              |
| 圆角   | xs2 / sm4 / base8 / lg12 | xs4 / sm6 / base10 / md12 / lg14 / **xl20 / 2xl28**                                                                              |
| 阴影   | 单层 4 档                | **分层柔和 5 档（xs→xl）+ 品牌光晕**（brand / brand-strong / accent）                                                            |
| 渐变   | 无统一体系               | brand / brand-soft / primary / accent / surface / **sheen（掠过高光）**                                                          |
| 毛玻璃 | 顶栏局部 blur(8px)       | 统一 `--mc-glass-bg / border / blur`（顶栏、侧栏）                                                                               |
| 动效   | 单曲线 160ms             | 「先快后缓」`cubic-bezier(.32,.72,0,1)` + spring；新增 duration-slow、colors/transform/shadow/all 分组过渡、hover 抬升与缩放令牌 |

**组件与页面**：

- **卡片**：xl 圆角、分层阴影、过渡；新增 `.mc-card--interactive`（动态卡片：悬浮抬升 + 掠过高光）、`.mc-card--brand`（渐变顶边）
- **主按钮**：渐变底 + 品牌光晕；悬浮抬升、按下回弹；危险按钮补齐过渡
- **表单**：焦点环统一走 `--mc-focus-ring`，新增悬浮边框反馈
- **表格 / 徽标**：行过渡 + 品牌色微染；徽标更饱满
- **外壳**：侧栏与顶栏毛玻璃、侧栏顶部品牌渐隐、品牌 logo 与头像渐变+光晕、**活动导航渐变胶囊**
- **指标卡**：xl 圆角、渐变底、图标块放大到 38px、数值 2xl 加粗收紧、悬浮抬升
- **课程封面**：品牌双色径向光 + 高光扫过；无封面时按 id 稳定分配 6 套品牌双色渐变图标块（暗色下不再发灰）
- **登录页**：深靛蓝→紫罗兰渐变 + 青/紫装饰光斑 + 标语加大加粗；面板文字固定白色（不随主题翻转，避免压在深渐变上不可读）
- **新增工具层**：`.mc-gradient-text / surface / soft`、`.mc-glass`、`.mc-skeleton`（微光骨架）、`.mc-rise / .mc-fade-in / .mc-press`，并加 `prefers-reduced-motion` 守卫（尊重系统"减弱动效"）
- **无障碍与规范**：渐变上的文字一律用 `--mc-text-inverse`（浅色主题白、暗色主题自动翻深）或固定的 `--mc-neutral-0`，两个主题下都满足对比度；`mask-image` 这类必须写字面量色值的地方新增 `--mc-mask-fade-*` 令牌，组件内仍无硬编码色值

**兼容性**：**只加不改名** —— 旧令牌 135 个全部保留，新增 34 个，组件无需改动即可换脸。

**验证**：design-guard（无硬编码色值/无 emoji 图标）✔；axe 无障碍 E2E ✔；**E2E 32/32** ✔；
单测 478 项 ✔；prettier / eslint（0 error）/ typecheck / build 全绿；视觉基线重新生成；
README 六张展示图已按新设计更新。

### 全局优化批次 6：组卷链路去无用功（2026-10-15）

**问题**：批次 5 把"课程范围池"从 205ms 压到 9ms 后，随机组卷 289ms / 取卷子 227ms / 平行组卷 424ms
仍然慢 —— 说明瓶颈不在索引，而在**请求里夹带了没人用的重活**。

**三处改动**：

| #   | 位置                    | 问题                                                                                                                                                       | 处理                                                                                                                                                                 |
| --- | ----------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `GET /exams/:id/paper`  | 每次额外执行**整门课的题池查询**（含题干，2361 题课程上就是 200ms 上下），把结果塞进响应的 `pool` 字段 —— 而**前端与后端无任何消费方**，只有一条测试断言它 | 从响应中移除 `pool`（`exams.pool()` 保留给随机增补/按配额使用），测试断言改为「不含 pool」                                                                           |
| 2   | `ExamRepository.pool()` | 只服务「随机增补 / 按配额组卷」两处，却查了题干等大字段；WHERE 还是旧口径（只覆盖课时归属，**漏掉"题库直接归属课程"的那批**，也用不上 0022 的索引）        | 改为只取 `id/type/difficulty`（新增窄类型 `PoolBudgetQuestion`），课程范围与 `pick()` 对齐（`q.course_id` / `q.bank_lesson_course_id` / 题目课时），**顺带修正语义** |
| 3   | `ExamRepository.pick()` | `limit` 被硬顶在 200，而平行组卷请求的候选窗口是 `min(400, …)` → **静默砍半**，匹配质量悄悄受损（批次 5 加窗口时的埋点）                                   | 上限提到 400；对外接口的用户输入仍由路由 schema 约束                                                                                                                 |

**验证**：`prettier` / `eslint`（0 error）/ `typecheck` / 单测 478 项 / 构建 全绿；
真机（12.6 万题库 / 37 万题，课程 13）部署 `microclass:2.0.0` 后按 `build/perf-compose.mjs` 复测：

| 指标                          | 批次 6 前    | 批次 6 后         | 变化     |
| ----------------------------- | ------------ | ----------------- | -------- |
| **取卷子 `/exams/:id/paper`** | 227 ms       | **11–15 ms**      | **↓94%** |
| 平行组卷                      | 424 ms       | 297–358 ms        | ↓15–30%  |
| 随机组卷 quota=20（全库抽）   | 289 ms       | 256–270 ms        | ↓约 10%  |
| 本课程池 / 全库池             | 9 ms / 30 ms | 8–9 ms / 23–27 ms | 持平     |

> **测量口径**：容器刚重建时页缓存是冷的，首次跑会出现"全库池 1319ms"这类假慢；
> 上表取的是**连续第 2、3 次**（缓存已热）的稳定值。
> 遗留：随机组卷仍有 ~250ms，来自"全库 37 万行随机抽 20 题"（`ORDER BY RANDOM()` 型扫描），
> 下一批次可考虑按 rowid 采样或预先算随机游标。

### 全局优化批次 5：课程范围选题池去规范化（205ms → 9ms）（2026-10-14）

**问题**（真机实测）：全库池 30ms，而**本课程池 205ms** —— 老师组卷时"课程范围"才是常态，
随机组卷 266ms / 平行组卷 542ms / 取卷子 236ms 都继承这份成本。

**根因**：课程过滤条件是
`(b.course_id = ? OR b.lesson_id IN (SELECT id FROM lessons WHERE course_id = ?) OR q.lesson_id IN (SELECT id FROM lessons WHERE course_id = ?))`，
查询以 `questions`（37 万行）为驱动表逐行回查 `banks` 求值这个 OR —— banks 上的索引（`idx_banks_course`、`idx_banks_lesson`）**根本用不上**，等于每次全表扫描。

**做法**（迁移 `0022_questions_course_denormalize.sql`）：把归属**只冗余到题目行**，不动 `banks`：

| 新列                              | 来源                           | 用途                         |
| --------------------------------- | ------------------------------ | ---------------------------- |
| `questions.course_id`             | `banks.course_id`              | 题库已归属课程               |
| `questions.bank_lesson_course_id` | `banks.lesson_id` → 课程的课程 | 题库只挂课时、未挂课程的情况 |

- 两个新索引 + 触发器保持同步（新增题目 / 题库换课程 / 题库换课时）；
- 过滤条件改为三个**各自可用索引**的分支：`q.course_id` / `q.bank_lesson_course_id` / `q.lesson_id IN (...)`；
- 迁移把 37 万行一次性回填（容器启动时执行，约十几秒）。

**实现中修正过一次方向**：最初顺手在迁移里回填了 `banks.course_id`，结果单测立刻报错 ——
它让「按课时推导归属」这个 API 行为变成空操作（测试前提被改掉）。改为**只冗余到 questions** 后 51 个测试文件全绿。

**真机量化**：

| 指标                          | 优化前                 | 优化后          |
| ----------------------------- | ---------------------- | --------------- |
| 本课程池（课程 13 / 2361 题） | 190–200 ms             | **13–16 ms**    |
| 本课程池（课程 14 / 4169 题） | ~190 ms                | **8–16 ms**     |
| 本课程池（课程 7 / 3 题）     | 347–370 ms             | **4–10 ms**     |
| **池题数（语义校验）**        | 3 / 2361 / 4169 / 2185 | **完全一致** ✅ |

门禁：prettier ✔ / eslint 0 error ✔ / typecheck ✔ / 单测 **477 passed + 1 skipped（51 文件）** / **E2E 32/32 通过** / build ✔；迁移已在真机执行完毕。

**仍未优化的热点**（下一批候选）：随机组卷 289ms、取卷子 227ms、平行组卷 424ms ——
这三者与课程过滤无关（全库池只有 30ms），瓶颈在候选拉取与卷面组装，需要单独剖析。

### 全局优化批次 4：题库管理「显示偏好 + 键盘流」（2026-10-14）

**① 显示偏好（localStorage 记住）**：筛选行加「显示」菜单

- **行高：舒适 / 紧凑**（紧凑模式压掉单元格内边距，一屏多看几题）；
- **显示 / 隐藏题目难度·知识点·册次**（录题时要信息全，审题时要清爽）。

**② 键盘流**（批量录题/审题效率）

- `/` **全局**聚焦题干搜索（在输入框里打字时不拦截）——文档级监听，组件卸载时注销；
- **↑↓** 移动当前题（行内左侧强调条高亮）、**Enter** 编辑当前题、**Esc** 取消高亮；
- 点表格任意处自动聚焦该区域，↑↓ 立即可用。

**真机验证**：↑↓ 高亮下标 1 且有强调条 ✅；「显示」菜单两项正常切换 ✅；偏好写入 `mc.bank.prefs` 并在刷新后保留 ✅。

**本轮踩坑（值得记录）**：

1. 模板替换**锚点因 prettier 重排而失效**、替换静默不生效 → 行高亮 class 没被插入（CSS 有、模板没有）。
   教训：模板改写后要**验证字面量是否出现在构建产物里**，不能只看脚本打印"已应用"。
2. 变量/函数名在压缩后不可 검색（`viewMenuItems` / `onTableKeydown` 查不到 ≠ 没生效），
   只有**字符串字面量**（如 `row--active`、`mc.bank.prefs`）才能用来核对构建产物。
3. 第一次验证脚本在 (8,8) 点击行首，正好点到复选框 → 焦点进输入框、方向键被"正在输入"逻辑跳过，
   表现为"键盘流失效"；改用显式聚焦后正常。

门禁：prettier ✔ / eslint 0 error ✔ / typecheck ✔ / 单测 **477 passed + 1 skipped（51 文件）** / **E2E 32/32 通过** / build ✔；已部署真机。
截图：`build/site-audit/keyboard-flow.png`。

### 全局优化批次 3：未归属题库按册次批量挂课程（2026-10-14）

背景：**1,743 个未归属题库**，界面上只能一个个挂（每行一个「挂到课程…」下拉，1700 多次操作）。

**后端**（新接口，语义与界面目录一致）

`POST /banks/bind-by-book` `{ book: string, courseId: number | null }`

- 匹配口径与目录分组**完全一致**：`COALESCE(NULLIF(book,''),'(无册次信息)')`（界面上看到 131 个，这里就正好改 131 个）；
- **只动未归属（course_id IS NULL）的题库**，不会把已挂到别门课的题库抢走；
- 一条 UPDATE 完成（仓储 `bindUnboundByBook`），课程不存在报 404、册次为空报 400；
- 新增测试 `apps/api/test/bank-bind-by-book.test.ts`（3 例）：只挂该册次、空册次归组一致、不抢已归属 + 参数校验。

**前端**：未归属 → 按册次列表，每行「挂到课程」按钮（悬停显现，触摸设备常显）→ 弹窗选择课程 → 确认。

**真机验证**（临时数据，测完清理）：提示「已把 2 个题库挂到「临时课程508640」」；
本册次剩余未归属 **0**、其它册次仍 **1**（未受影响）、目标课程题库数 **2** ✅

**过程中修掉一个真问题**：弹窗课程下拉原来用 `catalog.courses`（**只含已有题库的课程**），
而"新建但还没挂题库的课程"恰恰是最常见的挂载目标 → 改用全量课程列表 `/courses`（行内下拉同样修正）。

**另清理**了前两次失败验证留下的残留数据（3 个题库 + 1 门课程）。

门禁：prettier ✔ / eslint 0 error ✔ / typecheck ✔ / 单测 **477 passed + 1 skipped（51 文件）** / build ✔；已部署真机。
截图：`build/site-audit/bind-by-book-modal.png`。

### 全局优化批次 2：课程管理 / 课时管理页收敛（2026-10-14）

体检数据：**1583 节点 / 225 个按钮 / 60 个 24–32px 目标**。同一组件同时服务 `/admin/courses`（课程）与 `/admin/lessons`（全部课时）。

| 项             | 改前                                                | 改后                         |
| -------------- | --------------------------------------------------- | ---------------------------- |
| 每门课常显按钮 | **4 个**（管理课时/编辑/封面/删除），53 门 = 212 个 | **1 个主操作 + 「⋯」菜单**   |
| 页面按钮总数   | 225                                                 | **119**                      |
| 卡片封面       | 16:9（约 200px 高，一屏 8 门）                      | 固定 132px（一屏 12 门以上） |
| 分区 tab 高度  | 24–32px                                             | **32px**                     |
| 点击区 `<24px` | 0                                                   | **0**（保持）                |

**顺带修掉一个误导性数字**：`/admin/courses` 的「全部课时」标签显示 **0**，实际有 3768 个课时
（该计数按需加载：3700+ 课时一次拉约 1.9MB，不能为了角标在课程页加载）→ 现在**未加载时不显示计数**。

**E2E 抓到一个真实交互回归（重点）**：封面从 16:9 降到 132px 后，课程卡片点击失效。
追查发现 `<article class="card">` **根本没有 click 处理**——卡片 CSS 写了 `cursor: pointer`、
页面文案也说"点课程卡片进入它的课时管理"，但之前 E2E 能过只是因为卡片中心恰巧落在
课程名链接上（封面高时）。修复：给卡片根元素补 `@click="openManage(course)"`，
按钮与「⋯」菜单各自 `@click.stop`（操作区空白仍可点卡片进入课时管理）。

**实现教训**：脚本先改模板、再判断"常量是否已存在"，会被自己刚插入的引用骗过而跳过定义
（`courseMenuItems` 这次又踩了一次）→ 类型检查报错后补上。正确顺序是**先加定义、再改引用**。

门禁：prettier ✔ / eslint 0 error ✔ / typecheck ✔ / 单测 **474 passed + 1 skipped** / **E2E 32/32 通过** / build ✔；已部署真机。
截图：`build/site-audit/after-课程管理.png`。

### 全局优化批次 1：全站体检 + 系统级可访问性 + 前端健壮性（2026-10-13）

**一、先量化体检（不靠肉眼）**

新增 `build/site-audit.mjs`：用真实路由逐页巡检 14 个页面，量化「横向溢出 / 点击区（有效目标，分档 <24px、24–32px）/ 无可访问名称控件 / 文字对比度（半透明底按正确算法合成）/ 结构（卡片·表格）」，输出 `build/site-audit/report.json` + 每页截图。

体检发现的**真问题**：

| #   | 问题                                            | 证据                                                                                                    |
| --- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------- |
| 1   | 主题色当文字色，对比度不达标                    | token 文件自己注明 primary 4.07 / success 4.48 / warning 3.74 不合格并给了 `-fg` 变体，但组件仍用基础色 |
| 2   | 面包屑「首页」点击区只有 19px                   | 每页都有                                                                                                |
| 3   | 表格复选框 13–18px；复选框外层 label 仅 20px 高 | 题库管理 14 处、课程大厅 55 处                                                                          |
| 4   | 课程名链接高 20px（整卡不可点）                 | 课程大厅 54 个课程名                                                                                    |
| 5   | 冲突题核对搜索框无 aria-label                   | 1 处                                                                                                    |

**二、修复（含量化前后）**

- **文字色统一改用 `-fg` 变体：61 处**（primary/success/warning/danger → 对应 `-fg`），只改 `color:`，不动边框/背景。
  错题本一页的低对比元素 **55 → 3**。
- **面包屑** 链接加 24px 最小高度（WCAG 2.2 最小目标）。
- **复选框命中区**：题库页 13 个复选框包进 32×32 的 `<label class="check-hit">`；`.mc-checkbox` 外层 label 提到 24px。
- **课程名链接** 给 24px 命中高度。
- 冲突题页两个输入框补 `aria-label`。
- **实测结果：课程大厅 <24px 不达标 55 → 0；题库管理 14 → 0；系统设置 → 0。**

**三、前端健壮性（体检副产物，企业级缺口）**

巡检期间观察到偶发整页白屏（DOM 仅 11 个节点=未挂载）。排查结论：

- 资源全部 200；主 JS 21 KB 正常；首屏启动 **6/6 成功、8/8 成功（150–650ms）**；
- 白屏只出现在**同一浏览器长会话连续导航**时 → 属自动化环境/长会话现象，**不是应用缺陷**（已把巡检脚本改为"轮询等待挂载 + 换页重试"，避免误判）；
- 但应用对"懒加载 chunk 失败"**没有任何提示与重试**，这是真缺口，已补：
  1. `router`：23 个懒加载视图包 `lazyView()` —— 失败自动重试一次（发版后旧 chunk 哈希失效最常见的白屏原因）；
  2. `main.ts`：`app.config.errorHandler` 兜底，渲染异常时显示一条 `role="alert"` 提示（用 `.mc-error-banner` 令牌类，不写死色值）。

**四、顺手校准的测量方法**

- 巡检的点击区从"元素自身尺寸"改为**有效目标**（复选框取关联 label、元素取可点击祖先），避免把"整卡可点"里的标题误判；
- 对比度按半透明背景正确合成（此前把 `rgba(0,0,0,.04)` 当黑色算，误报过一次）；
- 视觉基线更新：文字色/点击区属预期变更（`design-system-light/dark`）。

门禁：prettier ✔ / eslint 0 error ✔ / typecheck ✔ / 单测 **474 passed + 1 skipped（50 文件）** / E2E **32/32 通过** / build ✔；已部署真机。

**五、本轮未做（下批候选，按影响排序）**

1. 课程管理 / 课时管理页结构（1583 节点、225 个按钮、60 个 24–32px 目标）——按题库管理那套「指标卡 + 卡片 + 工具栏」重构；
2. 题库管理仍未做的：列设置（显隐+记住偏好）、键盘流（↑↓ 切题、`/` 聚焦搜索）；
3. 性能：课程范围内题库池 210–227ms（需把 `course_id` 冗余到 `questions`）；
4. 未归属 1743 个题库按册次**批量挂课程**；
5. 大文件拆分：`BankAdminView.vue` 2945 行、`CourseAdminView.vue` 1496 行拆成组件。

### 题目批量操作 + 题库体检改弹窗（2026-10-13）

**一、批量操作（企业后台刚需：不再一条条点）**

后端新增两个接口（此前只有单条 `PUT/DELETE /questions/:id`，多选后循环打 N 个请求会撞 300/分钟限流）：

| 接口                                        | 语义                                                                                                       |
| ------------------------------------------- | ---------------------------------------------------------------------------------------------------------- |
| `POST /banks/:id/questions/bulk-delete`     | 单事务删除（走仓储 `deleteMany`，同步题库题量）；**只删该题库的题**，跨库/不存在的 id 计入 `skipped`       |
| `POST /banks/:id/questions/bulk-difficulty` | 逐题走 `updateQuestion`：写 `difficulty_source='manual'`（**「重算难度」不会覆盖**），与单条编辑同一套口径 |

- body 用 schema 约束：`ids` 必填、`1..500` 条；路由登记进权限清单。
- 新增服务映射 `rowToDto`（行 → 写入 DTO）：批量改难度只改一个字段，其余字段原样带回校验流程，避免丢元数据。
- 新增测试 `apps/api/test/question-bulk.test.ts`（3 例）：改难度写人工标注且不动别库、批量删除只删本库且题量同步、空数组/超 500 条被 schema 拦掉。

前端：题目表加**复选框列**（表头 = 选中本页全部）+ 选中后出现**批量操作条**
（`已选 N 题` · 批量改难度[基础/中等/较难] · 批量删除[二次确认] · 取消选择）；
切换题库 / 翻页 / 改筛选 / 重新加载时**自动清空选中**，避免"选了看不见的题"。

**真机验证**（用临时题库，测完删除，不碰真实数据）：
勾选 2 题 → 「已选 2 题」→ 批量改「中等」→ 两题变 `难度 中等 · 48`、title 为 `…· 人工`；
全选本页 → 「已选 3 题」→ 批量删除 → 题库头部 `共 0 题`、题库题量归零 ✅

**二、题库体检从"页面中间插块"改成弹窗**

原来点「题库体检」会在指标卡下方插入整块面板，内容整体下移、关掉又跳一次。
现在复用 `AppModal`（自带 backdrop / Esc / 焦点管理），宽度 920px，「重新统计」与「关闭」放 footer。
**实测：打开前后指标卡 y 坐标 239 → 239，零布局跳动**；Esc 可关。

**三、顺带修掉的显示 bug**

未评估题目的 `difficulty_score` 后端返回 `-1`，我上一版直接渲染成「难度 未评估 · **-1**」。
现在只在 `> 0` 时显示分数（title 同理）。

**四、测试同步**：体检弹窗化后，"重算难度"用例里弹窗会挡住题目列表 → 用例改为**先 Esc 关闭体检弹窗**再编辑题目，并在第二次重算前重新打开体检。E2E **32/32 通过**。

门禁：prettier ✔ / eslint 0 error ✔ / typecheck ✔ / 单测 **474 passed + 1 skipped（50 文件）** / build ✔。
截图：`build/ui-audit-bank/B0-bulk-bar.png`、`B1-health-modal.png`。

### 修「侧边栏每行三个图标」+ 自绘滚动条 + 难度记法可读化（2026-10-13）

**一、侧边栏每行的三个图标**

反馈："每道题目都有三个图标样的东西啥啊"，随后澄清"而是侧边栏"。定位确认是**左栏题库行**：
`DropdownMenu` 触发器以前**固定**渲染 `<Icon list /> + 文字 + <Icon chevron-down />`，
左栏传的文字是「⋯」，于是每行是 **☰ + ⋯ + ▾ 三个图标**（此前我误以为是题目表的编辑/删除图标）。

- `DropdownMenu` 触发器改成可配置：`icon`（可传 `null`）、`showCaret`、`ariaLabel`（含默认值，避免 lint 警告）；
- 左栏题库行只用一个竖点「更多」图标（`icons.ts` 新增 `more`），按钮带
  `aria-label="题库操作（重命名 / 删除）"`；
- 右侧「导出 / 更多」去掉与文字重复的 `list` 图标。
- **实测：左栏行 3 → 1 个图标**。

**二、"滚轮丑爆了" = 系统默认滚动条**

`apps/web/src/styles/base.css` 增加全局细滚动条：Firefox `scrollbar-width: thin` + `scrollbar-color`；
WebKit/Blink `::-webkit-scrollbar` 10px、透明轨道、圆角滑块（`border` + `background-clip` 细条居中）、悬停加深。
全部走主题令牌（design-guard 通过）。**先前 grep 误取 dist 里第一个 CSS 文件，虚惊一场——规则实际在 `index-*.css` 里。**

**三、顺带把"只有我们看得懂"的难度记法换掉**

题干下原来是 `★★★☆☆ 中等 56 模型`：

- 显示改为 **「难度 中等 · 53」**（保留评分，老师判断难易要用；按 easy/hard 着色）；
- 星级与来源标签收进 `title`（实测悬停 `难度 中等 · 53/100 · 模型`）；
- 行内操作**从图标改回文字按钮「编辑」「删除」**（图标语义不清是这次反馈的起点）；
- 发现两处难度映射**不一致**（组件 `auto → 模型`，页面写成 `model`，导致悬停显示原始值 `auto`）→
  抽出单一来源 `apps/web/src/composables/difficulty.ts`（含 `levelFromScore`），组件与页面共用，删除两份重复映射。

**四、测试同步（不是掩盖回归）**

- `microclass.spec.ts`：难度断言由星级徽标 `.diff__label/.diff__score/.diff__source` 改为 `.diff-text` +
  `title`；题库标题断言 `.mc-card__title` → `.bank-head__name`；模板下载断言移入「导出 / 更多」菜单；
  并给"重算难度"加了等评分出现的等待条件。
- `visual.spec.ts` 基线**更新**：全局控件高度 28→32px 使设计系统页高 4000→4046px，属预期视觉变更。
- 修复过程发现一个坑：**E2E 服务的是 `apps/web/dist`**，改完前端**必须重新 `npm run build`**，
  否则测试跑的是旧包（表现是 title 有分数、行内没有）。

**结果**：单测 471 passed + 1 skipped（49 文件）；E2E **32/32 通过（连跑两遍稳定）**；prettier / eslint / typecheck / build 全绿。

截图：`build/ui-audit-bank/A1-final-icons.png`、`A2-final.png`。

### 移除「PDF 拆题」功能 + 题库管理界面审计修复（2026-10-13）

**一、按需求移除 PDF 拆题**（用户明确不再需要）

删除：前端页面 `PdfImportView.vue`、路由 `admin/banks/:id/pdf-import`、题库行菜单入口
（行菜单现在只有「重命名 / 删除」）、后端接口 `POST /api/v1/banks/:id/questions/image` 及其守卫登记、
对应测试 `apps/api/test/image-question.test.ts`（4 例）与 E2E `tests/e2e/pdf-import.spec.ts`。

**保留**：`bankService.createImageQuestion` 与 `GET /question-images/:id`——它们同时服务
**批量导入**（扫描件资料带图入库），不是 PDF 拆题专用。

> 过程记录：第一次用正则批量删路由时误删了 `bankBodySchema` 与约 200 行路由代码，
> 从上一版部署源码包 `build/docker-src.tar.gz` 恢复后改为**按行区间切断 + 断言**，才做对。
> 教训：删除代码用行区间与断言，不要用宽松正则。

**二、界面审计（用脚本实测，不靠肉眼）**

审计项：文字裁切 / 元素溢出视口 / 点击区尺寸 / 可访问名称 / 默认不可见 / 文字对比度 / 截断无提示。

| #   | 发现（改前实测）                                                     | 修复                                                                                                                  | 复测                                                                                            |
| --- | -------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------- |
| 1   | **触摸设备上行操作 opacity 恒为 0** → 平板/手机上无法编辑、删除题目  | 改成默认可见，仅在 `@media (hover: hover) and (pointer: fine)` 下收起                                                 | 触摸上下文 opacity **1** ✅                                                                     |
| 2   | 左栏题库名被单行截断（显示 271px / 最长需 339px）**且无 title**      | 两行显示 + `:title`                                                                                                   | 50 项 **0 裁切、50 有提示** ✅                                                                  |
| 3   | 审计报小字对比度 3.51:1 不达标                                       | **是审计脚本 bug**：把半透明卡片底 `rgba(0,0,0,.04)` 当黑色算；按正确合成复算为 5.11–5.98:1，**本来就达标**，未改颜色 | 全部 ≥5.11:1 ✅                                                                                 |
| 4   | 点击区偏小（按钮 28px、chips 30px、面包屑返回 22px、图标按钮 28×28） | `--mc-control-h-sm` 28→**32px**、`.mc-btn--sm` 28→32、chips/图标按钮/面包屑 ≥32、复选框整行 label 为点击区            | 仅剩面包屑「首页」（共享组件次要导航）与行内「展开完整题干」（24px，符合 WCAG 2.2 AA 最小目标） |
| 5   | 复选框靠包裹 label 命名                                              | 显式补 `aria-label`                                                                                                   | 无未命名控件 ✅                                                                                 |

**三、回归**：全局控件高度改动后跑全量 E2E —— 2 个用例因改版换了选择器（`.mc-card__title` → `.bank-head__name`、模板下载移入下拉菜单）失败，**更新断言后 32/32 通过**；单测 471 passed + 1 skipped（49 文件）。

截图：`build/ui-audit-bank/90-final-audit.png`。

### 题库管理页交互与密度再优化（2026-10-13）

在上一版版式基础上继续打磨"用起来顺不顺手"：

1. **题型 / 难度改成 chip 组**（原来两个下拉）：一眼看到全部可选值、少一次点击。真机验证：
   全部 20 行 → 点「填空题」2 行 → 点「基础」20 行（筛选真实生效）。
2. **分页器升级**：每页条数 20/50/100 + 共 N 题 + 首页/末页（原来只有上一页/下一页）。
3. **行内操作改为图标按钮，鼠标移到行上才显现**（默认 `opacity:0`，hover/聚焦 `1`）：
   常显「编辑/删除」会让表格很吵，且删除按钮常驻容易误点（真机实测默认透明 → hover 显现）。
4. **答案列限 2 行**（填空/解答答案很长时不再把行撑高），鼠标悬停看全文。
5. **左栏加排序**：最新创建 / 题量最多 / 按名称（题量排序对"先挑大库做体检"最有用）；
   去掉左栏标题与列表头重复的"85 个题库"，并把与面包屑重复的 `scopeLabel` 计算属性删掉。

**截图**：`build/ui-audit-bank/70-optimized.png`、`71-chip-filter.png`。

### 题库管理页按"产品级"标准重做版式（2026-10-13）

反馈：功能与样式都达不到交付标准。这一版不再打补丁，而是按**设计系统**整页重排
（参照大众常见的教务后台形态：**指标卡 → 左导航 → 右工作区**）。

**新增：指标卡片行**（页面顶部，数据实时）
`题库总数 12,682`（已归属 10,939 · 未归属 1,743）｜`题目总量 372,126`｜`未归属课程 1,743`（可点，直接进按册次归类）｜`待补答案 1,394`。
数据来自 `/banks/health`（服务端已预热 + 5 分钟缓存，约 20ms）与 `/banks/catalog`，挂载时静默拉取，失败不打扰用户。

**版式与视觉**

- 两栏结构固定为 **340px 导航 + 自适应工作区**，窄屏（≤1180px）自动堆叠；已实测 1100 / 1440 / 1680px **无横向溢出**。
- 左栏卡片化：头部吸附、行高 44px、选中态「主色软底 + 左侧 3px 强调条」、题量用数字对齐（tabular-nums）。
- 右栏：题库头部改为**标题单行截断 + 右侧操作区不换行**（此前长标题会把「新建题目」挤到第二行）；
  筛选条与表头之间加分隔线；表格**表头吸附**、行 hover 高亮、单元格垂直对齐、答案列加宽到 148px（填空答案不再折成三行）。
- 间距/字号统一走令牌（`--mc-space-*` / `--mc-text-*` / `--mc-radius-lg` / `--mc-shadow-xs`），无硬编码色值（design-guard 通过）。

**顺手清理**：删掉已不用的 `Toolbar` 组件引用与 `banksTruncated` 计算属性（总数已在指标卡表达）。

**真机截图**：`build/ui-audit-bank/50-design-v2-courses.png`（课程层）、`51-design-v2-banks.png`（题库层）、
`52-design-v2-questions.png`（题目层）、`60-narrow.png`（1100px）。

### 左栏「题库目录」重做成逐级下钻导航（2026-10-12）

反馈：「左边的题库目录设计的不好，太反人类」。上一版把"巨型课程树"折叠起来后，
左栏变成了**平铺最新 300 条题库**——既没有结构，也不能顺着课程找，等于把问题挪了个位置。

**先看数据再定结构**：`GET /banks/catalog` 返回 **53 门课程**（各自 库数/题数）+ **1,743 个未归属题库**
（后端已按册次分组：无册次信息 405 库、选修4 131 库…），课程下**没有课时树**。
所以正确形态是**逐级下钻**，而不是一棵树或一张平铺表：

| 层级         | 内容                                                                                |
| ------------ | ----------------------------------------------------------------------------------- |
| 一级（默认） | 课程列表：`未归属课程` 置顶 + 53 门课程，每行 `课程名 · N 库 / M 题`                |
| 二级         | 未归属 → **按册次**（无册次信息 / 选修4 / 选修3-1…），底部保留「自动匹配课程归属」  |
| 三级         | 题库列表（某课程 / 某册次 / 搜索结果），顶部**面包屑「← 全部课程 / 课程名」**可返回 |
| 任意时刻     | 搜索框**输入即搜（300ms 防抖）**，直接落到搜索结果，不依赖任何层级                  |

**新增**

- **「最近打开」**（localStorage，最多 6 个）：老师常年在一个题库里工作，来回切换一步到位。
- 标题计数跟随层级：课程层显示「53 门课程」，题库层显示「N 个题库」。

**顺手清掉的死代码 / 死样式**（同一批一起做）

- 删除树专用函数与状态：`toggleCourse`、`pickLesson`、`lessonFilter`（含 `loadBanks` 里的课时参数）、
  `openCourses`；删除树专用 CSS：`.tree__node*`、`.tree__caret`、`.tree__lessons`、`.tree__free`、
  `.tree__unmatched`、`.tree__count`、`.tree__group`。
- **保留并修正**：课程详情 `loadCatalogCourse` 不是死代码——「关联课时」下拉依赖它的章节/课时数据，
  在"进入某课程"时拉取（清理时误删过一次，靠类型检查发现后恢复）。
- 新增 `browseLevel` 计算属性统一"当前在哪一级"的判断，取代模板里三处重复条件。

**真机验证**（Playwright）：一级 54 行（未归属 + 53 门课程）；点课程 → 题库列表 + 面包屑
「← 全部课程 / 初中化学·九年级上册（新）」；点面包屑返回一级；搜索"江西中考" → **1 个结果**（此前填充不触发搜索，显示 50 条默认列表，已改为输入即搜）；
选中题库后回一级，「最近打开」出现 1 个。截图：`build/ui-audit-bank/10-level1-courses.png`、`11-level2-banks.png`、`13-recents.png`、`30-final.png`。

### 题库管理页重做信息层级（"反人类"反馈）（2026-10-12）

反馈：「题库管理设计有点反人类」。先用真机数据量化，再逐项重排（**功能一个没少**）。

| 指标           | 改版前                                   | 改版后                                          |
| -------------- | ---------------------------------------- | ----------------------------------------------- |
| 页面按钮数     | **942**                                  | **95**                                          |
| DOM 节点       | 3178                                     | **1082**                                        |
| 题目表列数     | 8                                        | **5**                                           |
| 左栏题库行渲染 | 300 条（每条常显 3 个按钮）              | **50 条**（一键展开到 300）                     |
| 课程/章节树    | 默认铺开（12,682 个题库）                | **默认收起**（「▸ 按课程 / 章节浏览」按需展开） |
| 题干           | 全部展开（行很高，一屏 5 题）            | **限 3 行 + 展开完整题干**                      |
| 题库类型筛选   | 顶部与左栏**各一个**（同一变量画了两遍） | 左栏保留 1 个                                   |
| 模板下载       | 顶栏两个常驻按钮                         | 收进右栏「导出 / 更多」菜单                     |

**具体改动**

1. **左栏从"两层导航堆一起"变成"一个可搜索列表"**：题库行只留「名称 + 类型·题量」，
   原先常显的 PDF 拆题 / 重命名 / 删除三个按钮收进选中行才出现的「⋯」菜单（删除为危险色，仍二次确认）。
2. **课程/章节树默认收起**：12k 个题库铺开既占满屏幕也几乎无法定位；需要按课程找时一键展开。
3. **题干限 3 行 + 「展开完整题干」**；次要信息（难度 / 知识点 / 册次 / 选项数）从三列并成题干下方一行小字。
4. **筛选职责分明**：左栏管"找题库"，右栏管"筛题目"；关键词**输入即搜（400ms 防抖）**，
   去掉需要手点的「搜索」按钮；低频的「只看解析只有图片」收进「更多筛选」。
5. **去掉重复控件**：同一 `kindFilter` 下拉在顶部与左栏各渲染一次 → 只保留左栏。
6. 题库列表默认只渲染 50 条（"显示全部 300 个"按钮，实测 695 ms 展开）。

改版前后截图：`build/ui-audit-bank/00-current.png`、`04-final.png`（均为真机截图）。

### 性能专项自查：把"卡"量化后逐个修掉（2026-10-12）

真机环境：**372,126 道题 / 12,800+ 题库 / 642 MB SQLite / NAS 磁盘**。
先量后修——所有数字都是真机实测，不是估算。

| 项目                 | 优化前                                              | 优化后                                | 手段                                                                   |
| -------------------- | --------------------------------------------------- | ------------------------------------- | ---------------------------------------------------------------------- |
| **题库体检（全库）** | **69,269 ms**                                       | **21 ms**（缓存）/ 742 ms（强制重算） | 6 遍全表扫描合并成 1 遍 + 复用 total + 启动预热                        |
| **平行组卷**         | **5,254 ms**                                        | **373~559 ms**                        | 逐题最多 3 次查询（20 题≈60 次）→ **每题型 1 次**批量取候选 + 内存配对 |
| **随机组卷**         | 1,291 ms                                            | 279~322 ms                            | 去冗余 DISTINCT；全表扫描次数下降                                      |
| 取卷子               | 415 ms                                              | 267~300 ms                            | 去冗余 DISTINCT                                                        |
| 删考试               | 1,323 ms                                            | 8~37 ms                               | WAL 下 `synchronous=NORMAL`（NAS 每次提交都 fsync 太贵）               |
| 全库选题池           | 83 ms                                               | 41~44 ms                              | 去冗余 DISTINCT                                                        |
| 页面重复请求         | `/courses`×3、`/courses/7/exams`×2、`/me/summary`×2 | **0**                                 | API 客户端 GET 去重 + 1 秒缓存 + 写后立即失效                          |

**① 体检 69 秒的根因（最严重）**：单条查询热缓存都 <100 ms，但体检一次要跑**约 20 遍全表扫描**
（`difficultyStats` 6 遍 + `countByMeta` 8 遍 + `health()` 6 遍 + `duplicateGroups` 1 遍）；
容器刚重启、页缓存为空时要读 642 MB 库 → 累积 69 秒，用户看到的就是"点一下卡死"。
修法：`difficultyStats` 改成**一遍扫描 + JS 汇总**（按 level×source×difficulty×bucket 复合分组，结果集很小）、
`countByMeta` 复用已算出的 total（省 4 遍全表）、`onReady` 启动后**后台预热**一次体检写进缓存。
口径已逐项核对（levels / buckets / sources 三者求和都等于 total = 372,126）。

**② 组卷的 N+1**：`parallelPaper` 原实现逐题调 `pickForCompose`（每题最多 3 次查询）。
改为**按题型批量取一页候选（打乱）后在内存配对**，优先级不变：同知识点+同难度 > 同知识点 > 同难度 > 同题型任意。
批量时把结果按**原卷题序**回填——顺序决定分值/大题怎么抄，错位会把分值挂到别的题上（写第一版时踩到，被既有测试抓住）。

**③ 冗余与死代码**：清掉 4 处 `SELECT DISTINCT q.id ... LEFT JOIN banks`（`q.id` 与 `banks.id` 都是主键，JOIN 不放大行数；
DISTINCT 只会让 SQLite 先物化去重整个结果集再 LIMIT）。自查脚本确认：156 个路由中 10 个无守卫的**都是应当公开的**
（登录/注册/退出/元信息/健康检查/OpenAPI/打印静态资源）；前端**零死导出**；产物很小（入口 21 KB + vendor 100 KB + CSS 15 KB），
说明"卡"不在前端体积。

**④ 自查中发现并修掉的两个隐患**

- **跨会话缓存串数据**：新加的 1 秒 GET 缓存若不在换账号时清理，可能把上一个账号的 `/me/*` 响应给新会话 →
  登录/注册/退出登录时统一 `api.clearCache()`（测试覆盖）。
- **写后读可能拿到旧值**：写操作（POST/PUT/DELETE/上传）一律清空 GET 缓存。

**新增测试**：`apps/web/test/api-dedupe.test.ts`（4 项：并发合并、1 秒内复用、写后失效、失败不缓存）；
组卷相关既有测试 15 项覆盖批量配对的语义与顺序。

**已知未做（如实说明）**：容器重启后最初几次组卷仍是冷缓存（随机读，无法预热）约 1.7~~2.4 s，热后 300~~500 ms；
课程范围选题池稳定在 210~227 ms（对 `questions` 的三条关联子查询），要再快需要把 `course_id` 冗余到 `questions` 上
（迁移 + 写入维护），属于下一批的事，本轮未做。

### 修 BUG：pdf.js 把一部分 PDF 渲染成整页空白（导致假"不可识别"）（2026-10-12）

**现象**：提炼 2022 标准卷时，子代理报告"84 张页图 100% 全白、无像素内容"；
而体检清单里这批 PDF 恰好记为 `contrast 0 / 墨色 0%`，当时被我当成"扫描件太淡、不可识别"。

**根因**：这批 PDF 的页面 `/Contents` 是 **Length 0 的空内容流**，真正内容挂在 **Form XObject** 里。
**pdf.js 渲染出整页空白**，而 pdfium（以及常见阅读器）能正常渲染 —— 所以是**渲染器的坑，不是资料不行**。

**修法（两层）**

1. `build/pdf-render.py`（新增）：用 **pypdfium2/pdfium** 渲染，支持 `--scale` / `--contrast`（灰度+对比度）/ `--split`（横排双页切半），
   另有 `check` 子命令统计每页"非白像素占比"，用于发现空白页。
2. `build/pdf-to-pages.mjs`：
   - **默认优先 pdfium**（有 pypdfium2 就用它），pdf.js 退为后备；
   - pdf.js 路径下**每页算墨色占比**，前 3 页里 ≥2 页纯白即判定"渲染不出内容"，
     **自动切到 pdfium 重渲**并打印提示 —— 这个 bug 类型从此不会再静默发生。

**复测**：受影响的页图全部重渲，`bz7s-unit/paper` 36 页、`bz7s-stage/paper` 32 页、`bz7s-unit/answers` 16 页
**0 空白**（平均 202 KB/页，此前空白页仅 35 KB）；抽查 `page-004` 为清晰的矢量题目页（题 12–15 完整可读）。

**并且证明之前"不可识别"的结论里确有误判**：用 pdfium 复测那批被判 `contrast 0` 的资料 ——
`2022标准卷数学七年级上册 答案` 墨色 **19.78%**、`阶段微测` **18.21%**，都是**完全可识别**的清晰件。
所以 `READABLE-PDFS.md` 里由 pdf.js 得出的"太淡/不可识别"结论**一律不可信**，必须用 pdfium 复测后才能作数。

**已知限制（未修完）**：复测脚本 `build/reprobe-with-pdfium.mjs` 在个别超大 PDF（如 740 MB 的《必刷题9上》）上会崩，
需再排查（渲染超时/内存）；**不影响主流程**（`pdf-to-pages.mjs` 默认走 pdfium，已验证能渲染该 740 MB 文件）。

**教训（已写进工具注释）**：判断"资料太淡/不可识别"之前，必须先排除**渲染器**的问题；
`READABLE-PDFS.md` 里由 pdf.js 得出的 `contrast 0` 结论需用 pdfium 复测后才能作数。

### 修「部署显示成功、其实没换镜像」+ 支持导入"待补答案"的题（2026-10-11）

**① 真机跑了两周的旧版（严重）**

现象：批量导入突然全部失败 `POST /banks/:id/questions/batch → 404 接口不存在`，但本地测试全绿。
查证：容器 `microclass-api` 的镜像 ID（`7c855474e8c3`）与 `microclass:2.0.0`（`474bbd428e7a`）**对不上** ——
`docker compose up -d` 只是 **Start 了已存在的旧容器**，并没有因为镜像重建而替换容器，
于是"部署输出显示成功"却一直在跑旧版（缺批量导入、题图上传、平行组卷等接口）。

修法：新增 `build/redeploy.sh`（**先 `docker rm -f` 再 `up -d --force-recreate`**，并打印镜像指纹核对）。
验证：新镜像 `8b6c8a974923`，容器已换成它，`/openapi.json` 路由数 116 → 132，batch / question-media / exams/{id}/parallel 全部出现。

**副作用清理**：接口 404 期间导入器每轮建库但导入失败 → 攒了 **353 个 0 题空题库**，
已按前缀精确核验后删除（`build/purge-empty-banks.mjs`，只删 0 题、有题的一律不动）。

**② 允许批量导入"待补答案"的题**

现实问题：教辅的答案册常印在跨页装订边、被裁切或被水印遮挡，识别不出来。
原实现一律 `请设置正确答案` 拒绝 → **整题丢失**（真机：黄冈 350 题、活页检测 476 题进不了库）。

- `importQuestions` 走 `allowMissingAnswer: true`，**批量导入允许缺答案**，并在返回里给出 `missingAnswer` 计数；
- **界面单题创建仍然强制答案**（避免老师手滑漏填）；
- 新增 `apps/api/test/missing-answer-batch.test.ts`（3 项）：缺答案可导入+计数正确、单题创建被拦、缺答案题不导致判分 500。

**③ 本轮入库（全部来自扫描件提炼，答案一律取自答案册，取不到就留空标注）**

| 资料                           | 题库数 | 题数 | 说明                                        |
| ------------------------------ | ------ | ---- | ------------------------------------------- |
| 典中点 九年级上册 化学         | 75     | 706  | 含补漏 31 题（p058/p078/p079 曾被并发覆盖） |
| 典中点九上·极速提分法          | 15     | 82   | 缺答案 1                                    |
| 典中点九上·综合素质评价        | 8      | 161  | 答案在本册后半部分                          |
| 黄冈名师金考卷 九年级全册 化学 | 28     | 577  | 350 题答案册被装订边裁切，标注待补          |
| 活页检测 化学 9上（小练）      | 36     | 476  | 该册**未附答案**，全部标注待补              |
| 初中必刷题 七年级上册 数学     | 64     | 626  | 含中段补做 213 题（p015-p040）              |
| 2026 江西中考化学卷            | 1      | 20   | 首批样板                                    |

**④ 协作经验（已写进各分派提示）**：多个子代理写同一目录会互相覆盖（真机发生过），
现在**每个子代理写自己的子目录**，导入器改为**递归扫描**并按"题库名前缀"清理重导。

### 扫描件提炼进入"并行流水线"模式（2026-10-04）

**架构**：渲染（本地）→ 提炼（多个子代理并行读页图、写 JSON 清单）→ 校验入库（本地脚本，幂等）。
每份清单 = 一个题库；答案一律取自答案册，取不到就留空标"待核"，**绝不猜**。

**新增工具（`build/`）**

- `pdf-to-pages.mjs` **重写**：逐页渲染逐页落盘 + PDF 用本地 HTTP 串流给浏览器。
  修掉两个大文件必炸的坑：① 整本页图放一次 evaluate 返回值 → `Cannot create a string longer than 0x1fffffe8`；
  ② 大 PDF 走 base64 传参 → `ERR_STRING_TOO_LONG`。740 MB 的《必刷题9上》现在能正常渲染（123 页）。
  新增 `--contrast`（灰度高对比，淡扫描能看清）、`--split`（横排双页切左右）。
- `manifest-normalize.mjs`：**`\ce{...}`（mhchem）→ KaTeX 原生写法**。
  平台前端用 KaTeX 但**没装 mhchem 扩展**，子代理按化学教辅习惯写的 `$\ce{H2O}$` 会渲染失败，
  必须在入库前转换（`\ce{Ca(OH)2}` → `Ca(OH)_{2}`、`->` → `\rightarrow`，电荷写法保留）。含自检用例。
- `import-manifests.mjs`：清单 **校验 + 建库 + 导入 + 幂等**。校验项：JSON 可解析、题型合法、选择题选项数与答案字母范围、
  题干不像知识框；缺答案单独统计。单选答案字母超范围会记入报告（仍导入，人工复核）。
- `watch-import.mjs`：**自动导入守护**——并行产出时间不确定，守护进程每 60 秒把新清单入库，不会漏、不会重。
- `purge-banks.mjs` / `reimport.mjs`：按**题库名前缀**清理并重导（state 里是 Windows 反斜杠路径，
  按路径前缀匹配会漏 → 漏了就重复导入，真机踩过）。
- `crop.mjs`：裁图放大（水印压字时看清答案用；答案册里"3. D"被水印压住就是这么确认的）。

**已入库（《典中点 九年级上册 化学 人教版》）**：**35 个题库 / 312 题**，按课时/专训分库，
每题带知识点、【点拨】解析与来源标记；答案全部来自答案册。

### 扫描件提炼开跑：《典中点·九年级化学上（人教版）》（2026-10-03）

按质量清单挑出第一份高清扫描件开始提炼：`典中点九年级上册化学人教版(1).pdf`（3000×4414，对比度 49）

- 同系列 `答案·详解详析` 册（对比度 57）。

**版式（已摸清）**：PDF 第 7 页 = 书页 1（绪言），分「认知基础练（练点 1~3）」「思维发散练」；
答案册第 2 页起是「课时练习答案」，**逐课时给出题号与答案 + 【点拨】解析**，与正文页一一对应。

**首批入库**：题库 **#12411「化学·典中点九上·绪言（化学使世界变得更绚丽）」= 8 题**
—— 单选 8，答案取自答案册（C/C/D/B/C/D/C/D），带【点拨】解析与知识点（化学的作用/发展、绿色化学、
化学研究的内容、化学与生活）。

**顺带核对**：平台单选答案按 **0 基序号**存储（`2` = C），与既有 36 万题库一致（已回读确认）。

**下一批**：书页 2~3 = 第一单元 课题1「物质的变化和性质」（第 1、2 课时），答案册同页已覆盖。

### 扫描件 PDF 路线：先做质量体检，别硬啃（2026-10-03）

继续导入时先试了化学 PDF，发现**不是所有"扫描件"都能识别**，必须按文件质量分流：

- `必刷题上分卷化学9上2025.PDF`：**横排双页（一张两页）+ 极淡扫描** → 渲染出来文字几乎不可见，对比度增强也救不回来；
- `优品单元与期末九年级上册化学人教版去答案版.pdf`：首页只有 **576×402** —— 本身就是低分辨率预览版；
- 反例：`26年江西中考卷` 是清晰扫描件，已成功提炼 20 题（题库 #12304）。

给渲染工具加了 `--contrast <倍数>`（默认 1.8，灰度 + 对比度增强）；中途因改动一度破坏渲染流程，已修复并验证可用
（`build/pdf-to-pages.mjs`）。另建 `build/scan-quality.mjs`：渲染首页算**墨色密度 / 对比度 / 是否横排双页**，
用来给整批 PDF 打质量分、只处理合格的那些（脚本里的图片测量还没跑通，下一轮修）。

**结论**：PDF 提取的正确姿势是"**先体检、再识别**"；极淡/低分辨率资料需要更好的来源（原书高清扫描）——
我不会在这种文件上硬凑题目。

### 数学 DOCX 全量导入完成：74 个题库 / 2343 题（2026-10-03）

> 指令：「继续」。

**结果**：`初中数学` 的 **88 份试题类 DOCX 全部导入**（0 失败），并与 88 份解析版配对取答案；
按「一份资料一个题库」入库，共 **74 个题库 / 2343 题**，题目带 LaTeX 公式与内联插图。

**本轮修掉的 4 个工程问题（都是批量导入才会暴露的）**

1. **限流打满（429）**：原先「一张图一次请求」，一份数学卷上百张图 → 触发平台 300 次/分钟的限流，
   后续全部失败。改为**一份资料一个请求**：manifest 用 `[[img:N]]` 占位，图片作为 `mediaN`
   随同一个 multipart 提交，服务端替换成题图 URL（内容寻址去重）。
2. **multipart 文件数上限**：插件配置是 `files: 1`，多文件请求被 busboy 直接拒绝、异常还被吞成 500。
   已放开到 500 并加路由级提示；超过单请求上限时**导入器自动分批**（每批 ≤400 张图，占位符按批重编号）。
3. **「讲义」被当成题目**：30 个知识讲解类文件（知识点/易错点）混进库，
   已加入排除关键词并从库中删除（692 条非题目条目）。
4. **试卷说明被当成题目**：如「1．答卷前，考生务必将自己的姓名…」「3．考试结束后…」，
   已加忽略规则（`build/clean-question-junk.mjs`）并清理已导入的 81 条。

**质量抽样**（最近 6 个题库 232 题）：有答案 153 题、含内联插图 109 题；
公式两种来源都覆盖了 —— OMML 直接转 LaTeX，图片型公式/图形按原位内联。

**未完成/待办**：数学 PDF（107 份）与化学 PDF（16 份）是扫描件，走"渲染页图 → 逐页识别"，按册分批；
全部导完后按你的要求做分类（挂课程 / 按册与章节）。

### 资料批量导入流水线：数学 DOCX（公式 + 插图 + 答案）已跑通（2026-10-03）

> 指令：「先导入然后后续给他分类」。

**资料盘点（已探明）**

| 目录       | 规模                       | 格式探针结论                                                                       |
| ---------- | -------------------------- | ---------------------------------------------------------------------------------- |
| `化学`     | 18 文件 / 2.1 GB（16 PDF） | 抽样 PDF **文字层 0 字** → 纯扫描件，只能渲染成页图后逐页识别                      |
| `初中数学` | 348 文件 / 6.2 GB          | **223 DOCX（有文字层）+ 107 PDF**；DOCX 按"原卷版 ↔ 解析版""考试版 ↔ 全解全析"成对 |

**新增流水线（`build/`）**

- `docx-text.mjs`：DOCX → 文本，**OMML 数学公式转 LaTeX**（分式/根式/上下标/括号/求和/上划线），图片按原位置留占位；
- `docx-images.mjs`：关系 id → `word/media` 真实图片字节；
- `docx-import.mjs`：原卷 + 解析版 → 上传内联题图 → 切题 → 配对答案 → 批量入库（`--dry` 可先看清单）；
- `pdf-to-pages.mjs`：PDF → 逐页 PNG（扫描件走识别路线的入口）。

**新增接口**：`POST /question-media`（题干内联题图上传，内容寻址自动去重）—— 原先只有 GET，
而数学资料把公式/图形做成了图片，**没有上传入口就无法把图按原位内联回题干**。含 3 项测试。

**真机踩到并修掉的 3 个抽取 bug（都属于"看起来对、其实缺内容"）**

1. **公式整段消失**：OMML 转换结果插在 `<w:t>` 之外，被后续只扫 `<w:t>` 的取文本逻辑忽略 ——
   题干变成"一个一次函数（为常数，）"这种缺公式的残句。改为把转换结果包回 `<w:t>`。
2. **插图位置丢失**：图片占位符同样在 `<w:t>` 之外 → 题干里写"如图"却没有图。同样包回 `<w:t>`。
3. **答案串题**：解析版的题号**在每个"题型"里重新计数**（1-7 后又从 1 开始），
   原先用题号做 Map 键 → 后面的题覆盖前面的答案（题 2 拿到了别的题的解答）。
   改为**按下标配对 + 题干前缀校验**，校验不过的题**宁可不要答案**也不给错答案。

**首批成果（题库管理里可直接看）**

- 题库 **#12307「数学·八下·培优08 一次函数压轴（12大题型）」：65 题**
  —— 公式转 LaTeX（`y=kx+b`、`k≠0`、`\left(4,0\right)`）、62 题带内联插图（图 HTTP 200）、65 题全部配上解析版答案；
- 抽查核对：题 1 `(1)y=−2x+6 (2)3`、题 3 `(3)点C的坐标为(−1,0)或(9,0)` —— 与题目一致。

**全量规模与路线**

- 数学 DOCX：**88 份试题 / 约 3400 题**（493 题文字自足、739 题部分依赖图、2140 题高度依赖图 ——
  现在这条路子都能处理，图片会内联）；另有 95 份解析版作为答案来源；
- 数学 PDF（107 份）+ 化学 PDF（16 份）：扫描件，走"渲染页图 → 逐页识别"，慢一些，按册分批。

### 修「新建/提炼的题库建完就看不到」+ 首批提炼成果可见（2026-10-03）

> 反馈：「没看到首批成果」。

**根因（真 bug，不是数据没进去）**：题库列表接口默认 `limit=300` 且 `ORDER BY b.id`（升序）。
真机有 **12,280 个题库**，新建题库的 id 最大 → 永远落在前 300 条之外，页面上"建完就消失"；
而且页面没有任何"只显示了部分"的提示，看起来就像数据没进去。

- 仓储列表改为 **`ORDER BY b.id DESC`（新建的排最前）**，并在方法上写明原因，防止以后被"优化"回去；
- 题库管理页加提示：**「显示最新 N / 共 M 个，搜题库名可精确查找」**；
- 新增回归用例 `apps/api/test/bank-list-order.test.ts`（新建的必须排第一 + `total` 是过滤后全量），
  并同步更新 `bank-catalog.test.ts` 里断言旧顺序的那条（**有意变更契约**，已在测试里注明）。

**首批提炼成果（现在可见）**：题库管理首屏 → 「化学·2026江西中考卷（含答案解析）」→ **20 题**
（真机截图自检 `build/ui-audit-extract/`：首屏可见、列表 20 行、能读到第 1 题与第 6 题）。

**顺带清理**：上一轮用 PowerShell 建的演示题库，名字被编码 bug 写成了 `??????(??)`（PowerShell 发中文 body 的
Content-Length/编码问题），已用 Node 改名为「资料提炼示例（可删）」；此后建库统一走 `build/create-bank.mjs`。

### 资料提炼实战：首批导入 2026 江西中考化学卷 20 题（2026-10-03）

资料位置：`D:\BaiduNetdiskDownload\化学`（18 个文件 / 2.1 GB）与 `D:\BaiduNetdiskDownload\初中数学`（348 个文件 / 6.2 GB）。
探针结论：**抽样 PDF 的文字层全部是 0 字**（纯扫描件），所以走"渲染成页图 → 逐页识别"的路子，而不是 OCR。

**首批（样板批次）**：`化学\26年江西中考卷\化学试题卷.pdf`（5 页扫描）+ `化学试题卷参考答案.pdf`（2 页）

- 提炼 **20 题**（单选 10 / 选择填空 3 / 填空说明·实验探究·综合计算 7），
  **答案逐题以官方答案册为准**（第 6 题我最初判为"复合肥"，答案册纠正为 **D 氮肥** —— 这正是必须配答案册、不能靠模型记忆的原因）；
- 综合题保留完整小问（14–20），用 `short` 主观判分类型，避免把材料题拆碎后失去上下文；
- 每题都带**章节**（2026·江西省中考化学卷）、**知识点**（如"溶解度曲线""质量守恒定律·化学式计算""化学计算·溶质质量分数"）与**难度**；
- 导入真机题库 **#12304「化学·2026江西中考卷（含答案解析）」**；CSV 回读确认答案按**字母**存库（B/D 等），题干/选项/解析完整；
- 产物：`build/extract/chem-jx2026/`（页图 5+2 张、`manifest.json`、`build-manifest.mjs`）。

**本批未含**：9 道题的**配图**（题 5/7/9/10/12/16/17/18/19 依赖原图）。清单里已标 `needsFigure`，下一轮裁图 + 逐张校验后补上。

**顺带修的**：`pdf-to-pages.mjs` 原先只认小写 `.pdf`，而中文资料里大量是 `.PDF` → 会被当成非 PDF 直接报错，已改为大小写都认。
新增 `build/create-bank.mjs`：用 Node 建题库（PowerShell 的 `Invoke-RestMethod` 在中文 body 上会算错 `Content-Length`，
服务端报 `FST_ERR_CTP_INVALID_CONTENT_LENGTH` + 500 —— 属客户端问题，换 Node 即可）。

### 资料提炼入库：图片题 + 批量导入 + PDF 拆题页（2026-10-03）

> 需求：「我有许多学科的电子题目是课后习题扫描成 pdf 的，你能拆分题目导入题库嘛」，
> 进一步明确：「我把资料放出来你给我把题目和答案提炼出来塞到题库里去」。

**先说清技术现实**：扫描件是图片、没有文字层。要变成"文字题"只能 OCR，而**理科公式/图形/上下标 OCR 基本是废的**。
所以走两条路：① 识别由「能读图的模型」逐页做（把页面渲染成图，我来看，公式用 LaTeX、图形裁成配图）；
② 平台侧补齐"图片题"与"批量导入"，让提炼结果能一次性灌进题库。

**新增：图片题**（`POST /banks/:id/questions/image`，multipart 一次完成建题 + 存图）

- 扫描件的题面就是图片：**允许题干为空**，`has_image` 置位（该列原先只按题干文本里的图片标记推导，图片题会被漏）。
- 选择题自动补 `A/B/C/D` 字母位 —— 选项内容在图里，但学生仍能按字母作答、自动判分照旧。
- 非 multipart 请求返回 400 并说明原因（原先会变成 500）。

**新增：批量导入（含图片）**（`POST /banks/:id/questions/batch`）

- multipart：`manifest`（JSON 题目清单）+ 若干图片字段；**逐题独立处理**，单题失败只记原因不影响其它题；
- 含防呆：manifest 非法 JSON / 空数组 / 超 500 题一律 400；字段是对象/数组时不会写成 `[object Object]`。

**新增：PDF 拆题页**（`/admin/banks/:id/pdf-import`，题库行按钮进入）

- 用 **pdfjs 在前端渲染**（NAS 上不加任何原生依赖；该页懒加载，不压主包），**PDF 不上传服务器** ——
  只有框选出来的小图上传，省流量也更私密；
- 在页面上拖拽框选每道题 → 选题型/填答案 → 「导入 N 道题」；带文字层时框内文字自动填进题干。

**新增：提炼流水线脚本**（`build/`）

- `pdf-to-pages.mjs`：PDF → 逐页 PNG（无头 Chromium + 本地 pdfjs 服务），并带出文字层；
- `import-extracted.mjs`：`manifest.json`（可带图片路径）→ 批量入库，含 BOM 容错（Windows 导出的 JSON 常带 BOM）。

**验证**

- 门禁：prettier / eslint（0 error）/ typecheck 干净；**462 passed + 1 skipped（46 文件）**；**E2E 33/33**；
- 新增测试 8 项：图片题 4 项（空题干、字母位、has_image、能被组卷抽到、不传图 400）、批量导入 4 项（多题含图、单题失败不影响、字段防呆、参数校验）；
- 新增 E2E：`pdf-import.spec.ts` —— 测试里现场生成 PDF → 上传 → **鼠标拖框** → 导入 → 断言题库多出"题干空 + 有图 + has_image"的题，且图片取得到；
- 真机演示：把样例资料渲染成页图 → 提炼 5 道题（含计算题的答案与解析）→ 导入题库 #12303「资料提炼示例（可删）」，逐题带章节/知识点。

### 选题页从弹窗改成整页三区（2026-10-03）

> 反馈：「选题的页面我觉得不行」。

真机截图逐条对过，问题很具体、也都是弹窗造成的：**题型的三个字被压成竖排**、**最右「操作」列（加入/看题）被裁到弹窗外面**、
「来源」列只剩半个字、一屏只看得到 5 道题还要在弹窗里滚动，而且弹窗里同时存在「加入试卷」「去排卷与导出」「完成」三处出路。
根因：三栏塞进 1240px 弹窗后，表格固定列合计 **718px** 远超可用宽度。

- **选题改为整页三区**（`components/compose/QuestionPickerPanel.vue`）：左=范围树 + 题型/难度/关键词/排序；中=题目列表（全宽）；
  右=已选试题篮（题数 / 合计分值 / 题型分布 / 移除 / 清空 / 去排卷）；顶部有范围摘要 + 返回/去排卷。
  原来的 `QuestionPickerModal.vue` 已删除（逻辑迁入 Panel，不留两份实现）。
- **表格列重排**：去掉占 180px 的「来源」列 → 来源变成题干下方的小字（带 title 完整显示）；知识点列 200→130 并省略号；
  题型列 `nowrap`；题干 `min-width: 260px`。中间区从"被挤爆"变成"题干两行完整可读、所有列都在"。
- 试题篮的「清空」按钮以前没接线（点了没反应），现在真的能清空（只移出试卷，不删题目）。
- 真机截图自检新增断言：**表格最右「操作」列必须可见**——这条就是为这次的问题加的回归。

### 组卷页重做为「老师嘴里的四步」（2026-10-03）

> 需求原话：「我组卷肯定是需要特定章节和跨章节或者单章节知识点的，然后选定知识点或者章节范围后，
> 是不是可以选择题目类型数量随机组卷，或者是自己挑选题目组卷，这里无论是随机组卷还是挑选题目组卷，
> 卷子里的题目是不是要求可以被看到，并且可以替换。然后就到打印预览了这里可以选择 A3 或者 A4。」

按这段话把页面重做成四步（上一版「入口条 + 表单同屏」不对路）：

**① 选范围 → ② 选组卷方式 → ③ 看卷子 → ④ 打印预览**

- ① 章节 / 知识点树可**多选、跨章节、跨册**，也能切「全库所有题」；实时显示「当前范围 + 范围内共 N 题」。
- ② 三种方式并排：
  - **随机组卷**：按题型填**数量 + 每题分值**，在所选范围里抽；
  - **自己挑题**：题库弹窗（左树沿用第①步范围、中表格可勾选/全选筛选结果、右侧「已选试题」篮显示题数与合计分值）；
  - **平行组卷（A/B 卷）**：按当前卷逐题配「同题型 / 同难度 / 同知识点」的另一道题。
- ③ 卷子内容：**题干与选项都能看到**，可展开「看答案与解析」，每题可**换一题**、改分值、改所属大题、上移下移、删除；
  还能一键把某个大题下所有题设同一分值；考试设置（时长/及格线/作答次数/乱序/是否公布答案/时间段）收在这一步的折叠区。
- ④ 打印预览：**纸张 A3 / A4**、横竖版、单双栏、含答案解析、答题卡、密封线，**内嵌真实排版预览**（服务端渲染），可打印/导出 PDF/Word。

**修掉三个「静默丢数据」的 bug（都是这次挖出来的）**

1. `pick()` 的入参类型**没声明** `books/chapters/points`，而调用方用展开对象传参时 TS 的多余属性检查不生效
   → 范围被**静默丢弃**，「按章节随机组卷」退化成全库乱抽。已显式声明并注明这个陷阱。
2. 建题接口 schema 是 `additionalProperties: false + removeAdditional`，却**没声明** `subject/stage/book/chapter/point`
   → 老师建题时填的章节/知识点被丢掉（该 schema 里早有 `difficulty` 同款坑的注释）。已补齐。
3. `GET /exams/:id/paper` 只返回学员视角字段，**缺 `score`/`section`** → 界面上「改分值、改大题」点了没反应。已补。

**新增：平行组卷（A/B 卷）** `POST /exams/:id/parallel`

- 按原卷**逐题**配对（不是按题型数量随机）：同题型 + 同难度档 + 知识点优先相同，且**不会出现原卷同一道题**；
- 沿用原卷分值、大题、试卷结构与考试设置，新卷是**草稿**；
- 题池不够时返回 `shortfall` 与逐题明细（`to: null`），前端明说「缺口 N 题」。

**前端一并修掉**：同一路由只换 `:id` 时组件被复用、`examId` 在 setup 里算成常量 → 生成平行卷跳到新卷后
页面仍显示旧卷（标题/题目/设置全错）。改为 `ref + watch(route.params.id)`，并用标记让「刚生成平行卷」落在第③步。

**验证**

- 门禁：prettier / eslint（0 error）/ typecheck 干净；**454 passed + 1 skipped（44 文件）**；**E2E 32/32**；
- 新增测试：按范围随机组卷 4 项（单章节只抽本章、跨章节 + 知识点双规则、题量不足如实报缺口、不传范围仍是本课程）、
  平行组卷 4 项（题量一致/无同题/题型一致、分值与大题沿用、设置沿用且为草稿、空卷明确报错）；
- 真机截图自检 `build/ui-audit-4step/`（四步各一屏 + A3 切换 + 挑题弹窗），20 项断言全过、控制台无错误。

### 组卷页按同类产品交互重做 + 考试设置项生效（2026-10-02）

> 起因：用户希望参照同类在线组卷产品的做法。做法：只参考同类产品**公开的功能与交互**（组卷页的分区与操作顺序），
> **未使用其代码或素材，本页实现为自主设计**。对照后的结论很直接：一屏表单 + 大题分组 + 一个「添加题目」弹窗
> 就够用，没有三步向导、没有试题篮面板、没有拖拽。于是把之前那套过度设计的向导换掉了。

**组卷页（`ExamComposeView.vue` 整体重写，1392 → 约 700 行）**

- 结构（左「试卷设置」按同类产品的常见分区组织）：左「试卷设置」（名称 / 类型：固定·时段 / 时间段 / 限时 / 及格线 / 允许作答次数 / 题目乱序 / 是否公布答案 / 保存设置 / 实时统计）
  - 右「试卷结构」（按大题分组，每大题可改名、批量设分值、上移下移、删除；每题两行：题干 + 分值/大题/看题/换一题/上移下移/删除）
  - 底部「添加大题 / 按题型自动生成大题 / 保存结构并刷分值」。
- 选题改为**弹窗**（`components/compose/QuestionPickerModal.vue`）：左侧册次→章节→知识点树（带题量、可搜索），
  右侧题型/难度/关键词/排序 + 表格（勾选、行内「加入」、看题）+ **全选本页 / 全选筛选结果 N 题** + 分页 + 「加入试卷（N）」。
  同类产品只给 ID/题型过滤，我们多出来的树与全选是教师真需要的（真机 683 章节 / 5380 知识点 / 36 万题）。
- 删掉三步向导与其入口卡片、`QuestionTable` 的旧交互；新增 `PaperCart.vue`（试题篮）与 `compose/types.ts` 保持类型共享。
- **修掉一个真 bug**：`GET /exams/:id/paper` 走的是学员视角的 `QuestionForViewer`，**不返回 `score` / `section`** ——
  于是"改分值、改大题"点了没反应（这正是"页面差点意思"的一类根因）。现已在 `paper()` 里补上这两个卷面字段。

**考试设置项（对标超星学习通「考试设置」，迁移 `0021_exam_settings.sql`）**

- 新增 `start_at` / `end_at` / `attempt_limit` / `shuffle_questions` / `show_answers` 五列，并**真正生效**：
  学员在未开始/已结束/次数用尽时被拒（老师不受限，随时可看卷）；题目乱序只打乱展示顺序，判分仍按题号；
  `show_answers=0` 时学员的成绩单只看到得分与对错，答案与解析被清空，老师始终能看到。
- 结束时间给 2 分钟交卷缓冲；`prepare()` 做白名单与校验（结束必须晚于开始）。
- 新增集成测试 `apps/api/test/exam-settings.test.ts`（7 项）：时间窗口、次数上限、乱序是同一批题、答案掩码与默认公布、设置落库回读。

**试卷 Word 导出（`GET /exams/:id/paper.docx`）**

- 复用题库导出用的 docx 构建器，把 `inlineImagesToDocx` 抽到 `utils/questionDocxImages.ts` 供两处共用（避免两份实现漂移）。
- **真机验收**：学生卷 188KB / 内联题图 **44 张** / 正文零 `![](` 源码残留；教师卷 481KB / **53 张**图并含答案解析。

**验证**

- prettier / eslint（0 error）/ typecheck 干净；**446 passed + 1 skipped（42 文件）**；**E2E 32/32**。
- E2E 覆盖：从考试列表→组卷→改设置并回读（确认落库）→弹窗选题→试卷出现该题→按大题批量设分值；
  组卷页与选题弹窗的 axe 无障碍扫描（0 serious/critical）；细目表组卷逐格结果。
- 真机截图自检 `build/ui-audit-compose-v2/`（试卷页总览、选题弹窗），15 项断言全过、控制台无错误；
  真机考试 #8 = **57 题 · 合计 46.5 分**，全库可选题 **366,810** 题。

**仍未做**：平行组卷（同结构另生成一套卷）、组卷库/我的试卷、拖拽排序（现为上移/下移）。

### 进行中（V2 企业级重构）

#### 已落地并验证（Phase 1 后端 + Phase 2 前端 + Phase 3 部分交付）

**架构与工程化**

- TypeScript strict + Fastify 5 分层架构（routes → services → repositories → db），npm workspaces（`apps/*`、`packages/*`）
- 编号化 SQL 迁移（`schema_migrations` + 校验和防篡改），`0001` 与 V1 结构一致且 `IF NOT EXISTS`，可原地接管 V1 数据库
- 统一错误信封 `{ error: { code, message, requestId, details } }`、requestId 全链路、pino 脱敏日志、helmet/限流/Cookie/multipart 加固、审计日志
- 质量门禁：Prettier + ESLint（含 Vue 与类型感知规则）+ `tsc`/`vue-tsc` + Vitest（**78 项测试，覆盖率 80.4%**，门槛 lines 60 / branches 50）
- 修复 V1 遗留缺陷：SQLite 双引号字面量、组卷查询缺少 `exam_id` 过滤导致跨考试串题、Range 请求不支持后缀区间、`attempts` 无用户归属

**后端 API（`/api/v1`，OpenAPI 3.1，约 70 个路径）**

- 账号：登录/注册/改密、角色（admin/teacher/student）、管理端用户 CRUD、审计日志、系统设置
- 课程：分类、封面、发布状态、收藏；章节（课时 `group_name`）→ 课时三级结构，媒体目录扫描与按文件夹批量导入
- 课时：本地视频 Range 流（支持断点续播与后缀区间）、知识点（文本/链接/附件上传下载，按 MIME 决定 inline/attachment）、学习进度上报与概览、**课时笔记**
- 题库：题库/题目 CRUD（五种题型）、**题目配图上传**、CSV 模板/导出/逐行报错导入（中文题型别名、字母答案、Excel 兼容）
- 刷题：取题（学生视角隐藏答案解析、`count` 随机抽题）、判分（单选/多选/判断/填空，`|` 多答案，简答不自动判分）、**错题本**（自动收录、答对自动掌握、手动标记/移除）、观看 ≥80% 解锁
- 考试：组卷（手工选题 / 随机抽题 / 按题型配额）、限时与及格线、一次性交卷、成绩复盘、**成绩单与 CSV 导出**、我的考试成绩
- 统计：课时与课程维度学习统计、按学生明细、CSV 导出
- 兼容：`0004` 迁移按 V1 的 `client_id = 'u<id>'` 约定回填历史刷题记录归属

**前端（`apps/web`，Vue 3.5 + Vite 7 + Pinia + vue-router）**

- 设计系统：语义化 CSS 变量（明/暗双主题）、基础组件类、可访问性（跳转链接、焦点环、aria、进度条语义、减少动画偏好）
- 学生端：登录/注册、课程大厅（搜索/分类/收藏/进度）→ 课程详情（章节 → 课时 + 课程考试）→ 观看页（断点续播、自动保存进度、知识点侧栏、时间戳笔记、上/下一节、解锁提示）→ 课后练习（五种题型、即时判分、解析）、错题本、个人中心（学习概览/成绩/刷题记录/改密）、在线考试（倒计时、题号导航、到点自动交卷）、成绩复盘、404
- 管理端：课程与分类、课时与媒体目录批量导入、知识点/附件、题库与题目编辑（含配图、CSV 导入导出）、考试组卷与成绩单、学习统计、学员与账号（含审计日志）、系统设置
- 构建产物由 API 同源托管，SPA 深链接回退到 `index.html`

**交付与运维**

- Docker：多阶段构建、非 root 运行、HEALTHCHECK、Compose（数据卷 + 媒体只读挂载）
- FPK：`ops/fpk/` 完整流水线（manifest、9 个生命周期脚本、权限/共享目录、桌面入口、图标），升级前自动备份
- 备份恢复：`npm run backup` / `npm run restore`（`VACUUM INTO` 一致性快照、`integrity_check` 校验、非空目录保护 + 可回滚改名、保留策略），已用真实数据完成备份→恢复演练
- 文档：部署手册（含 FPK 全流程）、运维手册（巡检/日志/备份恢复/定时任务/OpenAPI）、架构与接口文档

#### Phase 4 验收（已完成，含证据）

**质量门禁**（全部通过）

- `format:check` / `lint`（0 error 0 warning）/ `typecheck`（API + web + e2e 工程）
- 单元与集成测试 **111 项全通过**，覆盖率 **82.32%**（lines 60 / branches 50 / functions 60 门槛）
- Playwright E2E **5/5 通过**：登录→课程大厅→课程详情→观看页→写笔记→刷题判分→错题本；在线考试倒计时作答→交卷→成绩复盘；管理端 9 个路由逐个打开且无运行时异常；主题切换与持久化；未登录跳转并回跳原地址

**安全复核**（详见 [docs/security.md](docs/security.md)）

- 修复存储型 XSS：上传的 HTML/SVG 会被同源内联返回 → 下载处置改为「可执行类型一律 attachment」，上传白名单排除 SVG 与脚本类扩展名，历史遗留文件同样强制下载
- 修复鉴权顺序：鉴权此前发生在 body 校验之后（未登录写请求返回 400、越权返回 400）→ 改为 `preValidation` 统一 fail-closed 鉴权 + 声明式角色表
- 新增 `apps/api/test/security.test.ts`（33 个用例）：未登录矩阵、学生/教师/管理员越权矩阵、Cookie 篡改与伪造、登录错误不泄露账号存在性、上传白名单、下载处置、nosniff、限流 429
- 回归修复：未匹配路由保持 `NOT_FOUND` 语义，不被鉴权钩子改判为 401

**三端实机验收**

- 本地：生产构建启动，SPA 同源托管、深链回退、静态资源 MIME、登录与鉴权接口、OpenAPI 全部验证通过
- Docker（EVO4 实机）：`docker build` 产出 `microclass:2.0.0`（290MB），容器 `healthy`，`/api/v1/version` 返回 2.0.0（`MC_VERSION` 构建参数注入），SPA 与深链 200，用容器内 `MC_ADMIN_PASS` 登录成功；构建脚本改用 `COPY --chown` 免去递归 chown（NAS 机械盘上提速明显）
- FPK（EVO4 实机）：`fnpack build` 产出 `microclass-2.0.0.fpk`（3.2MB）；按安装器行为解开 `app.tgz` 后在沙箱用 `TRIM_PKGVAR/TRIM_PKGDIR` 跑通生命周期：启动 → healthz → 版本 2.0.0 → SPA 与深链 200 → 自动生成初始管理员密码并登录成功 → 数据目录建库 → `stop` 优雅退出
- 数据兼容：V1 数据库原地迁移至 `0001–0004`，V1 管理员原密码可登录，演示课程与统计正常；备份/恢复脚本用真实数据演练（`integrity_check` ok、19 张表、迁移版本一致）
- 发布产物归档于 EVO4 `/vol1/1000/microclass-releases/`；线上 V1（8092 FPK）未受影响，可择期切换

**E2E 过程中发现并修复的产品缺陷**

- 多选题在考试页勾选后整个题目区消失（`v-model` 绑定到未初始化的 `Record<number, string[]>`，Vue 在非数组模型下写入字符串/`false`，渲染期抛 `includes is not a function`）→ 两处（课后练习、在线考试）改为显式 `:checked` + `@change` 受控写法，并加 `Array.isArray` 防御
- `POST /lessons/:id/quiz/submit` 返回的 `best` 是原始分，前端却按百分比展示 → 统一为百分比口径（`MAX(score*100/total)`，与 `lesson_progress.quiz_best` 一致），并补断言

#### 课时归类能力（按用户实际使用反馈补齐）

背景：EVO4 预览实例的审计日志显示，用户在导入后新建课程，反复尝试「导入到课程」却始终得到
`added: 0, skipped: 30`（课时停留在「未归类」），因为导入遇到已存在的视频只会跳过、不会改绑已有课时。

- **批量改绑课程**：新增 `POST /lessons/batch-assign`（`lessonIds` + `courseId`（null = 移出课程）+ 可选 `groupName`），
  写审计日志 `lesson.batch_assign`；课时管理页新增复选框列、表头全选、批量操作条与改绑弹窗
- **导入时「收编」已有课时**：`POST /media-roots/:id/import` 新增 `onDuplicate: "skip" | "assign"`；
  选 `assign` 时把同路径**已存在**的课时改绑到目标课程（并按文件夹结构设置章节），不再产生重复课时，
  返回新增 `assigned` 计数；导入面板增加「已存在的视频」选项与说明
- **导入直接建课程**：同一接口新增 `courseName`，用文件夹名一步「新建课程 + 导入」，对应「一个文件夹 = 一门课程」
- **章节命名更符合直觉**：选中某个子文件夹导入时，该文件夹自身的直接视频以**该文件夹名**作为章节名
  （此前为空章节）
- 新增 `docs/usage.md`（教师使用说明：三种归类做法 + 常见疑问），`docs/api.md` 补充两个接口的请求/响应示例
- 测试：新增 `apps/api/test/lessons-admin.test.ts`（12 个用例，含「先导入→后建课程→收编」的真实场景复现）；
  E2E 新增「勾选未归类课时 → 批量改绑 → 统一章节」用例（合计 6 个 E2E）
- 在 EVO4 上用一次性实例复现并验证修复：`added: 30` → 默认跳过 `skipped: 30`（课程 0 个）→ 收编 `assigned: 30`
  （课程 30 个、未归类 0）→ 批量改绑移出 `updated: 30`（未归类恢复 30）

#### 参考飞牛「轻课堂」（lite.class）补齐课时与视频能力

用户建议「课时和视频参考飞牛 NAS 上的轻课堂」。通过只读分析其数据库（`/vol1/@appshare/lite-class-data/liteclass.db`）
与代码，确认它的做法并据此补齐：

**轻课堂的做法（实测）**：`courses.folder_path` 让课程直接绑定磁盘文件夹（配 `scan_status` 扫码入库）；
`course_materials` 课时表带 `duration`/`cover_path`/`media_type`/`file_size`/`sort_order`/`subtitle_path`；
`helpers/media.js` 用 **ffprobe 取时长、ffmpeg 抽封面**；`transcoder.js` 做 **HLS 多码率（1080p/720p/480p）**；
进度由 `learning_progress` + **`watch_intervals`（起止秒）** 两张表共同表达。

本轮落地（对应差距最大的三项）：

1. **视频元数据自动抽取**（迁移 `0005`：`lessons.duration` / `cover_path` / `media_type` / `probed_at`）
   - 新增 `MediaProbeService`：ffprobe 取时长与流类型，ffmpeg 在 10% 处抽一帧（480 宽）作封面，存 `uploads/covers`；
   - **可选能力**：无 ffprobe 时返回 `available:false` 而不是报错，播放/判分等主流程不受影响
     （路径可用 `MC_FFPROBE_PATH`/`MC_FFMPEG_PATH` 覆盖）；
   - 接口：`POST /lessons/:id/probe`、`POST /lessons/probe-pending`（批量，最多 10 个/次）、`GET /lesson-covers/:id`；
   - 导入/上传后**后台静默抽取**（`probeQuietly`），不阻塞响应；抽取失败也会写 `probed_at` 避免反复重试坏文件；
   - Docker 镜像新增 ffmpeg 安装（`--build-arg INSTALL_FFMPEG=0` 可关闭，约省 80MB）
2. **观看区间（watch_intervals）**：新增表与仓储（含区间合并/去重算法）
   - `POST /progress/intervals` 批量上报（服务端合并后落库，保持表内不重叠）、`GET /progress/intervals` 读回；
   - 区间覆盖 ≥95% 自动标记「已学完」；**刷题解锁改为「去重后已看时长 / 视频总时长 ≥ 80%」**，
     拖到结尾不再算看完（无区间数据时回退到原有 position 逻辑，兼容老数据）；
   - 观看页每 15 秒/暂停/结束/拖动时上报，界面额外显示「实际看过 N%」
3. **自然排序**：课时列表按 `sort, CAST(title AS INTEGER), title` 排序，
   修掉 `10.` 排在 `2.` 前面的字典序错乱（素材文件名普遍带序号，如 JAVA课 的 30 个视频）
4. 课时管理列表新增**封面临图与时长列**，以及一键「抽取时长/封面」按钮（循环调用批量接口直到处理完）

测试：区间合并单测 6 个（重叠合并、乱序、相邻、空区间、跳跃观看只计真正看过）、上传/导入/越权等既有用例保持通过；
合计 **141 项测试**、E2E 7 项。

**实机验证中发现并修掉的两个真缺陷**

- **区间未取并集**：先上报 0-270s 再上报 270-1080s，服务端把重叠的旧区间删掉后只留新段 → 只记 810s（应 1080s）。
  改为「与已有区间取并集后重写」，并补 4 个持久化用例（并集、分段、幂等、用户隔离）
- **「拖到结尾」仍能解锁**：原实现里区间判定之外还保留 position 回退，而拖动会把 position 拉满 →
  改为「**只要上报过区间就只按区间判定**」，position 仅在完全没有区间记录（老数据）时作为兜底；
  在 EVO4 上用学生账号逐场景验证：拖到结尾(1%) ❌ 未解锁 / 50% ❌ / 累计 81% ✅ 解锁 / 覆盖 ≥95% 自动完成 ✅
- 顺带修：既有 30 个课时的 `sort` 按标题自然序重排（原本是 1, 10, 11, 12, 2…，现在 1, 2, 3, 4, 5…）

**镜像体积说明（如实记录）**：内置 ffmpeg 后镜像 289MB → **752MB**（Debian 的 ffmpeg 依赖较重）；
不需要「时长/封面」时可用 `--build-arg INSTALL_FFMPEG=0` 构建精简镜像（回到 289MB，功能自动跳过）。
国内构建建议加 `--build-arg APT_MIRROR_HOST=mirrors.aliyun.com`（实测可把 apt 从 >20 分钟降到约 1 分钟）。

未采纳（记录备查）：HLS 多码率转码（需要转码队列与磁盘预算，当前直出原文件 + Range 已可用）、
字幕/歌词、班级授权、AI 批改。
（「课程直接绑文件夹」原本列在这里，用户再次提出后已落地，见下一节。）

#### 课程文件夹 + 课程内课时管理（回应「实际操作起来没有一点便捷性」）

用户反馈：课程管理要能平铺/列表切换；点课程要能看到**这门课程的课时**并能**拖拽排序**；
导入课时应该**在课程里**做——「直接读取目录，然后以后加了新课就扫描一下就好了」。
这一轮把「课程」变成课时运营的主入口（对齐轻课堂 `courses.folder_path` + 扫描入库的做法）：

**数据（迁移 `0006`）**

- `courses.folder_root_id` / `folder_path` / `last_scan_at`：课程绑定媒体目录 + 上次扫描时间；
- `lessons.source`（`manual` / `folder`）：区分「手工创建/上传」与「扫描导入」，
  重新扫描时**只清理后者**——手工课时即使文件不见了也只提示、绝不自动删除；
- 新增索引 `(course_id, sort)` 与 `(media_root, video_path)`。

**接口**

- `GET /courses/:id/manage`：课程 + 课时（含进度）+ 文件夹绑定情况；
- `PUT /courses/:id/folder`：绑定/更换/解绑课程文件夹（`rootId: null` 解绑）；
  校验目录存在可访问、拦 `../` 越界，**一个文件夹只能绑定一门课程**（否则 409 并指出占用者）；
- `POST /courses/:id/scan`：扫描并导入。`dryRun` 先给预览（磁盘几个视频 / 新增几 / 跳过几 / 哪些文件已消失），
  `removeMissing` 顺带清理「扫描导入但文件已消失」的课时，`onDuplicate`（默认 `assign`）会把同路径课时**收编**到本课程；
  子文件夹相对路径 → 章节名；**新课时插到同章节末尾**，不打乱手工拖拽的顺序；扫描后后台抽取时长/封面；
- `PUT /courses/:id/lessons/order`：保存课程内课时顺序（ids 必须恰好是该课程全部课时的一个排列，否则 400）。

**前端**

- **课程管理双视图**：**平铺（默认）** 与 **列表**，右上角切换，选择写入 `localStorage`；
  卡片直接显示课时数/已学完/是否已绑定文件夹，**点击卡片进入该课程的课时管理**；
  新建课程后直接进入新课程的课时管理页；
- **新增「课程课时管理」页（`/admin/courses/:id`）**：课程文件夹卡片（绑定/更换/解绑 + 扫描更新 + 上次扫描时间）、
  章节分组的课时列表、**拖拽排序**（HTML5 拖放 + 行尾 ↑↓ 按钮，落库失败自动回滚）、
  课程内上传视频（复用上传队列，拖文件夹自动分章）、新建/编辑课时、知识点、抽取时长/封面；
- 抽出复用组件 `LessonFormModal` / `KnowledgeModal` 与组合式函数 `useVideoUpload`，
  「课时管理」与「课程课时管理」不再各写一份（删掉了约 300 行重复实现）。

**测试**

- 新增 `apps/api/test/course-folders.test.ts`（16 个用例）：绑定校验与越权矩阵、
  dryRun 不写库、子文件夹→章节、**二次扫描不重复导入**、新增视频只补一条且插在同章节末尾、
  收编别门课程的课时（且不改写其 `source`）、缺失文件先报告后清理、手工课时受保护、排序落库与非法排序拒绝、解绑后课时保留；
- E2E 新增「平铺/列表切换 + 绑定文件夹扫描导入 + 二次扫描 + 拖拽排序落库 + 视图偏好持久化」（合计 **8 项 E2E**）；
- 修掉实现过程中发现的真缺陷：扫描时写入的 `video_path` 少了一层课程文件夹前缀（播放时会 404、二次扫描会重复导入），
  现已由「二次扫描 added=0」的用例守住。

**质量门禁（本轮结束时的实测值）**

- `prettier --check` / `eslint`（0 error 0 warning）/ `tsc` + `vue-tsc` 全绿；
- 单元与集成测试 **162 项（161 通过 + 1 平台跳过）**，覆盖率 **84.4%**（branches 73.4%）；
- Playwright E2E **8/8 通过**；`npm audit --omit=dev --audit-level=high` **0 漏洞**；
- EVO4 实机自检见下。

**EVO4 实机自检（临时课程 + 临时素材，跑完即清理，未触碰用户数据）**

绑定 `Java课视频 / mc-selftest` → dryRun（`onDisk=3, added=3`，**课时数仍为 0**，确认预览不写库）→
正式扫描 `added=3`（章节 `第一章 基础`/`第二章 进阶`，`source=folder`）→ 拖拽排序落库（`03 丙 > 02 乙 > 01 甲`）→
二次扫描 `added=0, skipped=3` → 往第二章新增 1 个视频再扫描 `added=1`，且**插在同章节末尾**（`03 丙 > 04 丁 > 02 乙 > 01 甲`，
手工排好的顺序未被破坏）→ 删除自检课时与课程后，课程总数与用户原有 30 个课时（在课程「111」下）保持不变；
迁移 `0001–0006` 全部应用，`courses` 新增 `folder_root_id`/`folder_path`/`last_scan_at` 三列，
既有 30 个课时的 `source` 均为 `manual`（因此不会被扫描误删）。

**外部平台视频（嵌入 / 直链）路径加固**

用户明确「以后确实要挂外部平台的视频」，因此没有收掉「视频来源」这个下拉，而是把外部路径补到能用：

- **直接粘贴嵌入代码**：老师从平台复制的是整段 `<iframe src="//player.bilibili.com/…"></iframe>`，
  原来会因为「必须以 http(s):// 开头」被拒。现在前后端都会取出 `src` 并把协议相对地址补成 `https://`
  （`normalizeExternalVideoUrl`），前端输入框失焦即就地整理、并提示「已从嵌入代码里取出地址」；
- **CSP 修正**：开启严格 CSP（`MC_CSP=1`）时 `media-src` 只有 `'self' blob:`，外部直链视频会被拦掉 → 放开 `https:`；
- 课时表单里把外部来源的说明写清楚（可粘贴整段代码、m3u8 在 Chrome 播不了），并新增
  `docs/usage.md` 的「外部平台的视频」一节，讲明**平台是否允许被嵌入**、抽不到时长/封面、以及
  外部视频不适用「看完 80% 解锁刷题」（改为学生自行「标记为已学完」）等真实限制；
- 测试：新增 `apps/api/test/external-video.test.ts`（11 个用例：嵌入代码取 src、协议相对地址、
  单引号/大写标签、非法输入拒绝、直链不需要 media_root、编辑同样归一化、外部视频拒绝抽取元数据）。

**信息架构调整：课程管理取代「课时管理」**

用户要求：「把课时管理里面上传视频的功能移动到课程管理里面，课程管理取代课时管理」。据此收敛为**一个入口**：

- **课程管理**改为四个选项卡：**课程**（平铺/列表，默认平铺）、**全部课时**、**未归类课时**、**媒体目录**；
  - 全部课时：跨课程总览 —— 按课程筛选（含「未归类」）+ 关键词搜标题/章节/视频路径
    （例如找出所有空章节的课时），勾选后可批量改绑（含「移出课程（回到未归类）」）或删除，行内直达该课程的课时管理；
  - 未归类课时：没有归属的课时在这里勾选 + 批量改绑到课程（也可统一章节、批量删除）；
  - 媒体目录：添加/移除宿主机视频目录（服务器目录选择器一并搬过来）——课程的「课程文件夹」只能从这里选；
- **上传视频**与原「课时管理」能力对齐（用户指出重写后功能变少，已补齐）：
  拖拽 / **选择视频文件** / **选择整个文件夹**（`webkitdirectory`，子文件夹自动成为章节），
  **上传到哪门课程**支持「不归类 / 导入到已有课程 / **新建课程**」，上传后弹窗不自动关闭以便重试；
  课程内与课程管理里共用同一个 `VideoUploadModal`；
- 课时勾选表抽成 `LessonPickerTable`，「全部课时」与「未归类课时」共用，避免两套表格各写一份；
- **删除** `LessonAdminView.vue`（原「课时管理」页）与 `/admin/lessons` 路由及侧栏入口；
  课程详情页教师入口、课程管理入口全部指向 `/admin/courses/:id`；
  原页面里的「媒体目录导入面板」被**课程文件夹 + 扫描**取代（`POST /media-roots/:id/import` 接口保留给 API 调用方，
  界面不再暴露重复路径），原「收编」选项现在是扫描的默认行为；
- 上传视频逻辑抽成组合式函数 `useVideoUpload`（队列/拖拽目录递归/进度/失败重试），
  课时表单与知识点弹窗此前已抽成 `LessonFormModal` / `KnowledgeModal`，两个页面共享，不再各写一份；
- E2E 相应改写：批量改绑改为「课程管理 → 未归类课时 → 勾选 → 改绑 → 在该课程课时管理里核对」，
  网页上传改为「未归类上传 → 改绑到课程」，管理端路由清单移除 `/admin/lessons`（8/8 通过）。

**题目导入导出：从「只有 CSV」扩展到 CSV / Markdown / Word**

用户问「题目导入导出只能是 CSV 吗，不可以考虑 Word 和 MD 吗」。三种格式分工不同，现在都支持，
**且不引入任何新依赖**（.docx 是 ZIP + OOXML，自己写了极简 ZIP 读写）：

- **统一纯文本题块格式**（`domain/questionText.ts`）：题型行 → 题干 → 选项 → `答案：` → `解析：`。
  写法宽容：`## 单选题` / `**多选题**` / `[判断题]` / `第 1 题 · 单选` / 纯文字行，或把题型写在题干开头
  `【判断题】…`；选项支持 `A. A、 A) A． （A）`；选项/答案/解析顺序任意；分隔线与普通标题自动忽略。
  Markdown 与 Word **共用这一个解析器**，学一次两种容器都能用，且导出的文件可以再次导入（往返一致，有测试守着）。
- **Markdown**：`GET /banks/:id/export.md`（可 `?answers=0`）+ `GET /banks/template.md` 模板；
  适合手写、AI 出题、贴进笔记软件、进版本库。
- **Word（.docx）**：`GET /banks/:id/export.docx`，可直接打印、发给学生或教研组继续改；
  **题目配图内嵌**（`word/media/*` + rels，按 PNG/JPEG 真实宽高等比缩放，上限 480px），
  另有「Word 试卷（不含答案）」一键导出学生版；导入 `.docx` 时抽出 `word/document.xml` 的段落文本，
  再走同一套题块规则。
- **导入** `POST /banks/:id/import` 现在按扩展名分派：`.csv` / `.md` / `.markdown` / `.txt` / `.docx`（上限 20MB），
  逐题返回 `errors`（题号 + 原文行号 + 原因）与 `warnings`（如被忽略的图片链接，图片不自动下载以避免 SSRF）；
- CSV 的解析规则抽成 `assembleQuestion`，被 CSV 与纯文本两条路径共用，保证「同一种写法导入结果一致」；
- 前端题库管理：导入按钮支持四种扩展名、导出分成「CSV / Markdown / Word（含答案）/ Word 试卷（不含答案）」，
  模板按钮拆成「CSV 模板 / Markdown 模板」，导入结果弹窗增加「需要注意」区块与写法说明。

**测试**：新增 `apps/api/test/question-formats.test.ts`（19 个用例）：五种题型解析、题型写法宽容度、
选项/答案乱序、逐题报错、图片链接 warning、**Markdown 往返一致**、ZIP 读写（含中文条目名与 CRC32 向量）、
**docx 写出→读回→再解析**、PNG 尺寸识别、接口级导入导出与越权矩阵；
E2E 增加「题库导入导出」用例（按钮齐全 + UI 导入 .md 入库 + 导出接口校验），合计 **192 项测试**、E2E **9/9**。

**EVO4 实机自检（用第三方工具校验 docx，跑完即清理）**

- 导出 Word `bank.docx`（6067 字节）：用 **python3 `zipfile.testzip()` + `ElementTree`** 独立校验 —— ZIP 完整、
  `[Content_Types].xml` / `_rels/.rels` / `word/document.xml` / `word/styles.xml` /
  `word/_rels/document.xml.rels` 全部可解析，19 个段落，media 关系项齐全；
- 「Word 试卷（不含答案）」：`答案：` 出现 0 次（含答案版 3 次），确认学生版可用；
- 导出 Markdown 后经 UI/接口**再次导入**临时题库：`inserted=3, errors=0, warnings=0`，往返一致；
- 自检用的临时题库已删除，用户自己的题库「Java环境与入门」原样未动。

**两项补充（用户「都要」）：Word 配图导入 + 知识点讲义导出**

1. **Word 里的配图自动导入**：`.docx` 导入不再只取文本 ——
   `readDocx` 解析 `word/_rels/document.xml.rels` 的 `r:embed` → `word/media/*`，
   把图片按**文档顺序**取出来，并在文本流里留下 `[[img:N]]` 位置标记（`a:blip` 与老式 `v:imagedata` 都支持）；
   题目解析器按标记把图绑定到**所在题目**上，入库时写进 `question-images/` 并回填 `image_path`；
   限制与降级都写明：一题多图只保留第一张并提示、单次最多 200 张、
   不支持的格式（白名单外）或超过上限只记 `warnings`，题目照常导入。
2. **知识点讲义导出（Markdown / Word）**：`GET /courses/:id/knowledge.{md,docx}` 与
   `GET /lessons/:id/knowledge.{md,docx}` —— 课程级按「章节 → 课时」组织，课时级直接列知识点；
   文本类导出正文、链接导出可点链接、附件导出文件名；没有知识点时给出说明而不是报错；
   前端入口：课程课时管理页的**「课程讲义（知识点导出）」**卡片，以及知识点弹窗底部的「导出 MD / 导出 Word」。

**测试与验证**：新增 `apps/api/test/knowledge-export.test.ts`（6 个用例：课程级/课时级 Markdown 与 Word、
空知识点课程、404、越权）；`question-formats.test.ts` 扩充到 23 个用例（新增 docx 图片读取与标记、
标记绑定到题目、接口级「带图 Word 导入 → 图片可按题取回」、图片格式不受支持只提示）；
合计 **202 项测试**、覆盖率 **86.7%**、E2E **9/9**。

**EVO4 实机自检（临时数据，跑完即清理）**

- **配图往返**：给题目上传一张真实 PNG → 导出 Word（6523 字节，python3 校验：ZIP 完整、6 个条目、
  1 张 `word/media/*`、XML 全部可解析）→ 把这份 Word **再导入**到新题库：
  `imported=1, errors=0, warnings=0`，`image_path` 已回填，`GET /question-images/:id` 取回的图片与**原图逐字节一致**；
- **知识点讲义**：临时课程 + 3 条知识点（文本/链接/附件）导出 Markdown 与 Word ——
  课程级按「章节 → 课时 → 知识点」组织（含正文、可点链接、附件名），课时级不套章节层级；
  Word 用 python3 校验结构并核对内容关键字；
- 自检产生的临时题库/课程/课时全部删除，用户数据未受影响（题库「Java环境与入门」、课程 1 门、未归类 0）。

**批量建课 + 两个真问题的修复（承上一节的素材接入）**

用户确认「要」，于是把 3738 个视频真正落成课程：

- **按「册」建了 52 门课程**（「小学数学·二年级上册」「初中数学·九年级上册（新）」「高中数学·新必修1」…），
  各绑定对应子目录后扫描；**课时数与磁盘逐门核对一致，合计 3738**；
  同时建了 6 个学科分类（小学数学/初中数学/初中物理/高中数学/高中物理/初中化学）供课程大厅筛选；
- 建课脚本 `build/mc-bulk-courses.sh` **幂等**（同名课程跳过），中断后可安全重跑；
  核对脚本 `build/evo4-verify-counts.sh` 逐门对比「磁盘视频数 vs 课时数」并自动补扫；
- **真问题 1：后台抽帧把容器打爆**。一次批量导入会连续触发几十次扫描，每次扫描都顺手 ffprobe/ffmpeg 抽时长与封面，
  几十个 ffmpeg 并发直接把 1g 的 cgroup 撑爆，容器里的 node 被 OOM 杀掉（kernel log 明确写着
  `ffmpeg invoked oom-killer`，请求侧表现为 `curl: (52) Empty reply from server`）。
  修法：`probeQuietly` 改为**进程内队列 + 单消费者**（同一时刻只有一个 ffprobe/ffmpeg，队列上限 500，
  新增 `probeQueueStatus()` 可观测）；容器内存上限 1g → **2g**。改完重跑批量建课，100 秒跑完 40+ 门课，
  内存稳定在 ~90MB；
- **真问题 2：中途被打断的课程会被「同名跳过」卡住**。第一轮失败的课程只导入 4/163 个课时，
  重跑时因同名被跳过 → 现在有了逐门核对脚本，发现两门课程课时不足并自动补扫，最终 3738 全部到位；
- **批量抽取**：`probe-pending` 默认 10 → **20**，支持 `?limit=1..100`；新增 `countPendingProbe()`，
  返回的 `remaining` 从「被 limit 截断」改为**真实剩余量**；并提供后台脚本 `build/mc-probe-run.sh`
  （串行分批、可中断重跑）把 3738 个视频的时长/封面补齐。

**新增媒体目录「思酷睿课程」+ 扫描章节策略（用户指定路径）**

- 用户要求加入 `/vol2/1000/思酷睿课程`（小学数学 / 初中数学 / 高中数学 / 初中物理·化学 / 高中物理，
  实测共 **3738 个 mp4**）。已在该机加挂载 `- /vol2/1000/思酷睿课程:/media/sikuruike:ro` 并重启容器，
  媒体目录已注册（`available: true`，容器内以 1000:1000 可读，实测 `head -c 16` 取到字节）；
- **发现并修掉一个会毁掉这批素材体验的问题**：这批视频是「章 / 节 / 视频」多层（例如
  `初中数学/七年级上册/第一章 有理数（有理数的乘方运算）/3.1 有理数乘方/xx.mp4`，2210 个视频对应 1525 个目录），
  而原来的规则是「章节 = 完整目录路径」→ 会变成**一个课时一个章节**。
  现在扫描支持 **章节策略**（`chapterMode`）：
  - `first`（默认）：章节 = 课程文件夹下的**第一层**目录 → 章节就是「章」；
  - `full`：完整相对路径（原行为，精确到小节）；
  - `none`：不设章节。
    扫描预览弹窗新增「章节怎么定」下拉，切换即重新预览；已扫描课时的章节按新策略同步，
    **手工课时的章节不会被改写**（由测试守住）。`video_path` 始终是相对媒体根的完整路径（播放定位不受影响）。

**测试**：`course-folders.test.ts` 增加 5 个用例（第一层目录章节、切到完整层级后同步、切到不设章节、
手工课时章节不被改写、非法 `chapterMode` 400），合计 **207 项测试**。

#### 网页直接上传视频（回应「操作没有便捷性」）

用户反馈：现有导入方式（挂载宿主机目录 → 登记媒体目录 → 进目录 → 扫描 → 导入 → 再改绑/改章节）是**运维视角**，
老师实操太绕。同时明确：**中国大学 MOOC / 超星那类平台根本没有「服务器目录」概念**，老师是在网页上直接上传视频；
此前说「对齐超星/慕课」只指信息架构（课程→章节→课时），不包含导入方式。据此补齐老师自助路径：

- **接口** `POST /api/v1/lessons/upload`（multipart，教师/管理员）：
  - **流式写盘**（`StorageService.saveStream` + 边写边校验大小），大视频不进内存；
  - 扩展名白名单（`mp4/webm/mov/mkv/avi/flv/ts/m4v`），非视频一律 400（即使 content-type 伪装）；
  - 支持 `courseId` / `groupName` / `relPath`（按相对路径顶层目录**自动分章**）/ `sort`；
  - 单文件上限 `MC_MAX_VIDEO_MB`（默认 2048 MB，新增配置项）；
  - 视频落到 `<MC_DATA_DIR>/uploads/videos/`，并自动登记内置媒体目录 `uploads`
    （显示名「站内上传（课程视频）」，标记 `internal`，不允许删除），播放复用既有 Range 流
- **前端** 课时管理页新增 **⬆ 上传视频（可拖文件夹）**：
  - 拖拽区支持拖**整个文件夹**（`webkitGetAsEntry` 递归取相对路径）与「选择视频文件 / 选择整个文件夹」；
  - 归类方式（不归类 / 已有课程 / 新建课程）+ 章节策略（按文件夹自动 / 统一章节 / 不设），
    自动分章时会**预览识别出的章节名**；
  - 逐个上传并显示每个文件的进度、大小与失败原因，可「清除已完成」「重试失败项」；
  - 新增 `api.uploadWithProgress`（XHR 带进度，错误信封解析与 fetch 路径一致）
- **测试**：单测 5 个（建课时+自动登记+Range 播放、relPath 自动分章、非视频拒绝、课程不存在 400、越权 401/403），
  E2E 新增「浏览器里选文件 → 上传 → 生成课时」用例（合计 7 个 E2E）
- **文档**：`docs/usage.md` 新增「做法零：网页直接上传（最便捷）」；`docs/api.md` 补接口字段与限制；
  README 环境变量表补 `MC_MAX_VIDEO_MB`
- 已知限制（如实记录）：删除这类「上传生成」的课时**不会**自动删除磁盘上的视频文件，需要人工清理
  （媒体目录页可见文件占用；后续可加「清理无引用视频」任务）

#### V2 正式部署到 EVO4（按用户要求：以 V2 数据卷为准）

用户明确「要用就用 V2 的数据卷」，据此把 8093 上的临时预览实例**提升为 compose 管理的正式部署**：

- 数据：`microclass_v2_preview`（预览卷）→ **`microclass_data`**（正式卷），逐表核对一致
  （3 用户 / 1 课程 / 30 课时 / 1 题库 3 题 / 37 条审计日志）；旧预览卷保留作为回退
- 编排：新增 `ops/docker/compose.evo4.yml`（external 卷、`user: 1000:1000`、端口 8091+8093、
  媒体只读挂载、内存上限、日志轮转、健康检查）与 `ops/docker/.env.evo4.example`；
  EVO4 部署目录 `/vol1/1000/microclass-deploy/`（`.env` 权限 600）
- 验证：两端口 `version` 均为 2.0.0、SPA 与深链 200、登录成功、课程 #7「111」(30 课时)、
  未归类 0、视频 Range 200/206 正常、容器 healthy、`restart=unless-stopped`
- 文档：`docs/deploy.md` 新增「2.1 EVO4 现状（线上部署，compose 管理）」（日常命令、备份、更新流程）

#### V1 下线与清理（按用户要求）

V1 原型确认不再需要，已从仓库与本机、EVO4 上全部清除（**先归档、后删除**，仓库不是 git 仓库，删除不可恢复）：

- **仓库**：删除 `legacy/`（21 个文件 / 263KB：`server.js`、`lib/`、`public/`、`qa-*.js`、旧 `Dockerfile`）；
  同步清理 `eslint.config.js`、`.prettierignore`、`.gitignore`、`.dockerignore` 中的 `legacy` 条目
  与 README/部署/运维/发布/切换文档里「V1 保留在 legacy/ 可回退」的表述
- **EVO4**：`appcenter-cli uninstall microclass` 正规卸载 V1 FPK 应用（8092 端口已释放），
  删除 `/vol1/@appcenter/microclass`、`/vol1/@appdata/microclass`；
  删除 V1 Docker 容器 `microclass`、镜像 `microclass:0.1`（165MB）、数据卷 `microclass_mcdata`
- **归档（保留可恢复性）**：`/vol1/1000/microclass-releases/`
  - `microclass-v1-legacy-<时间戳>.tar.gz`（V1 源码，64KB；本地同存 `build/archive/`）
  - `microclass-v1-data-<时间戳>.tar.gz`（V1 数据卷：29 课时 / 2 课程 / 1 题库 3 题，65KB）
  - `microclass-v1-fpk-app-<时间戳>.tar.gz` / `microclass-v1-fpk-data-<时间戳>.tar.gz`（FPK 应用与数据，59KB/8.4KB）
- **清理后状态**：EVO4 上只剩 V2（8093 预览实例 healthy，镜像 `microclass:2.0.0`，卷 `microclass_v2_preview`）；
  8091/8092 不再监听；`docs/deploy.md` 增加「V1 归档位置」一节说明如何找回
- 说明：V1 数据卷里的 29 个课时已完整存在于 V2 预览实例中（当初就是以它的副本部署的），删除不影响 V2 使用；
  数据兼容性结论保持不变 —— V2 仍可直接接管任意 V1 时期的 SQLite 库

#### EVO4 实机部署（预览实例）

在 EVO4 上以 Docker 部署了 **V2 预览实例（端口 8093）**，使用 V1 真实数据的**副本**，
线上 V1（8092 FPK）与 `microclass_mcdata` 卷均未改动：

- 数据来自 V1 Docker 卷 `microclass_mcdata`（副本卷 `microclass_v2_preview`）：2 门课程、29 个课时
  （27 个未归类 Java 课时 + 2 个课程内课时）、1 个题库 3 道题、3 个用户
- 部署后核对：V1 管理员原密码可登录、课程/课时/题库/统计接口正常、`0001–0004` 迁移已在副本上完成
  （19 张表）、SPA 与深链 200、OpenAPI 71 个路径、视频按 Range 播放返回 **206 video/mp4**
- 媒体目录按 V1 原样挂载（`/vol1/1000/JAVA课 → /media/java` 等），容器以媒体属主 `uid 1000` 运行

**部署过程中发现并修复的真实缺陷**

- 文件存在但运行用户不可读时，`sendFileWithRange` 会让 Fastify 抛出
  `FST_ERR_REP_INVALID_PAYLOAD_TYPE`，返回 500 且信息毫无可操作性
  → 发送前增加 `fs.accessSync(R_OK)` 检查，返回 **403 + 「请确认应用运行用户对媒体目录有读权限」+ requestId**；
  并给读流挂上 `error` 处理，避免流错误逃逸成进程级异常。已在 EVO4 上用「可读目录 + 600 属主文件」的构造实测确认 403
- 记录部署前提到 `docs/deploy.md`：容器非 root 运行，媒体目录属主与运行用户不一致时需
  `--user <媒体属主 uid>` 或放开读权限，并给出自查命令
- 顺带清理了 `vitest.config.ts` 里早前调试遗留的 `console.error` 探针，并把 hook 超时放宽到 30s（避免负载高时假红）

#### 安全加固收尾（本轮补做）

- **CSRF 纵深防御**：新增 `apps/api/src/http/csrf.ts`，对 POST/PUT/PATCH/DELETE 做 Origin 校验
  （无 Origin 的客户端放行、同源与反代场景放行、`MC_ALLOWED_ORIGINS` 白名单放行，其余 403），
  覆盖将来改用 `SameSite=None` 或前后端分域部署的场景；新增 5 个用例
- **可选严格 CSP**：`MC_CSP=1` 时下发 `default-src 'self'`（含 `object-src 'none'`、`frame-ancestors 'self'`，
  `frame-src` 放开 `https:` 以支持嵌入视频），默认关闭避免与反代冲突；有测试断言
- **依赖漏洞门禁**：CI 增加 `npm audit --omit=dev --audit-level=high`（走公共 registry），
  据此发现并修复 `@fastify/static` 的 **4 个 high 级漏洞**（路径穿越、编码分隔符绕过路由守卫、
  非规范路径绕过鉴权、目录列举穿越）：`8.x → 10.1.3`，audit 现为 **0 漏洞**
- **CI 增强**：新增 Playwright E2E job（含失败现场上传），Docker job 补齐「注入版本号 → 构建 →
  起容器 → 探活 → 校验版本/SPA/深链 → 清理」的真实验证
- **产物重建与复验**：按最终代码重建 `microclass:2.0.0` 镜像与 `microclass-2.0.0.fpk`，
  在 EVO4 上再次验证新安全能力：跨站 Origin 写请求 403、同源 200、无 Origin 200、CSP 默认关闭、
  登录与受保护接口正常、FPK 生命周期 start/stop 正常
- 新增 `docs/cutover.md`：V1 → V2 线上切换 Runbook（前置检查、两端切换步骤、验收清单、回滚与数据回滚、注意事项）

#### 外部教辅题库接入：从「题目只有文字」到「题干/选项/解析带图 + 公式」

用户提供了一批**已采集好的教辅题库**（按知识点组织的 Markdown + 图片，共 33.9 万道题、44.2 万张图），
希望挂到对应课时的视频下面当配套练习。为接住这批数据，先补齐了题目本身的能力：

- **题目配图走内容寻址**：新增 `QuestionMediaStore`（`<数据目录>/uploads/question-media/<sha1 前两位>/<sha1>.<ext>`）
  与 `GET /api/v1/question-media/:file`（需登录、文件名正则校验防目录穿越、按文件头识别类型、
  `Cache-Control: immutable` 长缓存；**不收 SVG**，避免同源内联 XSS）。同一张图（函数图象、几何图形）
  在成千上万道题里复用也只存一份；
- **题面支持富文本与公式**：新增 `RichText.vue`——把 `![](/api/v1/question-media/x.png)` 渲染成图片、
  `$…$` / `$$…$$` 交给 **KaTeX** 渲染（题目来自教辅，公式是标配），并做 URL 白名单与 HTML 转义；
  课后练习、在线考试、成绩复盘、题库管理四处统一使用；
- **难度字段**：迁移 `0007_question_difficulty.sql` 给 `questions` 加 `difficulty`（easy/medium/hard），
  题库管理页新增难度列与难度筛选（`GET /banks/:id/questions?difficulty=`），组卷/考试/刷题视图一并带出；
- **填空题「多空 + 一空多解」**：判分原来只支持 `|` 分隔的同空多解，教辅题大量是
  `3；2；-\frac{3}{4}；4；5；3` 这种**多个空**——现在答案编码统一为「空之间 `；`、同空多解 `|`」，
  服务端**逐空比对**（空数不符或任一空不匹配即判错），题面视图返回 `blanks`，
  学生端输入框提示「共 N 个空，用「；」分隔」；
- 新增 `apps/api/test/question-grading.test.ts`（6 个用例：同空多解、多空顺序、空数不符、逐空多解、
  其它题型不受影响、空位数解析）。

#### 题库包构建与批量导入（`build/` + `ops/scripts/`）

- **匹配**：`build/match-question-bank.mjs` 以「章节名 + 知识点名」归一化匹配平台课时，
  输出 `build/match-report.json`（实测 73% 课时可自动匹配；`build/diagnose-match.mjs` 用于看未匹配课时长什么样）；
- **打包**：`build/build-bank-manifest.mjs "<课程名>"` 生成题库包（`manifest.json` + `images/<sha1>.ext` + `report.json`），
  并在打包阶段做**文本归一化**（原数据里真实存在，导致过题干显示异常）：
  `##` / `###` / `______` 空位记号统一成 `____`（行首 `## 标题` 不误改）、
  JSON 转义残留 `\\frac` → `\frac`、字面量 `\n` → 真换行（`\neq`/`\nu` 等 LaTeX 命令不受影响）、
  填空题答案 `@@` → `|`、多空 `；` 分隔、去掉 `$` 包裹、难度值按正确率映射到 easy/medium/hard；
  实测一批 5,616 道题：换行/空位/答案编码三类问题均已消除（残留的 `\n` 计数全部是 `\neq` 误报）；
- **导入**：新增 `ops/scripts/import-bank-manifest.mjs`（随镜像发布到 `/app/ops/scripts/`）：
  - 以 `lesson_id` 作题库幂等键，**重复执行不会产生重复题目**；`--replace` 覆盖时**先插入新题、成功后再删旧题**（失败不丢数据）；
  - `--dry-run` 干跑、`--limit N` / `--lesson-id` / `--course-id` 灰度；
  - 图片经 `QuestionMediaStore` 落盘（与网页上传同一条路径），落盘文件名与包内不一致时**自动改写题面引用**；
  - 写完一条 `question_bank.import` 审计日志，结果落 `import-result.json`；
- Dockerfile 增加 `COPY ops/scripts`：备份/恢复/题目导入脚本随镜像发布，运维在容器内直接 `docker exec node /app/ops/scripts/...` 即可，不必再往容器里拷脚本；
- **实机导入时发现并修掉的两个真问题**（都是「在浏览器里看一眼」才暴露的）：
  1. **旧版「题目配图」入口对新题失效**：导入时把题面里的图片 URL 写进了 `image_path`，
     而 `GET /question-images/:id` 与前端 4 个页面都按「相对 uploads 的存储路径」理解这个字段 →
     学生端能看到题图（题干里内联渲染），同时后台冒出 `question-images/xx → 404`。
     现在导入改为写入**存储相对路径** `question-media/xx/<sha1>.<ext>`（旧路由、Word 导出、删除清理都能用），
     前端在「题干里已有内联图片」时不再重复渲染那张旧配图（练习/考试/成绩复盘/错题本四处统一）；
     错题本的题面也改用 `RichText`（此前是纯文本，导入题会显示成 `![](...)` 源码）；
  2. **Word 试卷里的内联题图**：docx 生成器原来只认「整段就是一个 `[[img:N]]`」，
     题干里内联的标记会当普通文字写进去 → 导出的 Word 试卷里全是 `![](...)` 链接。
     现在 `buildDocx` 支持**段落内**的图片标记（按出现顺序把文本与图片交替写出），
     `exportDocx` 会把题干/选项/解析里的题图（内容寻址）解析成内嵌图片，教师拿到的 Word 单文件即可打印；
- 文档：新增 `docs/bank-import.md`（数据格式 → 匹配 → 打包 → 导入 → 验证 → 回滚，含「已知取舍」表），
  `docs/ops-runbook.md` 增加「批量导入教辅题库」小节，`docs/usage.md` 补填空题多空的答案写法，
  `docs/api.md` 补 `difficulty`/`blanks`/`/question-media/:file`。

**质量门禁（本轮实测）**：`prettier --check` / `eslint`（0 error）/ `tsc` + `vue-tsc` 全绿；
单元与集成测试 **213 项（212 通过 + 1 平台跳过）**；Playwright E2E **9/9**。

**EVO4 实机导入验收（真实数据：初中数学·七年级上册，159 个题库 / 5,616 题 / 7,848 张图）**

- 导入：`--dry-run` 干跑一次（题库 159｜题目 5,616｜图片 7,848，引用改写 10 张——包内扩展名与文件头不符的图，
  已自动改写题面引用），再正式导入；`--replace` 重跑后**题目总数不变**（5,637 = 5,616 + 原有 21），确认幂等；
- 数据库核对：题库 161（其中 160 已关联课时，未关联的那个是用户自己建的样例题库）、
  题干含图 2,066 / 选项含图 857 / 解析含图 2,466、难度分布 medium 3,238 / easy 2,221 / hard 157、
  多空填空题 798 / 同空多解 297、`image_path` 恰好等于「题干含图」的题数；
- 图片：`uploads/question-media` 7,848 张 / 106 MB，抽查 99 张引用的 sha1 **全部与内容一致**；
  未登录取图 **401**、登录后 **200**（108,254 字节 `image/png`），与磁盘文件**逐字节一致**；
- 浏览器（Playwright 打线上 8091）：课后练习页题干配图 **3 张全部渲染成功、0 破图**、
  KaTeX 公式节点 102 个、填空题提示「共 9 个空，请按顺序填写，用「；」分隔」；
  题库管理页出现「难度」列，`?difficulty=easy` 返回结果**全部为 easy**——全部检查通过（且修掉了上文那两个真问题后不再有 404）；
- 判分：对课时 2147 取题后用库存答案拼出作答并提交 → **15/15 全对**（其中 9 道多空填空题），
  再把某个多空题的最后一个空改错 → **判错**（逐空判分生效）；
- Word 导出：`GET /banks/6/export.docx`（178 KB）用 python3 独立校验 —— ZIP 完整、9 个条目、
  **4 张内嵌图片**、`<w:drawing>` 4 处、文档里 **0 处** markdown 图片链接残留、XML 可解析、15 处「答案：」。

#### 全量题库导入（26 门课 / 2,697 个题库 / 74,725 道题）

- 打包：`build/build-all-packs.mjs --min-rate 30` 逐门课生成 26 个题库包（1,016 MB），
  总题目 **74,725 道**、图片 **87,288 张**（含跨册重复，落库后按内容去重为 50,544 张）；
- 导入：`build/evo4-import-packs.sh` 在 EVO4 上按包名记账批量导入，26 个包**全部成功、0 失败**；
  数据卷新增图片 **827 MB**（`/vol1` 仍余 60 GB）；
- 结果核对（容器内直接查库）：题库 2,699（2,698 个关联课时 / 1 个是用户自建样例题库）、
  题目 74,746（含原有 21 道）、单选 42,341 / 填空 32,404、难度 medium 44,093 / easy 28,483 / hard 2,149、
  题干含图 34,943 / 选项含图 12,365 / 解析含图 32,084、多空填空 12,255 / 同空多解 3,806；
  **3,768 个课时里 2,698 个有了配套题库（71.6%）**；
- 覆盖边界（如实记录）：另外 26 门课匹配率 <30%（11 门为 0%），主要是小学数学多数册与高中数学必修/选修——
  视频标题是故事化口语、题库是规范知识点名，需要人工映射表；匹配率 ≥30% 的 26 门课已全部导入，
  逐门题数见 `docs/bank-import.md` 的「实测覆盖情况」。

**本轮实机导入中发现并修掉的三个问题**

1. **书册选择会串册**：打包器原来「书册名精确匹配 → 否则整学科全量试配」，
   而平台书册名常带「（新）」后缀，于是同名课时去整学科里找 → 小学数学·六年级上册整门课 0 题库
   （平台另有同名的旧版「六年级上册」）。改为与匹配分析一致的**按命中课时数在同学科里选最佳书册**
   （命中数相同优先书册名完全一致），该课随即得到 13 个题库 / 1,136 道题，七年级上册等原本就精确匹配的课程结果不变；
2. **`fs.rmSync` 在 Node v25（Windows）上会崩进程**：路径含中文时 `fs.rmSync(path,{recursive:true})`
   直接以 `0xC0000409` 退出且没有任何输出（实测 `fs.rmSync('build/packs/册',…)` 崩、`…/a1` 正常），
   12 门课的打包因此「静默失败」。新增 `build/lib/safe-remove.mjs`（readdir/unlink/rmdir 自己递归）绕开，
   26 个包一次全部生成成功；服务端（Node 22 容器）不受影响；
3. **`--replace` 在慢盘上要十几分钟**：逐条 `DELETE` 一事一提交，5,616 道题在 NAS 机械盘上跑了 12 分钟；
   改为**删除也走一个事务**后同一操作 5 秒完成。

#### 按「小节目录名」分层匹配：课时配套题库从 71.6% 提到 95.1%

用户指出关键线索：**视频是「章节 → 小节 → 视频文件」三层**，磁盘上是
`书册/章/[N.M 知识点/]视频.mp4` —— 有些课的小节目录名本身就是**规范知识点名**
（`1.10 圆锥的体积`、`3.6 表内乘法`），没有小节目录时文件名也常写成「故事名-规范名」
（`书海遨游-2、3、4的乘法口诀`、`魔力加法-9加几`）。原来的匹配只看**视频文件名 + 章节名**、
且要求两者同时命中，而视频用的教材版本常与题库不同（北京版「一 数学就在我身边」对不上人教版「1 准备课」），
于是小学数学一年级/二年级、高中数学必修 2/4 等整门课 0 命中。

- **匹配改为按知识点名分层**（`build/build-bank-manifest.mjs`，分析脚本 `build/analyze-section-matching.mjs`）：
  候选名 = 小节目录名 ∪ 视频文件名（都做归一化：去序号前缀、区间号统一 `_`/`-`/`～` → `~`、
  全角转半角、去标点括号），再按 T1 同书册同章节 → T2 同书册 → T3 同名册 → T4 同学科（先同阶段）
  → T5 模糊包含 逐层匹配；`report.json` 逐门课列出各层数量，未匹配清单导出成 `unmatched.csv`；
- **顺手修掉一个归一化 bug**：原来「去掉序号前缀」会把 `9加几`、`5以内数的分与合`、
  `2、3、4的乘法口诀` 里的数字也吃掉（匹配率虚低）；现在只有数字后跟分隔符（空格/`.`/`:`/`-`）才算序号；
- **实测效果**：自动匹配课时 **2,730 → 3,582（73% → 95.8%）**，从 26 门课扩到 **52 门课全部有题库**，
  题库 **2,697 → 3,585 个**、题目 **74,725 → 100,795 道**、题图去重后 **50,544 → 61,883 张（1.1 GB）**；
  有配套题库的课时 **2,698 → 3,585 / 3,768（95.1%）**；52 个包导入 **全部成功、0 失败**；
- **实机验收**（抽前一天还是 0 题库的课）：小学数学·六年级下册 课时 257「圆锥的体积」——
  **141 道题、60 张题图全部加载成功（HTTP 200）、0 破图、KaTeX 50 处**；用库存答案提交 **141/141 全对**
  （含 15 道多空填空），把某个空改错 → **判错**；小学数学·一年级上册（北京版对人教版的“硬骨头”）
  也从 0 提到 7 个题库 / 276 道题；
- **剩余 156 个课时**（多为小学数学一年级/二年级，教材版本的知识点名确实对不上）导出成
  `unmatched.csv` 交给人工映射，不做猜测；另附「课时标题规范化」预览脚本
  `build/preview-lesson-titles.mjs`（1,212 个故事化标题可改成规范名，如 `书海遨游-9的乘法口诀` → `9的乘法口诀`，
  默认只出报表不改数据）。

#### 全量题库导入 + 题库标准化 / 多样化建设

用户要求「把题库都导入进去，题库就用本地题库」（并明确题库路径是 **NAS 上的
`/vol2/1000/思酷睿课程/题库/`**，不是电脑上那份副本），并提出「题库标准化和多样化建设」这个课题。
本轮先把**标准化底座与全量导入**做掉。

**数据源统一到 NAS**

- 三个打包/分析脚本的数据源改为按 `MC_BANK_ROOT` → `/bank`（容器内只读挂载）→
  `/vol2/1000/思酷睿课程/题库` → 本机副本 的顺序自动选择，**NAS 为权威来源**；
- 两份数据**逐字节一致**已核对：`知识点索引.tsv` sha256 相同、文件数均为 465,428、
  `题目.md` 均为 11,352 个、抽样文件哈希一致 —— 所以此前基于副本导入的内容与 NAS 同源；
- 全量补漏打包直接在容器里做（挂 `/vol2/1000/思酷睿课程/题库:/bank:ro`，Node 22 + 本机磁盘读，
  比在 Windows 上逐个文件搬运快得多，也避开了下面那条 Node 25 的坑）。

**标准化底座**

- **迁移 `0008_question_metadata.sql`**：`questions` 增加
  `subject / stage / book / chapter / point / source_path / source_no / content_hash`，
  `banks` 增加 `kind（lesson 课时配套 / chapter 章节题库 / paper 整卷试卷）+ subject + book`，
  并建 4 个索引（按知识点、按章节、按内容指纹、按题库类型）；
- **内容指纹**（`questionFingerprint`）：题干 + 选项归一化（去图片标记/空白/标点、全角转半角、小写）
  后的 sha1，**不含答案** —— 既能跨册次认出重复题，也能查出「同题不同答案」的数据质量问题；
- **导入器按题库类型分层**：课时配套题库按 `lesson_id` 幂等，章节题库 / 整卷试卷按**题库名**幂等；
  已有题库跳过时会**自动回填标准化元数据**（`--no-backfill` 可关；老包缺 `subject/book` 时
  从 `source` 路径与「（新）」「北师大版」等书册名推导学科与学段）；
- **全量打包**（`build/build-sweep-packs.mjs`）：把题库里没进平台的部分
  （未匹配课时的知识点 → 章节题库；综合题/期中/期末/单元测试 → 整卷试卷）按「学科+学段」分组、
  单包 ≤3.5 万题切块，**并发 4 路**逐册生成 —— 17 个包 / 28.7 万题 / 17.9 万图；
  7 个书册因本机 Node v25 的 libuv 断言（`UV_HANDLE_CLOSING`）或打包时正在重启容器而失败，
  已改用「容器内挂 NAS 题库直接打包」补漏（`build/evo4-sweep-in-container.sh`，Node 22 无此问题），
  补成 7 个 `NN-补漏` 包；
- **批量导入**（`build/evo4-import-mounted.sh`）：题库包在宿主机解包，容器通过只读挂载
  `/import` 直接读，**不再 docker cp 大包**；按包名记账，中断可重跑；包目录只读时导入结果
  落回数据目录（`bank-import-results/`）；
- **题库体检**（`GET /banks/health`，教师/管理员）：题目总量、未标难度、答案为空、带图/无图、
  **重复题分组与题数**、**同题不同答案分组**、无指纹题数、元数据覆盖率（学科/书册/知识点/指纹）、
  题库类型分布，以及重复题明细 Top N；管理端「题库管理」新增 **题库体检** 面板与
  **按类型筛选**（课时配套 / 章节题库 / 整卷试卷）；题库列表接口支持 `kind / subject / book / keyword`；
- **多样化**：整卷试卷题库支持**一键建考试**（`POST /banks/:id/exam`，可指定课程/时长/及格线/是否发布），
  管理端题库面板新增「用这份试卷建考试」按钮；题库列表的「按类型筛选」让老师能分开管理
  「课时配套 / 章节题库 / 整卷试卷」三类库；
- 新增测试 `question-standardization.test.ts`（内容指纹 4 例）与 `bank-standardization.test.ts`
  （列表筛选、体检统计、一键建考试、越权与边界，7 例）；文档新增 `docs/bank-standardization.md`
  （标准化字段与写法归一化、体检口径、多样化维度），`docs/bank-import.md` / `docs/ops-runbook.md` 同步更新。

#### 全量导入完成 + T6 匹配把「二年级没题目」这类缺口补齐

**全量导入结果（原始题库 33.98 万题全部纳入）**

| 指标         | 数值                                                            |
| ------------ | --------------------------------------------------------------- |
| 题库总量     | **12,276 个**：课时配套 3,675 / 章节题库 7,088 / 整卷试卷 1,513 |
| 题目总量     | **366,865 道**（课时配套 105,967 / 章节 200,040 / 试卷 60,858） |
| 有题库的课时 | **3,674 / 3,768（97.5%）**（此前 2,698，71.6%）                 |
| 题图         | 去重后 8 万+ 张 / 1.5 GB（内容寻址）                            |
| 元数据覆盖   | 学科/书册/知识点/内容指纹 均 366,790 / 366,865                  |
| 体检         | 重复题分组 71,281（涉及 306,056 道）｜同题不同答案 771 组       |

**用户反馈「二年级没有题目」→ 定位到三类命名差异，新增 T6 匹配层**

- 复核发现：二年级 65 个课时里只有 30 个有配套题库，其余卡在名字对不上：
  `书海遨游-2、3、4的乘法口诀`（题库里是 `2/3/4的乘法口诀及应用` 三条）、
  `乘法的初步认识` ↔ `初步认识乘法意义`、`认识厘米和米` ↔ `厘米和米之间的进率与换算`；
- **T6 核心名匹配**（`build/build-bank-manifest.mjs`）：去数字、去通用词后比较核心名，
  并加了三道约束防止乱配 —— 核心名必须互相包含；两边都有数字时数字集合必须有交集
  （`5的乘法口诀` 不命中 `2的乘法口诀`）；「点比课时更笼统」时要求点核 ≥4 字且长度接近课时核
  （否则 `用乘法口诀求商` 会命中泛化的 `乘法口诀`）；
- **一题多点合并**：命中多条知识点时合并成一个题库并按内容去重，单题库上限 150 题
  （`MC_MAX_BANK_QUESTIONS`）；`2、3、4的乘法口诀` 因此拿到 133 题；
- **补漏模式**：打包器新增 `--skip-existing`（只打「目前没题库的课时」），
  89 个课时 / 5,151 题 / 53 MB 一个包，导入后二年级从 30 → **57 个课时有题（65 课时里）**：
  - 二年级上册 10 → 16 个题库｜二年级上册（新）12 → 18（全齐）｜下册 7 → 11｜下册（新）7 → 12；
- **导入器抗锁**：NAS 慢盘上并发/长事务会偶发 `database is locked`，给导入器加了
  「命中锁错误按 1s/2s/3s… 退避重试（5 次）」，失败的包由导入循环自动重跑；
- **剩余 65 个课时**（一年级下册（新）10、二年级下册（新）6、三年级下册（新）6 …）
  导出为 `build/unmatched-lessons-v2.csv`，每个课时附 3 条建议知识点与相似度，供人工确认映射；
- 线上验收（接口层，`build/evo4-verify-bank-full.mjs`）：题库类型筛选、题库体检、
  整卷试卷一键建考试（建 39 题考试 → 校验 → 删除自检数据）、按书册筛题与题目元数据抽查全部通过。

#### 题目展示修复 + 去重 / 难度配额组卷 / 知识点聚合（标准化与多样化继续推进）

用户反馈：「有些题目带图片，图片就是一个公式或者一个数字（比如几分之几），图片之后题干就被强制换行」。

- **根因**：`RichText` 把题图一律按块级元素渲染（`display: block`），而题库里图片几乎都单独占一行
  （实测 **12.8 万道** 题干是「文字\n\n![](图)」），其中大量其实是公式碎片 → 句子被硬拆断；
- **修法**：切分时把图片前后的换行**收成一个空格**，渲染时按图片真实像素分两类 ——
  高度 >200px 或宽度 >480px 当「整幅图」（居中块级），其余（分数、单个数字、小符号）**留在文字行内**
  （`inline-block` + `vertical-align: middle`）；切分逻辑抽成 `apps/web/src/utils/richText.ts` 并补 6 个单测；
- 线上验收（课时 58，22 张题图）：小图 21 张全部 `inline-block`、图片前文字以空格结尾（不再是换行），
  大图 1 张按整幅图居中，**检查通过**（`build/evo4-verify-rich-text.mjs`）；
- **题库内去重**（`POST /banks/:id/dedupe`，默认 dry-run 预览）：同一题库里「题干 + 选项」指纹相同
  且**答案一致**的题只保留一条；同题干但答案不同的组**不自动删**（属于数据质量问题，由体检单独列出）。
  管理端题库面板新增「清理重复题」按钮（先预览再执行）；
- **难度配额组卷**：`POST /exams/:id/questions/random` 支持 `difficultyQuota: {easy,medium,hard}`，
  可与题型配额同时使用，题量不足时返回 `shortfall` 如实报缺口；管理端组卷面板新增「按难度配额」一行；
- **跨题库按知识点/书册/难度找题**：`GET /questions/search`（含知识点聚合统计：每个知识点多少题、
  难度分布、来自几个题库），为「按知识点聚合浏览 / 组卷」打底；
- **体检性能（真机实测的真问题）**：库到 590MB / 36.6 万题后，`SELECT COUNT(*)` 在 NAS 机械盘上要 **24 秒**，
  体检原来的 10 条独立聚合（含三列 `LIKE` 全表扫描）会直接超时。修法：
  迁移 `0009` 增加**预计算列 `questions.has_image`**（导入器写入、`ops/scripts/backfill-has-image.mjs` 回填老数据），
  体检合并成 2 条 SQL（1 次全表聚合 + 1 次指纹分组）、结果**缓存 5 分钟**（`?refresh=1` 强制重算），
  并在连接层加 `temp_store=MEMORY` / `cache_size=64MB` / `mmap_size=256MB`；
- 测试：`bank-standardization.test.ts` 扩到 11 例（去重预览与执行、冲突组不删、跨库检索、难度配额与缺口、越权），
  新增 `apps/web/test/richText.test.ts` 6 例（换行收口、公式与图片混排、危险地址、图片大小判定），
  合计 **234 项测试**、E2E **9/9**。

#### 「同题不同答案」核对台账（771 组全部可处理）+ 修掉指纹假阳性

用户要求：「771 组『同题不同答案』，都要」——不是只给一个数字，而是能一组组核对完。

- **为什么不能自动处理**：组内题目的题干 + 选项完全相同（同一内容指纹），答案却不一致，
  说明题库里有数据质量问题；自动删会丢题、自动「取多数」在票数相同时是瞎猜，所以做成**人工核对工作流**；
- **物化台账**（迁移 `0010_question_conflicts.sql`）：全库扫描（36.6 万题按指纹分组）很贵，
  不能每次翻页都扫，因此把扫描结果落到 `question_conflicts`（状态 `pending/resolved/ignored`、
  选定答案、题干样例、组内题量、复核人、时间）；
- **台账保鲜**（迁移 `0011_question_conflict_meta.sql`）：记下上次扫描的**题目 id 水位 + 时间**，
  `staleness()` 判定 `never / empty / grew / ttl / fresh`；
- **状态语义**：`resolved` 记录**保留为核对历史**（不会被下次扫描冲掉）；已核对过的组又被改回冲突会**打回 pending**
  重新提示；`ignored` 表示「答案不同是合理的」，题目保持原样且不再提示；
- **API**：`GET /question-conflicts`、`GET /question-conflicts/:hash`、
  `POST /question-conflicts/:hash/resolve|ignore|reopen`、`POST /question-conflicts/sync`、
  `POST /question-conflicts/resolve-majority`（默认只预演，`dryRun=0` 落库，**票数并列的组跳过不猜**）；
  写操作进教师/管理员路由表（`TEACHER_ROUTES`），核对动作全部写审计日志；
- **管理端**：新增「冲突题核对」页（侧边栏 🔍，路由 `/admin/question-conflicts`）：
  四个页签 + 逐组核对弹窗（点答案即选定、整组统一）、忽略/恢复、按多数答案批量处理；
  题库体检里的「同题不同答案」可直接点「去核对 →」跳转；
- **真机性能（本轮最大的教训，真数据说话）**：
  - 全库分组扫描在优化前**实测冷缓存 50 秒、容器刚重启后第一次 615 秒**、热缓存 1.8 秒；
    这台 NAS 的顺序写 26MB/s，但**顺序读只有 ~1.9MB/s**（`VACUUM` 600MB 要 386 秒）；
  - `node:sqlite` 是**同步** API：扫描期间整个事件循环被占住，健康检查请求全部排队
    （日志里能看到扫描结束后一秒内涌入十几个 healthz）——放在列表接口隐式触发，
    **打开页面就能把整站卡死**。因此改为：`GET /question-conflicts` 从不扫库，只报告 `stale/reason/ageMs`，
    界面显示横幅提示；扫描只由「重新扫描全库」按钮（返回 `ms.scan/cleanup/write/meta/total` 分段耗时）或运维脚本触发；
  - 扫描成本压到：迁移 `0012` 加**覆盖索引** `(content_hash, answer)`
    （`EXPLAIN QUERY PLAN` = `SCAN questions USING COVERING INDEX idx_questions_hash_answer`）、
    迁移 `0013` 删掉被它取代的冗余索引、`HAVING COUNT(DISTINCT answer) > 1` 换成等价的 `MIN(answer) <> MAX(answer)`；
    真机结果：**清空文件缓存后整次扫描 1.1 秒**（扫描本身 129ms），热缓存 0.3 秒 —— 615 秒 → 1.1 秒；
- **顺带修掉指纹的假阳性（决定「771」这个数字是否可信）**：早期指纹把图片标记整段删掉，
  导致「计算 ![图A]」和「计算 ![图B]」这两道**不同的题**并成一组 ——
  真机实测 771 组里 **555 组题干带图片**，最大的「一组」有 **280 道题、41 种答案**。
  题库图片是内容寻址的（`/api/v1/question-media/<sha1>`），同图必然同址，所以改为**图片按地址参与指纹**。
  修正后真机结果：**207 组**冲突（627 组假阳性被拆掉、62 组真冲突被认出来）、涉及 **1,201 道题**、
  最大组 18 题、单组最多 2 种答案（少数 3–5 种）；老数据用
  `ops/scripts/backfill-question-meta.mjs --only rehash` 全量重算（真机 36.6 万题 **572 秒**）；
- **顺手补的两个坑**：
  - **接口新增的题目以前没有指纹**（只有导入器写 `content_hash`）→ 管理端手工加的题在查重/冲突体检里
    完全看不见。现在 `BankService` 在新增/编辑/导入时统一写指纹与 `has_image`，
    并加回归测试（用接口造一组冲突题必须能被扫出来）；
  - **批量写脚本在 NAS 上会 `database is locked`**（一次批次提交超过默认 5 秒 `busy_timeout`）→
    仓储层的回填/重算加**退避重试**，脚本把 `busy_timeout` 放宽到 2 分钟，
    并把「大批量重算必须停服独占执行 + 别用会被掐断的 SSH 会话跑长任务」写进 `docs/ops-runbook.md`；
- **体检（题库体检）的冷启动也顺手治了**：查「体检为什么卡」时发现，
  优化前的体检在冷缓存下要 **11–14 分钟**（真机实测）——根因是几条**没有索引可用的全表扫描**：
  `SUM(CASE WHEN col='' …)` 一次扫全库、`col <> ''` 覆盖率统计四次扫全库、
  `duplicateGroups` 的 `MIN(stem)` 把全部题干回表读出来。修法：
  迁移 `0014`/`0015` 给「空值列」建**部分索引**（各只存几十行）+ 覆盖率改成 `总数 − 空值数`、
  `duplicateGroups` 改成先聚合后取样例题干、`build/verify-health-plan.mjs` 用 `EXPLAIN QUERY PLAN`
  把这些查询钉死（任何一条退回全表扫描就报错）。真机结果（全新进程 + 清空文件缓存）：
  **体检 36.6 秒 → 热缓存 0.24 秒**，冲突题重扫 **0.3 秒**；
- **真机验收（证据）**：`build/evo4-verify-conflict-review.mjs`（接口全链路：不隐式扫库、台账内容、
  分段耗时、造一组冲突题→核对→整组统一→历史保留→清理、多数答案预演、401/403）**全部通过**；
  `build/evo4-verify-conflict-ui.mjs`（Playwright 打开真机页面：侧边栏入口、页签数量与接口一致、
  列表与答案分布、核对弹窗 18 行题、点答案即选定、页签切换、控制台无错误）**全部通过**；
- 测试：新增 `apps/api/test/question-conflict.test.ts` **14 例**（扫描口径、不隐式扫库与过期判定、分页与答案分布、
  整组统一、resolved 保留与回退打回、忽略与恢复、多数处理预演/落库/并列跳过、教师与学生越权、401/400/404、
  接口新增题目参与体检），`question-standardization.test.ts` 的图片指纹断言按新口径重写，
  合计 **249 项测试**；E2E 增至 **10 例**（新增「冲突题核对」全链路）。

#### 题目难度划分：内容特征先验 + 作答校准 + 人工优先（回应「有难度下拉框但题目难度没被划分」）

用户反馈：「题库没有对题目进行难度划分，尽管有这个下拉列表。划分方式可以采用当今主流的方式」。

**先查清了两个事实**

- 难度其实有值，但**不可信**：`difficulty` 是采集源「难度值」字段直接映射的，真机 36.7 万题里
  `medium` 占 **66%**、`easy` 29%、`hard` 4.8%；跨学段自相矛盾（小学 `hard` **16,347** 道、高中只有 **95** 道）；
  3,884 个题库里所有题难度**完全相同**；
- 更要命的是**老师根本改不了**：题目接口的校验 schema 漏了 `difficulty` 字段又开了 `removeAdditional`，
  界面提交的难度被静默丢掉 —— 这就是「有下拉框却始终没划分」的直接原因。

**按主流做法重做（`docs/difficulty.md`）**

- **内容特征先验**（`apps/api/src/domain/difficulty.ts`，纯函数可解释）：学段/年级基准、题型、
  算式与公式复杂度（运算符/等号/分数式/根式/乘方/绝对值/多位数字/括号嵌套）、小问数、题干阅读量、
  看图、空位数、高阶认知动词（证明/分类讨论/方案设计/规律探究/存在性/最值/实际应用）、
  来源卷型（升学模拟/期末/综合/单元/基础随堂）、题库类型、知识点难易后缀，旧标注只作弱特征；
- **分位数分档**：三档 `easy/medium/hard` 按 p30/p80、五级 1–5★ 按 p20/p40/p60/p80，
  阈值存 `settings.difficulty_cuts` 全库共用（不会出现「界面 4★、库里 easy」）；
  真实数据抽样 1,000 题实测结构 **基础 29.7% / 中档 50.4% / 较难 20.1%**，
  两端样例合理（最易：三年级「小明跑 100 米要用 16（ ）」17 分；最难：数轴+绝对值综合、多参数多项式 97–100 分）；
- **作答数据校准**：Beta 先验收缩 `p=(correct+1)/(total+2)`、`w=n/(n+k)`（k=20），
  数据取随堂练习与考试的 `answers` JSON，简答题（不自动判分）不作为证据，样本 <5 次不动；
- **人工标注优先**：老师选的三档记 `difficulty_source='manual'`，重算默认**跳过**人工与已校准的题；
- 迁移 `0016`：`difficulty_score`（0–100）、`difficulty_source`（auto/calibrated/manual）、
  `difficulty_n` / `difficulty_p` / `difficulty_at` + 两个索引；
- 接口：`GET /questions/difficulty`（现状）、`GET /questions/difficulty/preview`（**预览不写库**）、
  `POST /questions/difficulty/apply`、`POST /questions/difficulty/calibrate`；写操作进教师路由表；
  题库体检返回里新增难度结构（三档/五级/来源/未评估/直方图）；
- 管理端：题目列表难度列改为**星级 + 分数 + 来源徽章**（模型/校准/人工，新的 `DifficultyBadge` 组件）；
  题目编辑里新增难度下拉（「自动判定」为默认，手选即人工标注）；题库体检面板新增「难度划分」块 +
  「重算难度」（先预览：预测分布、阈值、最容易/最难样例题，再确认）与「按作答校准」；
- 运维脚本 `ops/scripts/recompute-difficulty.mjs`（`--dry-run/--bank/--force-all/--calibrate`，
  分批 + 退避重试 + 关 `wal_autocheckpoint` + 收尾 checkpoint）；
- 测试：新增 `difficulty.test.ts` 12 例（特征序、题型序、公式复杂度、高阶目标、看图/多空、
  分位数分档、小样本回退、校准收缩）与 `difficulty-api.test.ts` 8 例（预览不写库、应用写库、
  **人工标注不被覆盖**、按题库范围、校准门槛与收敛、简答题不参与、越权 403/401），
  E2E 增至 **11 例**（难度重算全链路 + 人工标注优先），合计 **269 项测试**。

#### 题库按「课程 → 章节 → 小节」分层筛选 + 组卷工作台重做（对标智学网）

用户反馈：「题库筛选做得不好，题目不是绑定课程嘛，应该按课程 → 章节 → 小节分；组卷功能不得行，学一下智学网」。

**先查清了筛选难用的根因**

- 课程在真机上就是**教材册次**（「小学数学·二年级上册（新）」「高中数学·新必修1」，共 53 门），
  课时带 `group_name` 章节，本来天然是三层结构；
- 但题库只有两种归属线索：课时配套题库走 `lesson_id`（3,674 个），
  而**章节题库 + 整卷试卷（7,089 + 1,514 = 8,603 个）根本没有 `lesson_id`**，
  只有 subject/book/point 元数据 —— 于是「按课时筛」筛不出它们，管理端只能平铺一大坨题库。

**筛选（题库管理）**

- 迁移 `0017`：`banks.course_id` + `POST /banks/rebind-courses` 一键回填 ——
  课时题库按 lesson → course 推导，章节/整卷按**册次匹配**（课程名 `·` 之后的册次 vs `banks.book`，
  含写法归一化：必修一 = 新必修1 = 必修第二册、选择性必修一 = 选择性必修1）；
  真机结果：**10,938 / 12,278 个题库归属到课程**（课时推导 3,674 + 册次匹配 7,264）；
- `GET /banks/catalog`：课程列表（含题库数/题量）→ `?courseId=` 返回「章节（课时分组）→ 小节 → 题库」，
  章节题库/整卷试卷按题库名第二段归章，**不再因为不挂课时而消失**；
- 管理端左栏改成**目录树**（课程 → 章节 → 小节 → 题库 + 未归属课程按册次分组），
  **删掉**原来的「按课时筛选」平铺下拉与独立学科/书册下拉（被树取代），保留题库类型/题型/难度等筛选；
- 剩下 1,339 个题库（高中选修系列、中考/小升初/考点梳理这类复习册）确实没有对应课程，
  在「未归属课程」里**按册次分组导航**，并且每个题库可以下拉**手工挂到课程**（`PUT /banks/:id { courseId }`）。

**组卷（考试管理）对标智学网的「挑题 + 试题篮」工作流**

- 迁移 `0018`：`exam_questions.score / section`、`exams.structure / difficulty_target / total_score`；
- 左栏**挑题**：`GET /exams/:id/pool` 支持课程/全库范围 + 题型 + 难度档 + 知识点 + 章节 + 题干关键字 +
  由易到难排序 + 分页，自动排除已入卷题目；课程范围同时兼容「已归属课程」与「挂在该课程课时下」的题库；
- 中栏**试卷结构**：按题型自动分大题（**一、单选题（每题 3 分）** 中文序号，真卷习惯）、
  逐题改分值、上下移动、**换一题**（`POST …/replace`：同题型 + 同难度 + 尽量同知识点，并回报匹配条件）、
  移出、清空，一键保存大题与分值（`PUT /exams/:id/structure`，按题型批量刷分值）；
- 右栏**试题篮**：题数/合计分值/预估用时、题型分布、**难度配比 目标 vs 实际**（进度条 + 目标刻度）、
  **双向细目表**（知识点 × 题型 × 难度）、缺口提示、**一键智能组卷**（题型配额 + 难度配比）；
- **智能组卷** `POST /exams/:id/compose`：题型内按难度配比分配名额，难度判定三级回退
  （`difficulty_score` 区间 → 旧 `difficulty` 三档 → 忽略难度），保证难度模型还没跑过时也能组卷；
  题量不足**如实返回缺口**（不重复用题、不硬凑）；
- **判分按分值**：设了分值按分值累加，否则退回「对几题」折算（老试卷行为不变），`pass_score` 仍是百分比；
- 测试：新增 `apps/api/test/bank-catalog.test.ts` 10 例（册次归一化、归属回填幂等、目录树、按课程筛选、越权）
  与 `tests/e2e/exam-compose.spec.ts`（挑题→加入→大题分值→智能组卷→换一题全链路），
  合计 **279 项测试**、E2E **12 例**。

#### 组卷可看题 + 试卷打印（A4 / A3 · 含答案 · 答题卡 · 密封线）

用户反馈：「不能查看组卷题目，这就…」「还没有打印功能，要求组卷支持 A3 或者 A4 打印」。

- **看题**：卷内每道题与挑题区每道题都加了「看题」→ 弹窗显示完整题面、选项、答案与解析
  （答案可一键隐藏）；顺带修掉一个真 bug：`ExamAdminView` **漏了 `import RichText`**，
  导致组卷工作台里的题干一直渲染成空的自定义元素（测验只断言了元素类型没断言内容，所以之前没拦住，
  现在 E2E 断言「题面文字长度 > 3」）；
- **预览整卷**：与打印同一套版式的预览弹窗（含答案/答题卡/密封线可即时切换），所见即所印；
- **打印 / 导出 PDF**：`GET /exams/:id/paper.html`（教师/管理员）在**服务端**渲染可打印试卷：
  - 纸张与方向写进 `@page`：`size: A4|A3`、`portrait|landscape`，浏览器「另存为 PDF」按它出纸；
  - **公式用 KaTeX 服务端渲染**（题库里大量 `$...$`），并**自托管 KaTeX 样式与字体**
    （`/paper-assets/katex.min.css`、`/paper-assets/fonts/:file`），局域网/离线打印不会掉字体；
  - 版式对齐真卷：试卷头（学校/标题/满分/时间/小题数）→ 考生信息栏 → 大题
    「一、单选题（本大题共 10 小题，每小题 3 分，共 30 分）」→ **题号跨大题连续** →
    选择题选项横排、填空题作答横线、解答题留白框、判断题作答括号；
  - 可选：**双栏**（A3/横排常用）、**含答案与解析**（教师卷）、**答题卡**（独立一页，含涂卡格与主观题作答区）、
    **左侧密封线**、每题分值标注、`print=1` 自动弹打印对话框；
- 管理端：试卷结构工具栏加「预览整卷」「打印 / 导出 PDF」，打印弹窗里选纸张/方向/分栏/含答案/答题卡/密封线；
- 新增 `docs/paper-print.md`（版式、参数、验收方式）；
- 测试：新增 `apps/api/test/paper-print.test.ts` 6 例（A4/A3 的 `@page`、题号连续、每小题分值、
  KaTeX 渲染与图片、答案/答题卡/密封线开关、字体自托管与路径穿越、权限），E2E 组卷用例扩展到
  「看题 → 开答案/关答案 → 打印选项 → 整卷预览（iframe 里校验标题/大题/公式）」，
  合计 **286 项测试**、E2E **12 例**；
- **真机验收（含真出 PDF）**：`build/evo4-verify-paper-print.mjs` 在 EVO4 上跑通 ——
  A4 卷 76 个 KaTeX 公式、**导出 PDF 243KB 且 MediaBox = 8.26×11.69 英寸（A4）**；
  A3 横版双栏 + 答案 + 答题卡 + 密封线 438 个公式、**导出 PDF 780KB 且 MediaBox = 16.54×11.69 英寸（A3 横向）**，
  KaTeX 字体在打印环境已加载（`document.fonts.check` 为 true）。

#### 修：智能组卷跨课程抽题 + 预览/打印入口藏得太深

用户反馈：「智能组卷怎么还能够组卷到别的课程的题目」「挑题预览和组卷预览功能在哪里我没有看到」。

- **跨课程抽题是真 bug**：`autoCompose` 里算了 `const courseId = input.courseId ?? exam.course_id` 之后
  **没有用它**（还留了一句 `void courseId`），真正传进挑题函数的是 `input.courseId` ——
  前端不传时它是 `undefined`，而挑题函数里 `undefined` 表示「不限课程」，于是智能组卷把**别门课的题**也抽了进来。
  本地测试只有一个课程，所以之前没拦住；
  - 修法：新增显式 `scope`（`course` 默认 / `all` 才跨课程），组卷范围 = `input.courseId ?? 考试所属课程`，
    并把实际范围回执在响应里（`scope: { mode, courseId }`），前端在「智能组卷」里显示当前范围；
  - 管理端「智能组卷」的范围与左栏「挑题范围」联动：选「本课程」就只抽本课程，切「全库所有题」才跨课程；
  - 新增回归测试 `apps/api/test/exam-compose-scope.test.ts`（**两门课程、题库集合互不相交**：
    不传 courseId 只抽本课程、`scope=all` 才放开、显式指定另一门课只抽那门课、挑题接口同理）；
  - 真机复验 `build/evo4-verify-compose-scope.mjs`：课程 A（371 个题库）与课程 B（283 个题库）交集为 0，
    默认组卷 13 道**跨课程泄漏 0 个题库**，`scope=all` 时范围回执正确；临时考试用完即删。
- **预览/打印入口太深**：原来只在「组卷」页中栏标题栏里，要先选课程 → 选考试 → 进组卷页才看得到。
  现在考试**列表每行**直接有「预览试卷」「打印」（新窗口打开可打印试卷页，打印会自动弹对话框），
  组卷页标题栏也加了「打印 / 导出 PDF」；工作台顶部加了一行使用提示
  （左栏挑题含逐题「看题」、中栏排卷含「预览整卷」「打印」、右栏试题篮与一键组卷），
  「智能组卷」区明确标出当前抽题范围；
  - 真机 UI 复验：列表行按钮存在、点「预览试卷」真的打开可打印试卷页、工作台提示与范围提示在位。

#### 修：题库页首屏卡死（`/lessons` 102 秒 + 每库一次 COUNT）+ 难度目标输入框只能看到一位数

用户反馈：「难度匹配基础目标 % 这一行变动的数字他只能看到一位数」。

- **难度目标输入框只能看到 1 位数**：右栏试题篮只有 ~280px 宽，三个「目标 %」输入框套着
  `.mc-input{width:100%}` 又默认可收缩（`flex-shrink:1`），每个被压到 ~60px —— 输入 `35` 只看得到 `3`。
  修法：输入框改 `flex: 0 0 auto; width/min-width: 76px; text-align:center`，三档改成**一行一个竖排**，
  并加 4 个配比预设（30/50/20、40/40/20、50/30/20、20/50/30）一键套用；
  E2E 新增断言：输入框 `clientWidth ≥ 70` 且 `scrollWidth ≤ clientWidth + 1`、值为 `'35'` 时完整可见。
- **题库管理页打开即卡死（真机实测 100 秒级）**，两个原因叠加：
  1. 前端在拉「课时」下拉时调了 `GET /api/v1/lessons` **全量**（36.7 万题的真实库上实测 **102 秒**），
     而该下拉在树形筛选改造后就已废弃 —— 直接删掉这次调用，课时改从 `GET /banks/catalog` 取；
  2. `GET /banks` 对**每个题库**做一次 `COUNT(*)` 子查询。迁移 `0019_bank_question_count.sql`
     新增 `banks.question_count`，由题目增删改（`create/update/delete/deleteMany`）**同步维护**，
     并做一次性回填；另加 `POST /banks/fix-question-counts` 兜底修数（真机执行后
     「题量与题目数不一致的题库」= **0**）。查询从此只扫小小的 banks 表，不再触 questions 表。
- **题库列表分页**：`GET /banks` 支持 `offset`，`limit` 默认 300，响应改为 `{ banks, total }`；
  前端按 300 条一页，翻页只请求增量（原来一次全量拉 1.2 万条）。
- **真机实测（EVO4，633MB / 36.7 万题）**：`GET /banks?limit=300` **热缓存 3–5 ms**
  （修复前同接口冷启动 100 秒级）、冷缓存 1.9–14 s；`GET /banks/catalog` 热 11 ms / 冷 3.4 s；
  `GET /banks/catalog?courseId=42` 4.7 ms。冷缓存数字波动大，来源是同机在跑的
  4GB Windows 虚拟机（qemu）与 NAS 磁盘争用，不是查询本身 —— 见下方「冷盘首触成本」说明。
- **冷盘首触成本（如实记录）**：把 `vm.drop_caches` 清空后用同一接口连打两次，
  `banks/health` 第 1 次 **66 s**、第 2 次 **1.6 ms**；`banks?limit=300` 第 1 次 1.9 s、第 2 次 4.9 ms。
  即体检接口的冷成本来自它要扫 5 个覆盖 36.7 万题的偏索引（NAS 机械盘约 1.9 MB/s），
  属于磁盘 I/O 而非查询写法；已写入 `docs/ops-runbook.md`（建议加 SSD 缓存或减少冷启动频率）。
  连接级调优（`cache_size = 64MB`、`mmap_size = 256MB`、`temp_store = MEMORY`）已确认在部署产物里生效。

- **验收脚本自己的 3 处误报也一起修了**（否则会把假失败当结论）：
  1. `/banks` 返回改成 `{ banks, total }` 分页后，`build/evo4-verify-filter-compose.mjs` 仍在比「第一页长度」→
     改成比 `total` 并断言单页 ≤ 300；「挂载后出现在列表里」改成「总数 +1 且能被关键字搜到」
     （这门课有几千个题库，刚挂上去的不会在第 1 页）；
  2. `build/evo4-verify-paper-print.mjs` 只挑「第一场有题的考试」，真机上挑到的是纯文本的 Java 演示卷，
     「公式已渲染成 KaTeX」必然失败 → 改成按「题面含公式」选卷，找不到就在题库最多的课程临时造一场、
     跑完删掉；
  3. `build/evo4-verify-filter-compose-ui.mjs` 点完「组卷」只等 1 秒就断言（慢盘上组卷页要几十秒），
     且用 Playwright 的 `popup` 事件抓新窗口 —— 而前端用的是 `window.open(..., 'noopener')`，
     `noopener` 切断 opener 关系后**不会**触发 `popup` → 改成等 `.compose__pick` 出现（默认 180 秒，
     `MC_UI_TIMEOUT` 可调）+ 从 context 级 `page` 事件抓新标签页；课程选择也改成先用接口筛出
     「有题库且有考试」的课程、并按「本课程还可挑的题数」从多到少试，不再逐项瞎试
     （判题池要带 `courseId` + `excludeInExam=1`，少了这两个参数问出来的就是全库 36 万题，
     判断会失真 —— java 演示课总共 3 道题且全在卷内，工作台里本来就该是空的）。

- **修：进组卷工作台时左栏「挑题」没有加载**（真机复现）：从考试列表点「组卷」进来后，
  左栏显示「0 题可选」、下面一条题也没有，必须手点一次「查询」（或改一次筛选）才出题。
  原因是面板加载函数在 `paper` 页签下只调了 `loadPaper()`、**从来没调 `loadPool()`**，
  题池只在「查询」按钮与筛选变化时加载。修法：进工作台时 `Promise.all([loadPaper(), loadPool()])`，
  换考试时顺带清掉上一场的题池（`pool.value = null`）；
  回归守卫：E2E 与真机验收都加「进工作台左栏就已经有题（`N 题可选` 不为 0）」的断言。

- **修：慢盘上切课程会被「迟到的旧响应」顶回去**（真机复现，与上一条是同一个现场的两个原因）：
  在 NAS 上打开考试管理页后马上切课程，**默认课程（java）的考试列表响应晚到**，把刚切到的课程覆盖掉 ——
  界面跳回 java 的考试，左栏题池也跟着变成那门课的（java 演示课总共 3 道题且全在卷内 → 看起来就是
  「挑题里一道题都没有」）。排查看的是真实网络记录：`exams/5/pool?courseId=42`（切到的新课程）之后
  又冒出一条 `exams/16/pool?courseId=7`（旧课程的迟到响应）。
  修法：`loadExams / loadPaper / loadPool` 都加「请求序号 + 目标 id」双重校验，迟到的响应直接丢弃，
  加载态也只由最新一次请求收尾。真机复验：进工作台后**最后发出的挑题请求就是当前考试（#5）**，
  左栏 `11783 题可选`、20 张题卡，**无需手点「查询」**。
  （这个竞态是慢盘特有的时序问题，E2E 很难稳定复现，所以它靠真机网络记录定位与验证，没有自动化用例。）

#### 修：答案是「裸 LaTeX」显示成源码 + 19,507 道题的解析本身就是一张图

用户反馈：「冲突题核对，那边答案全是 md 的格式」「我发现有解析全是图片（图片里面是文字）」。

**问题 1：答案是裸 LaTeX，界面直接插值成了源码**

- 实测：待核对的 1,201 道题里 **458 道（38%）** 答案是**不带 `$` 的裸 LaTeX**
  （`\frac{3}{9}|\frac{1}{3}；4`、`\sqrt{2}-4|-4+\sqrt{2}`），而界面是 `{{ a.answer }}` 直接插值 →
  老师看到的就是 `\frac{3}{9}` 这种源码。除冲突页外，刷题、错题本、成绩复盘、管理端「看题」弹窗
  的「参考答案」也是同一个写法。
- 修法：
  - 新增 `apps/web/src/utils/answer.ts`：判定「像不像裸 LaTeX」（用**命令白名单**，避免把
    `C:\Users\test` 这种路径当公式）、按 `|` 拆「同一个空的多种写法」（`|1-\sqrt{2}|` 绝对值答案不拆）、
    按 `；` 拆填空题的多个空（只有填空题拆，简答题里的分号属于正文）；
  - 新增 `apps/web/src/components/AnswerText.vue`：答案渲染成公式、多写法之间显示「或」、多空自动标序号。
    **只影响展示**：判分、写库、`choice` 取值一律仍用原始字符串；
  - 冲突题核对（列表徽章 / 核对弹窗表格 / 答案按钮 / 多数答案预览 / 已核对记录）、刷题、错题本、
    成绩复盘、管理端看题弹窗全部换用它；冲突详情接口补返回 `type`（填空题才按 `；` 分空）；
  - 单测 `apps/web/test/answer.test.ts` 12 例；E2E 增加「裸 LaTeX 答案必须渲染成公式、
    页面上不得残留 `\frac`」的断言。

**问题 2：19,507 道题的解析本身就是一张（文字）图**

- 实测：全库 366,867 题中 167,093 题解析含图，其中 **19,507 题（5.3%）解析除了图片一个字都没有**
  —— 图片就是解析文字的截图（原始数据如此）。
- 影响：按关键字搜解析搜不到、文字复制不出来、想补文字也无从下手；而且行内渲染把图片压在
  `max-height: 56px`，843×248 的解析图只剩约 190px 宽，等于看不清。
- 修法：
  - 迁移 `0020`：新增预计算列 `questions.analysis_media_only` + 部分索引；写库时用
    `hasMediaOnlyAnalysis()` 算好（口径含 11 道解析指向外部图床的题），历史数据用
    `ops/scripts/backfill-question-meta.mjs --only analysis-media` 回填（真机 **19,507 道 / 4.7 秒**）；
  - 题库体检新增「解析只有图片」指标，点「筛出来看 →」把左侧题目列表按该条件过滤
    （`GET /banks/:id/questions?mediaOnlyAnalysis=1`），列表页也有「只看『解析只有图片』」勾选框；
  - 行内模式下的整幅图不再压到 56px（真机实测渲染高 **204px**）。
- **没做（要不要做请定）**：把图片 OCR 成文字。真机上用 tesseract + chi_sim 实测了 5 张真实解析图：
  中文正文大致可读但错字不少（【分析】→【分计】/【分机】、【详解】→【详钙】），
  **公式基本会坏**（`-0.0002024= -2.02x 10` 丢指数、分式糊掉），单张约 20–30 秒（NAS CPU），
  1.95 万张要跑很久。结论：图片先保持原样（它才是准确的），让老师能找出来、能编辑；
  OCR 最多只能当「搜索用的粗文本」，不能当解析正文。

- **又一处验收脚本被自己的分页改动坑到**：`build/evo4-verify-compose-scope.mjs` 用
  `GET /banks?courseId=A` 取课程 A 的题库集合，但那是分页接口（`limit` 默认 300），
  课程 A 有 371 个题库 → 集合缺了 71 个，挑题恰好抽到第 300 名之后的题库时就被误报成
  「跨课程泄漏 1 个」（单独跑复现不了，因为它每次抽到的题库不同）。改成翻页取全后集合
  371 个、判定通过；顺带把判定口径写成挑题接口那套（题库绑 A、或题库课时属于 A、或题目课时属于 A），
  命中「课时归属的老数据」时打印原因而不是直接判失败。

#### 组卷界面重构：三栏工作台 → 三步向导（独立页面）

**为什么改**：老师反馈"组卷界面设计有点反人类"。实测确认的问题：① 「组卷」一个词指三种东西
（顶部标签 / 步骤条第 3 步 / 右栏「智能组卷」）；② 步骤条是装饰性的，点了不能跳；
③ 右栏叫「试题篮」装的却是统计 + 配比 + 两种互斥组卷方式；④ 要同时理解三套模型（题池 / 试卷 / 组卷策略）；
⑤ 挑题区只有 396px，题干被挤没，且**不支持按章节/知识点选、不支持全选**；
⑥ 列表页 + 三栏各自内滚 = 四层滚动，底部内容看不到。

**现在**：`/admin/exams/:id/compose` 独立页面向导，一步只做一件事，**只有一个滚动区**。

- **第 1 步 定范围**：册次 → 章节 → 知识点三层树（带题量计数、可多选、知识点按需加载 + 可搜索），
  配合题型/难度；右侧可填题型配额 + 难度配比一键配题，或走「双向细目表组卷」；
- **第 2 步 挑题**：全宽选题表格（勾选 / 题干可展开 / 题型 / 难度 / 知识点 / 来源 / 看题换题），
  顶部筛选改完即生效（**不用再点"查询"**），支持**全选本页**与**全选筛选结果 N 题**，
  底部常驻操作条「加入试卷（N）」；
- **第 3 步 排卷导出**：试卷每行改成**两行布局**（题干独占一行 + 操作行，按钮带文字不再只放符号），
  大题骨架（可按题型自动生成）、分值、上移/下移/移出、难度分布校验（目标竖线 + 超差标红）、
  预览整卷 / 打印导出 PDF。

**后端为此新增的能力**（`apps/api/test/exam-facets.test.ts` 10 项）

- 多选筛选：册次/章节/知识点/题型/难度都是**精确 IN 查询**（不是 LIKE 子串 —— 真机有 683 个章节、
  5380 个知识点，子串匹配会串章节）；兼容重复参数与逗号分隔两种传法；
- `GET /exams/:id/facets`：册次→章节树 + 题型/难度/题库计数，**计数跟随筛选变化**；
- `GET /exams/:id/points`：知识点按章节懒加载 / 按关键字搜索；
- `POST /exams/:id/questions` 支持 `{ filters }`：**按当前筛选在服务端整批加入**（"全选筛选结果"），
  不必把上千个 id 传给前端再传回来；重复加入不会重复计；
- 前端 `api` 支持数组型查询参数（序列化成重复参数）。

**真机跑通时抓到的 4 个真 bug**

1. **题池串课**：`pool` 只认显式 courseId（facets/points 会自动取考试所属课程），
   前端忘传时退化成**全库查询**，组卷会把别门课的题混进来 → 现在默认落到本考试课程，
   跨课程必须显式 `scope=all`；对应测试的旧契约断言一并改成新契约并写明原因；
2. **"未标注"节点选了没题**：树里把空册次/章节显示成「（未标注章节）」，
   勾选后拿这个**展示标签**去 IN 查询 → 一道都配不到 → 改为哨兵值 `__none__`，
   后端翻成 `(列 IS NULL OR 列 = '')`，展示与过滤职责分离；
3. **树计数与题池不一致**：树显示"这章 4 题"、表格只列 2 题（另 2 题已在试卷里）→
   facets/points 也支持 `excludeInExam`，与题池同口径；
4. **页面标题一直"加载中…"**：`GET /exams/:id` 返回的是 `{ exam }` 包装，我当成本体用了 →
   时长/及格线也是空的；E2E 断言已收紧到真实考试名与「45 分钟」。

**空范围的可操作引导**：真机上考试所属课程常常**一道题都没绑**（题目只归到题库、没归到课程，
与此前发现的 1339 个未归属题库同源）。这时不再只显示"没有题目"，而是写明原因并给
「改成『全库所有题』」一键切换。

**验证**：prettier / eslint（0 error）/ typecheck 干净，**437 passed + 1 skipped（40 文件）**，
**E2E 31/31**（新增组卷向导 2 条：完整三步流程 + 章节精确过滤回归；旧的页内工作台用例已替换）；
真机截图自检 `build/ui-audit-wizard/`（范围树 / 空范围引导 / 第 2 步 50 行选题 / 勾选态 / 第 3 步 31 题排卷），
控制台无错误。

**收尾（同一目标第二轮）**

- **删掉旧的页内工作台**：`ExamAdminView.vue` 从 2525 行降到 800 行（模板 −475、脚本 −333，
  另按"仍被引用的 class"过滤掉 52 条 `.compose*/.basket*` 死样式）；考试页现在只剩
  「课程 → 考试列表 → 选中后成绩单」+「组卷 / 预览 / 打印 / 发布 / 删除」，不再有四层滚动。
  清理过程中一度留下一个多余的 `</div>`，导致 vue-tsc 报"弹窗组件未使用 / scores 可能为 null"
  这种**看起来毫不相关**的错误 —— 记下来：这类报错优先怀疑模板标签不平衡。
- **成绩单指标卡改用共享 `StatCard`**：原来自己拼 `.stat` 结构，标签与数字挤在一起显示成「0参考人数」。
- **新页面纳入 axe 无障碍扫描**：新增 `tests/e2e/compose-a11y.spec.ts`，对组卷**三个步骤**分别扫描
  （树 / 大表格 / 两行式试卷），0 项 serious/critical。为什么不并进 `a11y.spec.ts`：那个文件刻意不种数据。
- **补齐试卷 Word 导出**（目标里要求的 Word）：`GET /exams/:id/paper.docx`，复用题库导出的 docx 构建器，
  把 `inlineImagesToDocx` 抽到 `utils/questionDocxImages.ts` 供两处共用（避免两份实现漂移）。
  **真机验收**：学生卷 188KB / 内联题图 **44 张** / 正文无 `![](` 源码残留；教师卷 481KB / **53 张**图并含答案解析。
- **E2E 现在 32/32**，vitest **439 passed**（新增试卷 Word 导出 2 项）。

#### 学情分析升级：从"表格+文字"改成可视化看板（自建 SVG 图表，不引第三方库）

**为什么自建**：① 自托管轻量平台，为一个页面引 ~100KB 图表库不划算；
② 图表库默认自带硬编码颜色与内联样式，会绕过我们的设计令牌与 `design-guard`（禁止硬编码色值）；
③ 自己算几何才能保证**明暗主题、无障碍名、悬浮明细**都按本项目规范来。

**新增可复用图表组件**（`apps/web/src/components/charts/`，几何在 `apps/web/src/utils/chart.ts`）

| 组件           | 用途                 | 关键实现                                                                      |
| -------------- | -------------------- | ----------------------------------------------------------------------------- |
| `DonutChart`   | 掌握度分布           | 环形弧 path（含扇区间隙、**单段占满整圈的退化处理**）、圆心总数、图例带图标   |
| `BarList`      | 知识点/学员/错题排行 | 横向条 + 满值/叠加比例、`tone` 着色、可点击下钻、题干支持富文本（公式/图片）  |
| `TrendChart`   | 作答趋势             | 双轴（作答量柱 + 正确率折线面积）、网格与刻度、悬浮十字线与当天明细、柱宽上限 |
| `Sparkline`    | KPI 卡迷你走势       | 归一化折线（全等值不除零）                                                    |
| `ProgressRing` | KPI 卡百分比环       | `stroke-dasharray` 弧，**必须给无障碍名**                                     |

**界面变化**（`/admin/analytics`）

- KPI 卡每张都配了图标 + 可视化：活跃率环、作答量迷你趋势线、正确率环 + 趋势线、题目/知识点覆盖率环；
- 掌握度分布：细进度条 → **环形图**（圆心显示知识点总数，图例带 掌握/薄弱/未掌握/数据不足 图标与占比）；
- 知识点掌握度：表格 → **横向条形榜**（条长=错误量、颜色=掌握度、带档位图标），点一行展开典型错题；
- 学员学情：条形榜（条长=错题数）+ 精简表格，水平列带图标；
- 高频错题：表格 → **错误率条**（条越长越该讲，颜色分严重程度，带火焰图标与作答/人数/知识点说明）；
- 作答趋势：CSS 柱 → **双轴图表**（左轴作答量、右轴正确率、悬浮显示当天明细）；
- 页签也配了图标（条形/用户/火焰/趋势）。
- 设计系统页（`/admin/design`）新增「图表 Charts」示例区：既是组件用法文档，也是视觉回归的靶子。

**顺带修的观感问题**：环形图图例原来 `flex: 1` 会把数值拉到卡片最右边；覆盖率环把 0.1% 四舍五入成 0%；
趋势图在只有几天数据时柱子宽成色块（已加柱宽上限并把视口放宽）。

**验证**：prettier / eslint（0 error）/ typecheck 干净，**427 passed + 1 skipped（39 文件）**，
**E2E 30/30**（无障碍扫描含本页，视觉基线已按新图表重建）；
真机截图自检 `build/ui-audit-charts/`（浅色 5 张 + 深色 2 张），
断言"环形图 11 个扇形 / 4 个 KPI 环 / 2 条迷你趋势线 / 趋势图 3 根柱 / 可下钻 / 控制台无错"。

#### 学情分析（机构最看重的一块）：知识点掌握度 / 学员学情 / 高频错题 / 讲评清单

**为什么单独做一页**：原有「学习统计」看的是**学习行为**（看到哪、是否刷题），
机构真正要的是**学习效果**（哪个知识点没掌握、该讲什么）。新页 `/admin/analytics` 只做后者。

**后端**（`AnalyticsRepository` + `AnalyticsService`，6 个只读接口）

- 统一口径：练习与考试的客观题作答汇总成一个 `graded` CTE（user_id, qid, correct, created_at），
  所有统计都基于它，避免"总览与知识点页数字对不上"；
- **主观题不计入**（`correct=null`）：否则填空/简答会被算成"全错"，掌握度整体偏低；
- 掌握度分档 `MASTERY`（≥3 次才下结论；≥80% 掌握、60–80% 薄弱、<60% 未掌握；
  不足 3 次一律 `insufficient`「数据不足」）——**样本不足不给结论**；
- 高频错题复用「易错题挑题」的**威尔逊置信下界**排序（样本少自动降权），`minAttempts` 默认 2；
- 讲评清单 Markdown + 高频错题 CSV（带 UTF-8 BOM），名字里带日期；
- 结果缓存 60 秒（学情页会连续切页签）。

**界面**（`AnalyticsView.vue`，导航「教学管理 → 学情分析」）

- 顶部永远显示**数据规模说明**（`dataNote`），数据少时用警示色：真机当前是
  「覆盖 385 道题、390 条作答」，机构一眼就知道这份报表有多可信；
- KPI：活跃学员/作答条目（含练习与考试次数）/整体正确率/题目覆盖率/知识点覆盖率；
- 掌握度分布四条比例条 + 分档口径说明（与后端同源，避免界面文案与算法不一致）；
- 四个页签：知识点掌握度（**薄弱优先**，点一行展开典型错题）、学员学情（含最弱知识点）、
  高频错题（可调最少作答次数）、作答趋势（纯 CSS 柱状图，绿=正确部分）；
- 深链 `/admin/analytics?courseId=7&days=30`，筛选变化会写回地址栏；
- 空状态给"接下来做什么"（如"题目要先设置知识点、学员再做过这些题"）。

**真机验证**（`build/evo4-verify-analytics.mjs`，**只读**）全部通过：KPI 结构、
知识点薄弱优先、学员最弱知识点、错题 `minAttempts` 过滤、Markdown/CSV 内容与下载头、
CSV 前 3 字节 `ef bb bf`（BOM 必须按字节判断 —— `fetch().text()` 会**自动去掉** BOM，
用文本判断会永远测不出 BOM，我第一版验收脚本就踩了这个坑）、
以及"无数据课程明确说明还没有作答记录"。

**真机发现的两件数据问题（不是本功能 bug，已如实提示）**

1. 知识点「年、月、日时间的推算」显示 20 次作答全错（0%）。查证后：学员提交的是
   `"a"`、`""` 这类**非真实作答**（admin 账号自己试做留下的），不是判分错误；
2. 该知识点有 **100 道题 = 同样 20 题被复制成 5 个题库**，知识点统计会按题目记录重复计入。
   已在知识点页说明里加提示："统计按题目记录计数，重复题会重复计入，建议先用题库体检清理"。

#### 组卷对标智学网（第二批）：界面落地（细目表编辑器 / 换题候选弹窗 / 易错题挑题）+ 修 E2E 跨用例污染

**① 双向细目表编辑器**（`BlueprintComposeModal.vue`，工作台「试题篮」里的「按双向细目表组卷」）

- 可编辑矩阵：知识点（带题库建议列表）× 题型 × 难度 × 题量，逐行增删；
- **每行显示题池可用量**（够=绿、不够=黄），并在表下方汇总"有 N 格题池不够"——
  配题前就能看到会不会缺，而不是配完才发现；
- 「按当前试卷填充」：把已有试卷的实际分布回填成细目表（"照这份再来一份"）；
- 组卷后**逐格显示 配到/目标 与缺口**（`0/11（题池可用 0，缺 11）`），缺口绝不静默。

**② 换题不再随机**（`ReplaceQuestionModal.vue`）

- 「换一题」打开候选列表：按匹配强度分组（同知识点同难度 → 同难度 → 相近难度 ±15 → 同题型），
  每条显示题型/知识点/难度分/**分差**/题库名，点「换成这道」才替换；
- 保留「随机换一题」按钮（旧行为不丢）；候选一律排除卷内题，重复换题后端会拒绝。

**③ 易错题挑题**（挑题池新增排序「易错题优先」+ 最少作答次数）

- 错误率来自真实作答数据（`attempts` / `exam_attempts` 的作答 JSON，
  **主观题 correct=null 不计入**，否则填空/简答会被算成全错）；
- 排序用**威尔逊置信下界**而不是原始错误率：真机上大量题只有 1–2 次作答，
  "答 1 次错 1 次 = 100%"直接排会把没数据的题顶到第一屏（我第一版用拉普拉斯平滑也不够，
  1/1 的 0.667 仍压过 2/3 的 0.6）；威尔逊下界下 1/1=0.21、2/3=0.27、12/20=0.37 —— 证据足者优先；
- 默认只保留**至少作答 2 次**的题（下拉可调 1/2/3/5），每行显示「错率 60%（20 次）」，
  **少于 3 次用中性色而不是警告色**（1 次作答说明不了什么，不该看起来像公认易错题）；
- 聚合结果缓存 5 分钟（挑题是连续点击的高频操作）。

**④ 修 E2E 跨用例污染（我的新用例把它暴露出来了）**

- 主流程用例用 `locator('.course-card', { hasText: 'E2E 课程' })` 定位自己造的课程 ——
  `hasText` 是**子串匹配**，别的用例造的「E2E 课程 xxx」也会命中，直接 strict mode violation
  （真机表现：`resolved to 3 elements`）。给主流程用例加唯一后缀，并改用**课程 id 的链接**精确锁定；
- `seedViaApi` 支持 `suffix` 并返回实际名字（`courseName` 等），方便精确断言；
- 顺带修掉一个测试隐患：工作台深链参数是 `?exam=`，而两个 spec 一直写 `?examId=`（视图根本没读），
  之前靠"课程里只有一门考试"的巧合通过 —— 这也是测试之间互相看到的根源之一。

**验证**：prettier / eslint（0 error）/ typecheck 干净，**404 passed + 1 skipped（37 文件）**，
**E2E 28/28**（新增 2 条细目表用例 + 更新换题用例走弹窗）；真机已部署并截图自检
（`build/ui-audit-group2/`：易错题模式、细目表编辑器、逐格结果、换题候选），
真机「按细目表组卷」在 31 题的考试上配齐 31/31。

> 复盘：截图脚本点了一次真机的「按细目表组卷」，把考试 #8 从 31 题变成 62 题（追加语义），
> 已按 `sort` 精确回滚（原 0–30、新增 31–61）并核对回 31 题。以后截图自检只用**只读路径**或临时考试。

#### 组卷对标智学网（第一批）：双向细目表作为组卷输入 + 换题候选 + 修题库归属 bug

**背景**：原有「智能组卷」的输入是**题型配额 + 全局难度配比**，而教研真正拿来做卷子的是
**双向细目表**（知识点 × 题型 × 难度 的逐格数量）—— 既要题型与难度分布，也要知识点覆盖。

**① 细目表作为组卷输入**（`POST /exams/:id/compose` 新增 `cells`）

- 新增 `apps/api/src/domain/blueprint.ts`（纯逻辑 + 11 项单测）：校验/归一化（0 与负数忽略、
  同格合并、非法题型难度报错、单格 ≤100 / 总量 ≤300 / 格数 ≤200）、汇总、挑题顺序；
- 挑题顺序刻意**先填数量大的格**：题池里冷门知识点本来题少，先让它们抢到题，否则全成缺口；
- 逐格返回 `{ requested, added, missing, available }`：**`available` 让老师区分"题池本来就没有"
  和"被别的格抽走了"**，缺口绝不静默；
- `cells` 与 `quota` 二选一（同时传直接 400，避免语义打架）。

**② 换题候选（不再随机）**（`GET /exams/:id/questions/:qid/candidates`）

- 原来「换一题」是在 20 条里**随机**取一条，老师看不到换成了什么；
  现在按匹配强度**分组返回**（同知识点同难度 → 同难度 → 相近难度 ±15 分 → 同题型），
  组内按难度分差排序，带题干/知识点/题库名/难度分差，候选一律排除已在卷内的题；
- `POST .../replace` 支持 `{ withId }`：用老师挑中的那道；不带则保持随机（兼容旧界面/脚本）；
- 已在卷内的题换进来 → 400；不存在的题 → 404。

**③ 细目表参考数据**（`GET /exams/:id/taxonomy`）：每个知识点的「题型 × 难度」可选题量，
难度档位口径与试卷统计完全一致（优先三档字段，旧数据用 0–100 分按 42/71 分档）。

**顺手修掉一个真 bug：建题库时 `courseId` 被丢弃**

- `bankService.create()` 只从 `lessonId` 推导课程归属，**完全忽略了入参里的 `courseId`**
  （而接口 schema 明确收了它、注释也写着"归属课程"，`update()` 里则处理得好好的）；
- 后果：界面上选了归属课程、但没挂课时的题库，`course_id` 全是 NULL ——
  真机题库体检里 **1339 个「未归属课程」题库**与这个吻合，**组卷题池也搜不到它们**；
- 修法：按 `update()` 的同一规则处理（显式 `courseId` 优先 → 否则跟课时 → 否则不归属），
  并在审计详情里补上 `courseId` 以便事后追溯；
- 注意：**历史那 1339 个题库的归属找不回来** —— 审计日志当时只记了 `{ name, lessonId }`，
  没有 courseId。需要人工在「题库管理」的「未归属课程」里重新归属。

**验证**：本地 prettier / eslint / typecheck 干净，**394 passed + 1 skipped（35 文件）**，
**E2E 26/26**；真机端到端验收 **19 项全过**（`build/evo4-verify-blueprint-compose.mjs`，
用临时题库+考试跑真实 API，验完自动清理）：确认归属课程落库、参考数据正确、
细目表配 3 题且缺口 2 题如实报告、候选不含卷内题、指定换题生效、重复换题被拒。

#### 界面升级（第五批）：全部页面统一完成 + 修掉"题干摘要切断图片"的真 bug

**页面统一收尾**（`PageHeader` + 面包屑 + 组件化）：

- 学生端 6 个页面：课程详情（面包屑 + 课时行进度改 `ProgressBar`，0% 不再画成一条长横线）、
  课后练习、考试作答（题量/及格线/倒计时拆成状态条）、考试成绩、个人中心、错题本
  （手写统计卡换成 `StatCard`，4 项指标：收录/未掌握/已掌握/筛选命中）；
- 管理端补齐最后 3 个：课程管理、课时管理、冲突题核对（原来各自手写 `.head`/`.toolbar`）；
- 结果：**18 个页面里 14 个用统一页头**，剩 4 个是刻意保留的自定义头部
  （登录页、404、看课页与课程详情页的封面 Hero —— 它们本身带面包屑）。
- 顺手清掉统一过程中引入的两处**信息重复**：课时管理页的"已发布/课时数/章节数"、
  课程管理页的"刷新/分类管理/新建课程"（页头与工具栏各出现一次）。

**修一个真 bug（截图里发现的）**：冲突题列表第一题的图片显示成源码 `![](/api/v1/question-media`。

- 根因：台账为了让列表摘要短一点，用 `stem.slice(0, 200)`，**正好切在图片 URL 中间**，
  前端拿到残缺 markdown 只能按文本渲染（源题干本身是完整闭合的，长度 203–462）；
- 修法：新增 `apps/api/src/domain/stemSummary.ts` 的 **markdown 安全截断**（切点落在
  未闭合的 `![](` 或 `[](` 里就回退到标记之前），5 项单测覆盖（含"图片完整落在范围内不误删"）；
- 历史数据一并修好：`sync()` 现在会**按新规则刷新已有行的摘要**（含已核对/已忽略行 ——
  它们不走新组插入分支，正是漏网的原因；我第一版只对"看起来坏了"的行刷新，
  结果被"题干前面先出现 `)`"的行骗过去了，改成不猜、直接重算）；
- 真机复核：**残缺行 5 → 0**，冲突题列表渲染出 6 张图片、无源码残留。

**验收**：prettier / eslint / typecheck 干净，**378 passed + 1 skipped**，**E2E 26/26**；
真机已部署并逐页截图自检（`build/ui-audit-r3/`、`build/ui-audit-student/`、`build/ui-audit-conflicts/`）。

#### 界面升级（第四批）：组卷工作台重构 + 总览仪表盘（待办直达）

**组卷工作台**（教师核心工作流，之前是"一大段说明文字 + 三栏"）：

- 把近半屏的说明段落换成**步骤条**（① 挑题 ② 排卷 ③ 组卷，各带一行小字），右侧一行提示"预览/打印在中栏、配比与一键组卷在右栏"；
- 三栏统一：**栏头吸顶**（图标 + 标题 + 计数标签，长列表滚动时"这栏是什么、多少条"始终可见）、
  圆角与投影对齐设计令牌、栏内独立滚动 `72vh`；
- 左栏筛选从"6 个裸控件排两行"改成**带标签的字段栅格**（范围/题型/难度/排序/知识点/关键词 + 查询），
  并在栏头显示"已勾选 N"；
- **修一个真 bug**：分数出现浮点泄漏 —— 题型分布显示 `50.099999999999994 分`
  （真机截图发现）。新增 `fmtScore()` 统一到一位小数，合计/题型分布/成绩单都走它。

**总览仪表盘**（新增 `/admin/overview`，教师与管理员侧栏第一项）：

- 指标卡：课程 / 课时 / 题目 / 账号（管理员可见），数据全部走轻查询或服务端缓存；
- **「需要处理」待办清单**：把系统里客观存在的数据问题变成可点项 ——
  **同题不同答案 120 组**、**解析只有图片 19,507 题**、**重复题分组 72,800**、未归类课时，
  每项带图标、计数与"去处理"直达；全部清空时显示绿色的"当前没有待处理的数据问题"；
- 诚实处理"数据没回来"：题目数在体检数据到达前显示 **`—`** 而不是 `0`（显示 0 会被误读成"题库是空的"），
  并提示"体检数据加载中…"与缓存时间；
- 常用入口宫格（课程/题库/考试/统计/冲突题/账号）。

**顺带纠正一个我自己先前的判断**：之前说 `/banks/health` 是"重查询"（依据是 69.9s 那次），
真机实测该数字来自**事件循环被视频流阻塞时**的表现；单独跑 **冷查询 0.577s、热查询（5 分钟缓存）0.002s、
强刷 0.512s** —— 仪表盘直接调它是安全的。

**验收**：prettier / eslint / typecheck 干净，**373 passed + 1 skipped**，**E2E 26/26**
（无障碍扫描新增「总览」页）；真机已部署，总览页与工作台截图自检（`build/ui-audit-overview/`、`build/ui-audit-compose/`）。

#### 界面升级（第三批）：设计约束变成"会失败的测试" + 图标/色值清零

**把规范从文档搬进门禁**：新增 `apps/web/test/design-guard.test.ts`（随 `npm test` 跑），两条硬约束：

1. **样式只走令牌**：`apps/web/src` 除 `styles/tokens.css` 外，不允许出现 `#hex` / `rgb()` / `hsl()`
   字面量 —— 包括 `var(--mc-x, #fff)` 这种**死回退值**（令牌存在，回退永不生效，但改主题时会被漏掉）；
2. **不许拿 emoji 当图标**：统一用 `components/Icon.vue`，只放行 `★☆`（难度星级本身就是字符评级）。

**清理结果**：

| 项           | 之前                   | 现在  |
| ------------ | ---------------------- | ----- |
| 硬编码色值   | **29 处**              | **0** |
| emoji 当图标 | **60 处**（19 个文件） | **0** |

- 补了缺失令牌：`--mc-overlay` / `--mc-overlay-strong` / `--mc-overlay-light` / `--mc-surface-2` /
  `--mc-surface-2-strong` / `--mc-bg-soft` / `--mc-player-bg`（明暗两套）；
- 语义色文字统一走第二批引入的前景色令牌（`--mc-success-fg` 等），修掉「难度徽章拿填充色当文字」这类隐患；
- emoji → 图标：`icon="🧩"`→`bank`、`📊`→`stats`、`🎬`→`video`、`📄`→`exam`、`🔍`→`search`、
  `⚠️`→`alert`、`✓/✗`→`check/close`、`⬆`→`upload`、`🔒`→`shield`、`📌`→`info` 等；
  `ToastHost` 的 `✓ ! i` 也换成 `Icon`（check-circle / x-circle / alert / info）。

**页面统一**：考试管理、学习统计补 `PageHeader`（面包屑 + 描述 + 主操作）与 `Toolbar`，
管理端 7 个页面现在结构一致（页头 → 工具栏 → 内容）。

**踩坑记录**（都写进了测试注释，避免后人重犯）：

- `[\uD83C-\uDBFF\uDC00-\uDFFF]` 这种**代理对区间**在 `u` 模式下会被解析成一个巨大的码点区间，
  把 `-`、`：`、`，` 都算成 emoji → 改用 `\u{...}` 显式码点，并且**不把箭头区间算作图标**
  （`课程 → 章节 → 题库`、`↑↓ 排序` 是正文符号不是图标）；
- 约束测试的报告文件一开始"只在有违规时写"，结果通过之后**磁盘上留着上一轮的旧清单**，
  照着旧清单改了半天全是幻觉 → 改成每次都重写（通过时写"无违规 ✓"）。

**验收**：prettier / eslint / typecheck 干净，**373 passed + 1 skipped**，**E2E 25/25**（视觉基线已同步）；
真机已部署，逐页截图巡检 `build/ui-audit-r1/`。

#### 界面升级（第二批）：无障碍扫描与视觉回归纳入验收 + 按钮层次 + 设计系统页

**把"企业级"落到可验收的自动化上**（这两项一跑就抓出真问题）：

- 新增 `tests/e2e/a11y.spec.ts` + `tests/e2e/a11y-scan.ts`：axe 扫描 10 个页面 + 深色主题，
  口径 WCAG 2.0/2.1 A+AA、**只卡 serious/critical**；违规写 `test-results/a11y-*.txt`（含元素与差值）。
  另一份 `build/a11y-report.mjs` 可对任意环境（含真机）出详细报告。
- 新增 `tests/e2e/visual.spec.ts`：视觉回归基线 4 张（登录页 / 设计系统页 × 明暗），
  `maxDiffPixelRatio 1%`，`--update-snapshots` 更新基线。
- 新增 **设计系统页** `/admin/design`（`DesignSystemView.vue`）：颜色令牌、排版层级、按钮优先级、
  工具栏/表单、标签与进度、表格、空状态、53 个图标 —— 既是团队的唯一视觉出处，也是**不依赖业务数据
  的稳定回归靶子**（入口在「系统设置」页）。`docs/contributing.md` 增加「前端界面规范（改 UI 必读）」。

**axe 抓出的真问题（全部已修）**：

| 问题                            | 影响面                                                                     | 修法                                                                                                                                                                                                                      |
| ------------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `color-contrast` 小字对比度不足 | **全站**：`--mc-text-muted` 3.73、primary 4.07、success 4.48、warning 3.74 | 新增前景色令牌 `--mc-primary-fg/--mc-success-fg/--mc-warning-fg/--mc-danger-fg/--mc-info-fg`，并把 `--mc-text-muted` 压到 `#5b6472`；`.mc-badge--*`、`.tag--*`、`.mc-btn--soft`、当前导航项、题库树当前节点全部改用前景色 |
| `aria-progressbar-name`         | 每页（我的新 `ProgressBar` 没给可访问名）                                  | 组件加 `ariaLabel` 默认「进度」                                                                                                                                                                                           |
| `link-name`                     | 课程大厅封面链接只有图标                                                   | 加 `:aria-label="进入课程 xxx"`                                                                                                                                                                                           |
| `nested-interactive`            | 课程管理                                                                   | 课程卡不再整卡 `role="button"`（里面嵌链接和按钮），改为标题链接 + 操作按钮                                                                                                                                               |
| `scrollable-region-focusable`   | 3 处宽表                                                                   | 表格容器加 `tabindex="0"` + `role="region"` + 可访问名                                                                                                                                                                    |
| 一页两个 `h1`                   | 所有页面                                                                   | 顶栏标题改 `span`，页面主标题由 `PageHeader` 的 `h1` 承担                                                                                                                                                                 |

**按钮层次（真机最乱的一处）**：新增 `DropdownMenu`（`role="menu"`、↑↓/Enter/Esc/点外部关闭、
关闭后焦点回到触发按钮），题库详情区从 **8 个同权重按钮**改为「导入题目 / 新建题目」+「导出 / 更多」；
E2E 同步改为"打开菜单再断言"，并补了 Esc 关闭的键盘可达用例。

**其它**：学员与账号、系统设置两页补 `PageHeader` + `Toolbar`；课程管理清理 8 处 emoji 图标与
「☰ 列表」；`StatCard` 下降趋势改用 `trending-down` 图标（原来上下都用上升箭头）。

**验收**：本地 prettier/eslint/typecheck 干净，**371 passed + 1 skipped**，
**E2E 25/25**（含 10 页无障碍 + 深色无障碍 + 2 项视觉回归 + 组卷工作台）；真机已部署，
12 张页面截图巡检（`build/ui-audit-final/`），控制台无应用错误。

> 踩坑记录（值得写下来）：a11y 用例最初每个页面都调 `seedViaApi()`，往共享库里塞了 11 个同名
> 「E2E 课程」，导致主流程用例因 strict mode 命中多个卡片而失败 —— 扫描类用例不该造业务数据。

#### 界面升级（第一批）：设计令牌 2.0 + 核心组件 + 三个重点页面

用户反馈「界面还是太极简」。审计后确认差距**不在配色**（令牌本身不差），而在**组件层**：
18 个页面只有 6 个基础组件，页面各自手写布局；另有 44 处 emoji 当图标、21 处内联样式、7 处硬编码色值。

**设计令牌 2.0（`styles/tokens.css`，只加不改，现有变量语义不变）**

- 色阶：主色 50–900、中性 0–900、图表色板 8 色（统计/标签/封面共用同源色）；
- 排版：`--mc-text-3xl/4xl`、字重与字距令牌、`--mc-leading-relaxed`；
- 间距语义：`--mc-gutter`/`--mc-section-gap`/`--mc-card-pad`；阴影语义：`--mc-elev-card/raised/hover/overlay`；
- 焦点环 `--mc-focus-ring`、控件高度 `--mc-control-h*`、图标尺寸 `--mc-icon-*`、动效曲线；
- **密度模式**：`<html data-density="compact">` 一键切紧凑（表格密集型后台用）。

**核心组件（新增 6 个，组件总数 6 → 12）**

- `Icon.vue` + `icons.ts`：内联 SVG 图标集（40 个，24×24 描边、`currentColor`），图标名是联合类型，
  **拼错在 typecheck 阶段报错**；替换 shell 与页面里的 emoji；
- `PageHeader.vue`（标题/描述/图标/面包屑/操作区）、`StatCard.vue`（指标卡）、`Toolbar.vue`（筛选条，
  类名仍是 `.toolbar`，兼容既有 E2E）、`Tag.vue`、`ProgressBar.vue`（含**最小可见宽度**：3% 不再渲染成一个点）；
- `EmptyState` 支持图标名（保留 emoji 兼容）；`base.css` 追加软色/图标/危险实心按钮、卡片交互态、
  表头层次、数字右对齐、`--mc-prose` 阅读宽度。

**页面改造（本轮 3 个 + shell）**

- **AppShell**：emoji 导航 → 线性图标；当前项加左侧竖条；顶栏加头像与角色标签
  （修掉"管理员"重复显示两次）；等级卡改用进度条组件；
- **课程大厅**：页头 + 面包屑 + 4 张指标卡 + 工具栏；课程卡重做——**按 id 稳定分配配色封面**
  （不再是巨大单字或一片空灰渐变）、封面分类胶囊、收藏图标按钮、进度带 `x/y` 标签、
  **主按钮只留给"继续学习"，未开始的用软色按钮**（消除一屏纯蓝的"蓝墙"）；
- **题库管理**：新增页头与面包屑，主次操作分离（体检/刷新/新建在页头，模板下载降级为 ghost）；
  修掉真机上「题库/课程」两个标签被挤成**竖排**的缺陷（`.mc-label` 禁止换行与压缩）；
- **看课页**：加课程 › 章节 › 课时面包屑、空状态与提示改线性图标、播放器加层次。

**工程化（企业级标准的一部分）**

- `vite.config.ts` 的 dev proxy 支持 `MC_DEV_API`，可让本地 dev server 直连远端真机数据，
  视觉迭代从"每次部署 3 分钟"降到秒级（前端改动不再需要反复打镜像）；
- 改造前后各一套基线截图：`build/ui-audit/`（用 `build/ui-audit-shots.mjs` 生成，学生端 4 页 + 管理端 3 页）。

**遗留（下一批）**：题库详情/组卷工作台的按钮层次（现为 8 个按钮并排）、学习统计与总览仪表盘、
课程管理/学员/设置/个人中心/错题本/练习/考试等页面统一，以及**视觉回归基线**与 **axe 无障碍扫描**纳入验收。

#### 修：公式显示成源码（裸 LaTeX）+ 界面基线审计

用户反馈「部分题目应该是公式却呈现成 md 形式」。全库普查 366,867 题，问题分三类：

| 类型                          | 题干    | 选项   | 解析      | 例子                                                                                 |
| ----------------------------- | ------- | ------ | --------- | ------------------------------------------------------------------------------------ |
| **裸 LaTeX**（没写 `$` 定界） | 168     | 60     | **2,817** | `首先将1.5转化为分数\frac{3}{2}，…`、`\begin{vmatrix} 3 & 2 \\ x & -x \end{vmatrix}` |
| `$` 不配对/被压坏             | 121     | 34     | 598       | `$\begin{cases}ax-by=1\$a-3)x-3by=4\end{cases}$`（`\\` 被压成 `\$`）                 |
| 正常 `$...$`                  | 168,394 | 77,085 | 255,241   | 一直能渲染                                                                           |

高频命令：`\frac` 1,539、`\begin/\end` 1,536、`\times` 693、`\underline` 584、`\phantom` 540、`\sqrt` 472。

- 新增 `packages/shared/src/latex.ts` 的 `scanBareLatex()`：定位**没写 `$` 定界**的公式片段。
  两条保守原则：① **命令白名单**（真机高频命令 + 标准数学命令），`C:\Users`、`/var/log\Data`
  这类路径不会被误判；② 遇到中文/中文标点立即停下，不会把中文句子吞进公式；
  `\begin{...}` 整块识别为行间公式；结尾句号、括号不配平的脏数据会缩到配平为止（10 项单测）；
- **前端与服务端打印共用同一份识别逻辑**（避免"屏幕上渲染了、打印出来还是源码"）：
  `apps/web/src/utils/richText.ts` 与 `apps/api/src/domain/paperHtml.ts` 都接入 `scanBareLatex`；
- 真机端到端验收（临时建一场考试装入真机上含裸 LaTeX 的题，验完删除）：
  打印页渲染出 **93 个 KaTeX 公式、0 处 `\frac`/`\begin{}` 源码**；
  管理端「看题」弹窗渲染出 **33 个 KaTeX 公式、0 处源码**；控制台无错误；
- 顺带修脚本一个坑：验收脚本对 `DELETE` 也带 `content-type: application/json` 而无 body，
  Fastify 直接 400 → 临时考试没被清掉。改为只在有 body 时声明该头。

**界面基线审计**（为「界面太极简」的升级定基线，量化后才发现差距在组件层）：

| 指标          | 现状                                                                          | 问题                                                |
| ------------- | ----------------------------------------------------------------------------- | --------------------------------------------------- |
| 基础组件数    | **6 个**（AnswerText/AppModal/DifficultyBadge/EmptyState/RichText/ToastHost） | 18 个页面各自手写布局，视觉不统一 —— "太极简"的根因 |
| emoji 当图标  | **44 处**                                                                     | 缺统一图标系统（线宽/尺寸/语义色）                  |
| 内联 `style=` | 21 处                                                                         | 偏离"样式只走令牌"的约定                            |
| 硬编码色值    | 7 处                                                                          | 同上                                                |
| 可访问性      | `aria-*` 58 处、`role=` 12 处、有 `focus-visible` 与 `prefers-reduced-motion` | 有基础但不系统，无自动化扫描                        |

> 设计令牌本身不差（品牌/语义色、4px 间距、明暗双主题都在），所以升级重点在**组件层与页面层次**，
> 不是重新配色。改造前基线截图：`build/ui-audit/*.png`。

#### 修：1,130 个课时视频「打不开」（记录路径少了最后一级课时目录）

- 实测：3,768 个课时里有 **1,130 个 `video_path` 打不开**（学生点到就是 404，观感就是"打不开/很慢"）；
- 根因是导入时的路径**少了最后一级「课时序号」目录**：

  ```
  记录：小学数学/二年级上册/二 表内乘法和除法（一）/书海遨游-乘法的初步认识.mp4
  实际：小学数学/二年级上册/二 表内乘法和除法（一）/3.2 初步认识乘法意义/书海遨游-乘法的初步认识.mp4
  ```

  抽样 200 个失效路径，**父目录 200/200 都存在**，文件只是更深一层（媒体根下共 3,530 个视频 / 69 GB）；

- 新增 `apps/api/src/domain/videoPath.ts`：找回规则为「先文件名完全相同，再归一化同名（`——`/`-`、
  括号备注、空白），每一步都要求**唯一命中**；`（一）/(二)` 这类序号靠原名区分；命中多个候选就**不猜**」
  - `ops/scripts/repair-video-paths.mjs`（默认预演，`--apply` 落库，输出可修/不可修清单 CSV）
  - `ops/scripts/video-path-audit.mjs`（体检：失效路径、可修数量、孤儿文件）+ 8 项单测；
- **真机结果：1,130 → 0**（1,115 条按"同目录更深一层同名"、15 条按"原名精确匹配"修回）；
  修复后拉流验证：Range 请求全部 `206` + `video/mp4`（含最后修回的 15 个），原本正常的课时无回归；
  「没有任何课时引用的视频」从 892 降到 **283**（多为 `拓展训练/期中测评` 等未映射成课时的内容）；
- 顺带修脚本自身一个坑：`--apply` 第一次跑没生效 —— 脚本用了 `Db.prepare()`，而封装只暴露
  `run/get/all/transaction`。改成 `db.transaction` + `db.run`，并对"预期 vs 实际更新条数"做校验。

#### 「同题不同答案」清理：判分认识等价写法 + 一键合并（207 组 → 待人工 120 组）

真机台账 207 组待核对（1,201 题）。摸清后发现**大多数不是答案写错，而是同一个答案的不同写法**，
而判分侧只认 `|` 作可接受写法、只做空白折叠 —— 于是这些写法差异既让学生被判错，也被台账当成真冲突：

| 写法差异                   | 真机规模 | 例子                                          |
| -------------------------- | -------- | --------------------------------------------- |
| `(或)` / `（或）` 当分隔符 | 1,278 行 | `\frac{2}{5}(或)0.4`（学生答 `0.4` 会被判错） |
| 裸「或」当分隔符           | 2,555 行 | `-5或-1`、`2或-2                              | \pm2` |
| LaTeX 装饰                 | 2,769 行 | `\left(2,0\right)` vs `(2,0)`                 |
| 全角运算符/括号            | 663 行   | `＋；-` vs `+；-`、`（无）` vs `(无)`         |
| 多余反斜杠 / OCR 空格      | —        | `10\\%` vs `10\%`、`1；- 1 0` vs `1；-10`     |

- 新增 `apps/api/src/domain/answerNormalize.ts`：**不改语义**的归一化（LaTeX 装饰、全角、OCR 空格、
  多余外括号；`\ge x` 不能被粘成 `\gex`）+ 语义键（分数/小数/百分号/带分数数值等价、中文数字 `7`⇄`七`、
  不等式两侧互换 `x\le7`⇄`7\ge x`）+ 等价判定 + 合并写法；
- 判分接入：`fillBlankAnswers` 用同一套分隔符（认得 `(或)` 与「或」），`matchesBlank` 增加语义键比较
  → **学生按等价写法作答不再被判错**（31 项单测，含"真的不同答案仍判错"的反例）；
- 新增 `POST /question-conflicts/resolve-equivalent`（界面按钮「合并同义写法」）：把组内**两两等价**的
  写法合并成 `A|B`（两种都算对），而不是投票二选一 —— 二选一会把另一种正确写法判错；
  真不同答案一律跳过。真机执行：**合并 87 组 / 594 题**，待核对降到 **120 组（607 题）**（可自动合并的已收敛为 0，剩下都是真的不同答案）；
- 新增两个只读运维脚本：`answer-conflict-report.mjs`（分类报告）、
  `answer-conflict-worksheet.mjs`（导出人工核对工作表 CSV/Markdown，带"空数不一致/票数并列/数值不同"提示）；
- **顺手修掉两个真 bug**：
  1. `conflicts.list()` 单页上限 100，而「批量按多数答案」「合并同义写法」都只取一页 →
     **第 101 组以后被静默跳过**（真机 73 组可合并只处理了 50 组）。改成先翻页快照再统一处理，
     并加回归测试（造 120 组，断言全部覆盖）；批量处理也不再逐组 `sync()`（原来每组一次全表分组）；
  2. `questions.update()` 会把迁移 0020 的 `analysis_media_only` 无条件写 0 → 冲突核对改答案时会清掉
     「解析只有图片」标记。改成 `undefined` 表示"不动这一列"。
- 真机复核（用部署在服务器上的那份代码）：合并后的多空答案**每种写法组合都判对**；
  `圆心`/`圆心上`、`1260`/`12600`、`=；<；<`/`=；>；<`、`100t`/`10t` 仍然判错（没有把错答放过去）。

#### 待完成（可选，均非交付阻塞项）

- 视频短时签名 URL（防分享）、密码强度策略、上传魔数嗅探、审计日志留存清理任务
- 线上 V1 → V2 的正式切换：产物与 Runbook 已就绪，等待产品侧确认时机（会替换正在运行的服务）

## [2.2.0] - 2026-11-07

从 2.1.0 起累计 87 个提交：补齐知识点与教师版题库、重做刷题界面，并把全站视觉统一到现代扁平风格。

### 知识点与题库

- **课程级知识点**：知识点可挂在课时或整门课上；观看页侧栏折叠展示，同一时间只展开一条，正文限高滚动
- **知识点导入 / 导出**：支持 Markdown / Word / 附件与配图，导出 MD / Word
- **教师版题库导入**：按册次匹配课程、按章节归位，已导入 6.3 万道教师用题；题库文件夹树 + 批量归类
- **重复题与冲突题**：题干相同答案不一致的题目进入待核对清单，支持批量处理

### 刷题与考试界面

- 刷题页按超星学习通 / 泛雅结构重做：题号题型、选项卡片、上下题操作条、右侧答题卡
- 答题卡按题型分组（单选 1-8 / 填空 9-18），当前题实心高亮 + 内圈白环，已答用浅主色
- 移动端答题卡抽屉 6 列 44px 触控目标，底部操作条固定
- 题干配图整块展示不再左右分栏；选项字号 15px、行高与字母标对齐

### 界面与设计系统

- **全站扁平化**：卡片统一 1px 边框 + 12px 圆角 + 无阴影，去掉彩色渐变封面与马卡龙多色图标块
- **层次与品牌感**：阴影只用于浮层与 hover、卡片 hover 上浮 2px、橙色强调色限 5 类落点、分区标题组件
- **首页加密度**：继续学习大卡（橙色 CTA）、今日待办、我的课程横滑卡列、学习日历、推荐课程、公告
- **课程大厅**：欢迎引导条、带数量的分类筛选、课程卡真实封面 + 状态徽标 + 悬停操作
- **登录页**：左品牌区 + 右表单卡，移动端只留表单
- **移动端**：题目与账号列表转卡片行、分页不竖排、按钮触控目标 ≥44px
- 设计守卫 12 条纳入 CI：字号 ≤5 档、间距 4 栅格、圆角 / 阴影走令牌、禁裸渐变 / 色值 / 侧边条

### 性能

- **课程封面缩略图**：`?w=` 参数按需生成 webp 并落盘缓存，16MB 封面 → 23KB（约 700 倍），带 ETag / 304
- **学情分析首屏**：课程、概览、页签数据并行请求，概览先渲染；首屏从约 3.4s 降到 0.9s，缓存命中 0.28s
- 播放页与统计接口减少重复查询

### 数据库

- 迁移 `0026` 知识点课程级、`0027` 题目来源、`0028` 公告表
- 新增接口：知识点 / 公告 / 学习日历 / 封面缩略图 / 题库文件夹

### 升级方式

- 需要执行迁移 `0026`–`0028`（容器启动自动执行）
- 封面缩略图目录 `data/cover-cache` 自动创建；替换封面后清空该目录即可重建
- 页脚与登录页版本号自动显示 `2.2.0`

## [2.1.0] - 2026-10-19

这一版把"界面显得像模板后台"的问题从**结构层**解决，并完成与中国大学 MOOC 的对标收尾。

### 界面与结构

- **外壳重做**：去掉左侧固定侧边栏（后台模板感），改为顶部横向导航；管理功能收进下拉，
  等级收成小徽章；窄屏走抽屉
- **首页拆为数据看板**：问候 + 我的学习看板（学习时长/已完成课时/完成练习/错题待复习/等级进度）
  - 学习资产 + 最近在学 + 12 个快捷跳转；课程移入独立的**课程大厅**
- **课程大厅去冗余**：删掉与首页/工具条重复的主视觉、实力数据带、分类金刚区、主推块；
  保留搜索/分类/只看收藏/只看未学完/卡片-列表切换
- **结构重做**：同构卡片网格 → 主推块 + 紧凑列表；15 张"英雄指标卡" → 3 条行内指标条
- **双面板切换**：管理员默认教学管理面板，可切学员视图（两个世界的导航/入口互不污染）

### 配色与登录

- 配色对齐中国大学 MOOC：品牌青绿 `#00a67d`，交互填充 `#00805f`（白字 4.9:1）；
  成功/点缀/图表色分离；暗色主题同步
- 登录页按超星学习通的结构重做：居中卡片 + 背景装饰 + **记住账号**（真实 localStorage）
  - **协议勾选**（不勾不能登录）+ 忘记密码指引

### 功能

- **播放器增强**：倍速（记住选择）、快捷键（空格/←→/f/m/</>）、**后退 15 秒**、播完自动下一节倒计时
- **我的课程**聚合页：在学 / 收藏 / 已学完三组（对标 MOOC 一级导航）
- **全站页脚**：平台说明 + 帮助 + 版本与数据说明

### 工程

- 新增设计规范文档与**自动化门禁**：字号档位 ≤5、间距 4 栅格、圆角/阴影走令牌、
  禁裸渐变/裸色值、禁侧边条、禁 emoji 图标（共 12 条）
- 版本号**单一来源化**：`vite define` 注入 `__APP_VERSION__`，页脚与登录页不再手写版本
- 修复构建阻塞：`apps/api` 对 `@microclass/shared` 的精确版本 pin 改为 workspace 解析
- 清理 47 条死 CSS；骨架屏高度收进类；去掉 2 处 `!important`
- 无障碍守护：axe 16 项纳入 E2E（含首页/课程大厅/我的课程/暗色主题），E2E 共 40 条
- 文档：`docs/benchmark.md`、`docs/benchmark-mooc.md`（对标与差距清单）、`docs/design-guidelines.md`

### 升级方式

- 无需数据库迁移变更（本版无新增迁移）
- 直接替换镜像并重建容器即可；界面版本号在页脚与登录页可见

本项目遵循 [Keep a Changelog](https://keepachangelog.com/zh-CN/1.1.0/) 与 [语义化版本](https://semver.org/lang/zh-CN/)。

## [1.0.0] - 2026-09-03

### 已交付（V1 原型；已下线，源码见归档 `microclass-v1-legacy-*.tar.gz`）

- 零运行时依赖 Node 服务：课程/章节/课时、知识点、题库（五类题型含图片）、课后刷题判分
- CSV 批量导入/导出、随机组卷打印、知识点打印
- 学生账号与自助注册、强制登录、学习进度（断点续播/看完标记/刷题记录）
- 错题本（自动收录/重做移除/背题模式）、播放倍速与时间戳笔记、章节分组、看完解锁刷题
- 教师课程统计报表（含 CSV 导出）、按文件夹批量导入、课程分类/封面/发布/收藏
- 考试中心（课程级限时考试、及格线、一次机会、自动判分）
- 多部署：本地直跑 / Docker（EVO4）/ fnOS FPK（native + nodejs_v22）
