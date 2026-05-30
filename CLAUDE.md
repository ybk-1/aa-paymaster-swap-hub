# AA Paymaster Swap Hub 项目tent": "# AA Paymaster Swap Hub 项目指南

## 项目概述

基于 ERC-4337 的智能合约钱包 + Paymaster + DEX Swap 中心，部署在 L2（Arbitrum/Optimism）。
本项目将作为 Bitget 智能合约岗位的核心简历项目和黑客松项目。

## 技术栈

- **智能合约语言**: Solidity（Foundry 框架）
- **测试**: Foundry（单元测试 + 模糊测试 + 不变性测试）
- **部署目标**: Arbitrum / Optimism（L2）
- **安全分析**: Slither + Foundry PoC
- **AI 辅助**: 使用 Claude 进行代码生成、优化与审计

## 项目架构

### 模块一：ERC-4337 智能合约钱包（Account Abstraction）

- 实现 IAccount 接口（验证逻辑）
- Session Key 授权机制（非 EOA 授权模式）
- 批量交易执行（UserOp 合并）
- 参考标准：ERC-4337, ERC-6900

### 模块二：Paymaster

- 实现 IPaymaster 接口
- Verifying Paymaster（签名验证）
- Token Paymaster（使用 ERC-20 代币支付 Gas）
- Gas 费估算与补贴逻辑
- 参考标准：ERC-4337

### 模块三：DEX Swap 中心

- Limit Order Book（链上限价单）
- 流动性聚合（模拟 Uniswap V3 兑换路径）
- 支持 ERC-4337 UserOp 的原子化交易
- Swap + Paymaster 组合（一次 UserOp 完成兑换 + Gas 支付）

### 模块四：Payment Splitter 支付协议

- 多方支付分账（按比例 / 固定金额）
- 基于 Session Key 的自动支付授权
- 流式支付（Streaming Payment，参考 Superfluid 模型简化版）
- 一次签名多笔支付（EIP-712）

### 模块五：安全审计（自带）

- 对全部合约进行 Slither 静态分析
- Foundry PoC 复现常见漏洞场景（重入、预言机、权限）
- 不变量测试（Invariant Testing）
- 输出审计报告

### 加分模块（可选，在核心模块完成后）

- 将核心逻辑用 Move 语言移植到 Sui
- 跨链消息（LayerZero / CCIP 集成）

## 开发规范

### 编码规范

- Solidity 版本：^0.8.20
- 使用 `forge` 进行编译 / 测试 / 部署
- 合约命名：`NounVerb`（如 `SessionKeyManager`、`TokenPaymaster`）
- 接口命名：`I` 前缀（如 `ISwapHub`、`IPaymentSplitter`）
- 测试命名：`test_FuncName_Scenario`（如 `test_swap_WithInsufficientBalance_ShouldRevert`）
- **必须为每个合约编写**：单元测试 + 模糊测试 + 不变性测试

### 安全规范（绝对禁止）

- **禁止将任何私钥、助记词、API Key 写入文件或代码**
- 所有配置文件使用 `.env` 并通过 `.gitignore` 排除
- 合约中禁止使用 `tx.origin` 进行授权判断
- 外部调用必须遵循 Checks-Effects-Interactions 模式
- 使用 OpenZeppelin 的 `ReentrancyGuard` / `Pausable` / `Ownable`
- 权限控制使用 `AccessControl`，不使用单 `owner` 模式

### AI 辅助实践

- 使用 AI 助手进行代码生成、重构和优化
- 每次 AI 交互前先明确输出目标（合约 / 测试 / 分析）
- AI 生成的代码必须经过人工 Code Review
- 利用 AI 辅助编写 PoC 和攻击路径分析

### 工作流程

1. Fork 项目 → 开发功能分支
2. 编写合约 → 单元测试（Forge）
3. 模糊测试 + 不变量测试
4. Slither 静态分析
5. 安全 PoC 验证关键漏洞
6. 部署到测试网
7. 撰写 README 和演示

## 项目结构

```
aa-paymaster-swap-hub/
├── src/
│   ├── account/           # ERC-4337 钱包
│   │   ├── SmartWallet.sol
│   │   └── SessionKeyManager.sol
│   ├── paymaster/         # Paymaster 实现
│   │   ├── VerifyingPaymaster.sol
│   │   └── TokenPaymaster.sol
│   ├── swap/              # DEX Swap
│   │   ├── SwapHub.sol
│   │   └── LimitOrderBook.sol
│   └── payment/           # 支付协议
│       ├── PaymentSplitter.sol
│       └── StreamingPayment.sol
├── test/
│   ├── account/
│   ├── paymaster/
│   ├── swap/
│   └── payment/
├── script/
│   └── Deploy.s.sol
├── lib/                   # Git submodules
│   ├── forge-std/
│   ├── openzeppelin-contracts/
│   └── account-abstraction/
├── security/              # 安全审计报告
│   └── audit-report.md
├── foundry.toml
├── .env.example
├── CLAUDE.md
└── README.md
```

## 重要参考链接

- ERC-4337 标准：https://eips.ethereum.org/EIPS/eip-4337
- ERC-6900 模块化钱包：https://eips.ethereum.org/EIPS/eip-6900
- Foundry Book：https://book.getfoundry.sh/
- OpenZeppelin Contracts：https://docs.openzeppelin.com/contracts
- account-abstraction 参考实现：https://github.com/eth-infinitism/account-abstraction
- Slither：https://github.com/crytic/slither
"
}