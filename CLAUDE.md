# AA Paymaster Swap Hub 项目指南

## 项目概述

基于 ERC-4337 的智能合约钱包 + Paymaster + DEX Swap 中心，部署在 L2。
目标是 Bitget 智能合约岗位的核心简历项目和黑客松项目。

## 技术栈

- **智能合约语言**: Solidity ^0.8.28（Foundry 框架）
- **测试**: Foundry（单元测试 + 模糊测试 + 不变性测试）
- **部署目标**: Arbitrum / Optimism（L2）
- **安全分析**: Slither + Foundry PoC
- **AI 辅助**: 使用 Claude 进行代码生成、优化与审计

## 常用命令

```bash
# 编译
forge build

# 运行所有测试（详细模式）
forge test -vv

# 运行特定测试
forge test --match-contract SmartWalletTest -vv

# 运行特定测试方法
forge test --match-test test_SessionKey_FullFlow -vv

# 测试覆盖率（gas 报告）
forge snapshot

# 本地节点
anvil

# 部署
forge script script/Deploy.s.sol --rpc-url $RPC_URL --broadcast

# 验证合约
forge verify-contract <address> src/account/SmartWallet.sol:SmartWallet --chain <chain>
```

## 项目结构

```
aa-paymaster-swap-hub/
├── src/
│   ├── account/
│   │   ├── SmartWallet.sol          # ERC-4337 钱包（UUPS 可升级）
│   │   └── SessionKeyManager.sol    # Session Key 授权（EIP-712）
│   ├── paymaster/
│   │   ├── VerifyingPaymaster.sol   # 签名验证 Paymaster
│   │   └── TokenPaymaster.sol       # ERC-20 代币付 Gas
│   ├── swap/
│   │   ├── SwapHub.sol             # DEX 聚合路由
│   │   └── LimitOrderBook.sol       # 链上限价单
│   ├── payment/
│   │   ├── PaymentSplitter.sol      # 多方支付分账
│   │   └── StreamingPayment.sol     # 流式支付
│   └── interfaces/
│       └── ISessionKeyManager.sol
├── test/
│   ├── SmartWalletTest.t.sol       # 17 个核心测试
│   └── SwapPaymentTest.t.sol       # Swap + Payment 测试
├── script/
│   ├── Deploy.s.sol                # 全系统部署
│   └── DeployWallet.s.sol          # 单钱包部署
├── security/
│   └── audit-report.md             # 安全审计报告
├── foundry.toml
├── .env.example
├── CLAUDE.md
├── PROMPT.md
└── README.md
```

## 合约说明

### SmartWallet

ERC-4337 兼容的智能合约钱包。
- 实现 IAccount 接口
- 支持 EOA owner 签名验证
- 支持 Session Key 委托验证
- UUPS 可升级模式
- 单笔和批量交易执行

### SessionKeyManager

Session Key 授权管理。
- EIP-712 类型签名创建 session key
- 时间限制（validAfter / validUntil）
- 调用目标白名单
- 函数选择器白名单
- 单笔交易价值上限
- Owner 可随时撤销

### VerifyingPaymaster

签名验证式 Paymaster。
- EIP-712 签名授权赞助 gas
- 可配置签名密钥
- 继承 BasePaymaster 的押金和提现

### TokenPaymaster

ERC-20 代币付 Gas。
- 用户用 ERC-20 代币支付 gas 费用
- 可配置代币价格
- postOp 阶段结算

### SwapHub

DEX 兑换聚合器。
- 对接 Uniswap V3 风格路由器
- 支持用户直接兑换和钱包内兑换
- 滑点保护

### LimitOrderBook

链上限价单簿。
- EIP-712 签名创建订单
- 支持部分成交
- Maker 可取消订单

### PaymentSplitter

多方支付分账。
- 按比例模式（basis points）
- 固定金额模式
- 拉取式申领（pull-based）
- 支持 ETH 和 ERC-20

### StreamingPayment

流式支付。
- 每秒持续流式转账
- 实时累计计算
- 接收方可随时提取
- 发送方可取消并获得剩余退款

## 测试规范

- 测试命名：`test_FuncName_Scenario`
- 覆盖：正常路径 + 边界情况 + 错误路径
- 合约测试必须测试：初始化、权限控制、核心功能、安全边界

## 安全规范（绝对禁止）

- **禁止将任何私钥、助记词、API Key 写入文件或代码**
- 使用 .env 文件并通过 .gitignore 排除
- 外部调用遵循 Checks-Effects-Interactions 模式

## 开发流程

1. 确定功能需求
2. 编写合约代码
3. 编写测试（单元 + 模糊 + 不变量）
4. forge build + forge test
5. Slither 静态分析
6. 安全 PoC 验证
7. 部署到测试网
8. 更新文档
