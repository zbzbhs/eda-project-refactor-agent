# 案例 001：555 呼吸灯工程基线

本案例只读检查一份本地嘉立创EDA专业版 `.eprj3` 工程及其原理图记录流，用来固定项目的首个验收基线。源文件不进入仓库；复现者提供自己的工程路径。

## 输入

本机示例工程：`D:/jlcsai/555-breathing-led/backup-v1/BreathingLED555`。

清单 `BreathingLED555.eprj3` 中包含 1 个 schematic、1 个 PCB 和 1 个 panel；原理图记录位于 `sch/Schematic1_1/P1.esch2`，文件为 723486 bytes、2398 条记录。项目说明为 “555 breathing LED with Type-C Li-ion charging”。

## 实际执行

```text
lceda-pro format validate --file D:/jlcsai/555-breathing-led/backup-v1/BreathingLED555/sch/Schematic1_1/P1.esch2 --lenient --max-problems 5
```

嘉立创EDA专业版 `lceda-pro` v4.1.128.eafc08c8 实际结果：`value.ok=true`，错误 0、警告 1、提示 1。警告 `COMPANION_MISSING`：SCH_PAGE 文档段缺少 CANVAS，编辑器将用默认画布配置。提示 `REF_UNVERIFIABLE`：META.schematic 引用的 schematic 文档不在这个单文件输入中，单文件校验器无法核实该跨文件引用。

## 当前判定

- **通过：** 输入能作为多文档 EPRJ3 source stream 解析；记录数、文档类型和问题级别均可由工具返回。
- **带警告：** 缺少 CANVAS companion。
- **未知：** 单靠这一文件无法验证工程内跨文档引用；也没有据此证明电气功能、PCB 制造性或实物行为。
- **源文件改动：** 未进行写操作；该次 CLI 调用是格式验证。

## 后续复现标准

把命令中的路径换成自己工程中完整的 `.esch2` 文件，运行同一版本的官方 CLI；保存完整 JSON 输出，逐项记录 `value.ok`、summary 和 problems。此案例暂不能称为改版案例：还需确定需求并另做副本上的真实改动与回读。
