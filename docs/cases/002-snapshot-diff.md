# 案例 002：比较真实工程备份

对本地 `555-breathing-led` 的两个已有备份生成只读扫描报告，再比较相对路径及 SHA-256。案例运行产物保存在本地 `artifacts/`，仓库不包含用户工程文件。

## 运行命令

在 Node.js 20+ 环境与仓库根目录执行：

```text
node src/cli.js scan D:/jlcsai/555-breathing-led/backup-v1/BreathingLED555 --out artifacts/baseline-scan.json
node src/cli.js scan D:/jlcsai/555-breathing-led/backup-v2-broken --out artifacts/broken-scan.json
node src/cli.js diff artifacts/baseline-scan.json artifacts/broken-scan.json
```

实际开发环境为 Windows、Node.js v24.18.0。`scan` 以只读方式为每个文件生成相对路径、字节数和 SHA-256；`diff` 根据相对路径与哈希输出差异。报告使用排他创建模式，若输出文件已存在会报错，避免静默覆盖。

## 实际观察

差异输出中 `changed` 包含 `BreathingLED555.eprj3` 与 `pcb/PCB1.epcb2`；原理图从 `sch/Schematic1_1/` 移到 `sch/Schematic1/`，差异列表显示新增/删除路径；第二个备份另含 `.eprj2` 与 `disk-leftover/` 的旧副本。扫描器如实显示文件变化，不推断它们的设计含义。

## 预期与判定

- 同一路径且哈希相同：unchanged。
- 新路径：added；消失路径：removed；同路径哈希变化：changed。
- **通过：** 两份真实目录成功产生扫描和差异报告，源工程没有被扫描命令写入。
- **未知：** 工程清单与引用关系是否完整、第二份备份是否能被编辑器打开、以及其电气和制造状态；需另用官方 EDA 工具回读。

注意：该案例运行路径是当前机器的本地路径示例；其他用户应替换为自己两个工程快照的路径。
