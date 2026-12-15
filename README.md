# Gasline
[打开 Solidity 断点分析器](https://brandonwilliams33.github.io/gasline/)

在浏览器中导入单文件合约，点击行号设置断点，选择函数，输入 JSON 参数数组并运行。无需钱包或 RPC。源码和参数仅在当前浏览器中处理。

使用 solc 0.8.30、Cancun 和 EthereumJS VM，关闭优化。每次调用重新部署。根据运行时代码的 source map 将指令位置映射到 UTF-8 源码行。仅追踪顶层调用的单行映射，连续同一行合并。每次命中记录指令执行前的 gasLeft，按执行顺序相减。区间可能包含其他语句和内部调用。仅显示前 500 个命中，超时 30 秒。执行消耗不含部署、交易基础费和退款。

## 本地构建
运行 `npm ci` 和 `sh build.sh`，用 `python3 -m http.server -d docs` 预览。Pages 使用 main 分支 docs 目录。
