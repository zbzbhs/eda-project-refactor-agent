# 既有硬件工程 AI 改版助手

> #嘉立创EDA AI生态热身赛

面向已有嘉立创EDA专业版工程的 AI 改版工具：先理解原工程和用户意图，再生成可审阅的改动计划，执行后用工程数据与工具结果核验变化。目标是让改版可追踪、可复现、可撤销；所有未验证项明确标出，不把 AI 输出伪装成电气或制造认证。

## 目标流程

找相似开源工程并核对许可证 → 只读分析现有工程 → 生成带证据和风险的变更计划 → 用户确认 → 在副本中执行有限改动 → 用 CLI/API 保存、重开并核验 → 输出差异和验证报告。

当前本地原型已实现：只读文件扫描（相对路径、字节数、SHA-256）、工程快照差异、`.eprj3` manifest 文档路径和 UUID 关系核对、旧/重复备份副本歧义提示。

## 安全原则

1. 原工程先只读分析；任何修改都在副本/分支上进行，并保留原始快照。
2. 工程数据、BOM、网表和工具回读优先于截图与模型猜测。
3. 每个写入动作有明确目标、变更清单和回读核验；目标不唯一或输入不可信时停止写入。
4. 检查结果逐项报告为通过、失败、未知或未覆盖；不把 DRC、网表检查或模型推理夸大为完整硬件验证。
5. 引用外部工程时保留来源与许可证；遵守上游许可，不未经授权复制或再发布工程文件。

## 快速开始

要求 Node.js 20 或更新版本，不需安装 npm 依赖：

```bash
node --test
node src/cli.js scan /path/to/Project.eprj3 --out artifacts/scan.json
node src/cli.js analyze /path/to/Project.eprj3 --out artifacts/analysis.json
node src/cli.js diff artifacts/before.json artifacts/after.json
```

输出文件使用排他创建方式；已存在时会报错，不会覆盖。扫描不跟随符号链接。`analyze` 会检查 manifest 声明的原理图页/PCB/拼板文件路径、board/schematic UUID 关系，并对多个 `.eprj3`、旧 `.eprj2` 和逐字节重复文件组发出人工复核提示。

## 案例

- [案例 001：555 呼吸灯工程基线](docs/cases/001-reference-baseline.md)：官方格式校验读取结果。
- [案例 002：真实工程备份快照差异](docs/cases/002-snapshot-diff.md)：比较两份本地备份。
- [案例 003：混合备份副本歧义](docs/cases/003-backup-ambiguity.md)：清单引用、旧工程容器和重复文件检查。

验收目标、当前证据与未完成项见 [验收表](docs/acceptance.md)。项目不包含用户工程源文件，只保留分析摘要。

## 当前状态

- 已有 6 个 Node.js 单元测试通过；扫描和分析命令在两份真实本地工程备份上运行。
- 已完成 3 个可复现的结构/格式分析案例；案例不等同于真实设计功能验证。
- 已确认官方 `lceda-pro` v4.1.128.eafc08c8 对本地原理图记录流的格式校验结果：2398 records、0 errors、1 warning、1 info。
- 仍需实现相似开源工程搜索与许可证记录、证据化改版计划、用户确认后的副本编辑与 EDA 回读，以及真实演示视频。
- 公开仓库在比赛期间逐步建立；本机 Git 网络代理暂时阻止 fetch/push，代码通过 GitHub API 提交，后续需在可联网 Git 客户端核验连续克隆历史。
