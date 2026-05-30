# AA Paymaster Swap Hub — 项目 Prompt

## 项目简介

构建一个基于 ERC-4337 的 **Account Abstraction 智能合约钱包 + Paymaster + DEX Swap 中心 + 支付协议**，完整覆盖 Bitget 智能合约岗位的授权、Swap、支付三大核心逻辑，同时展示 L2 部署、安全审计和 AI 辅助开发能力。

本项目将作为 **黑客松项目** 写入简历，目标直指 Bitget 智能合约开发岗。

## 核心目标

1. 构建可直接部署的完整合约系统（非 Demo）
2. 每个模块附带高覆盖率测试（单元 + 模糊 + 不变量）
3. 自带安全审计（Slither + Foundry PoC）
4. 部署到 L2 测试网（Arbitrum 或 Optimism）
5. 产出高质量的 README 和演示资料

## 技术要点覆盖

| 岗位要求 | 项目对应 |
|---|---|
| Solidity 智能合约开发 | 全部模块使用 Solidity ^0.8.20 |
| 授权核心逻辑 | Session Key Manager + EIP-712 签名授权 |
| Swap 核心逻辑 | Limit Order Book + 流动性聚合 |
| 支付核心逻辑 | Payment Splitter + Streaming Payment |
| Account Abstraction | ERC-4337 Smart Wallet |
| Paymaster / Gas 优化 | VerifyingPaymaster + TokenPaymaster |
| 合约安全性 | Slither 分析 + PoC 复现 + 不变量测试 |
| L2 扩容 | 部署到 Arbitrum/Optimism |
| AI 开发实践 | Claude 驱动的全流程开发和优化 |
| 安全审计知识 | 独立的安全审计报告 |
| 开源项目经验 | GitHub 开源，含完整文档和测试 |

## 开发阶段

### Phase 1: 项目骨架与钱包
- 初始化 Foundry 项目
- 实现 SmartWallet（ERC-4337 IAccount）
- 实现 SessionKeyManager
- 单元测试 + 模糊测试

### Phase 2: Paymaster
- 实现 VerifyingPaymaster
- 实现 TokenPaymaster（ERC-20 代 Gas）
- 组合测试：Wallet + Paymaster

### Phase 3: DEX Swap
- 实现 SwapHub（流动性聚合）
- 实现 LimitOrderBook
- UserOp + Swap 原子组合

### Phase 4: 支付协议
- 实现 PaymentSplitter
- 实现 StreamingPayment
- Session Key + Payment 组合

### Phase 5: 安全审计
- Slither 全合约静态分析
- Foundry PoC 复现关键漏洞
- 不变量测试
- 输出审计报告

### Phase 6: 部署与展示
- 部署到 Arbitrum/Optimism 测试网
- 撰写 README
- 输出演示材料

## 启动指令

开始 Phase 1：
```
cd aa-paymaster-swap-hub
forge init --no-commit
```

## 注意

- 不要提交任何私钥或 API Key
- AI 生成的代码需要经过人工审核
- 优先保证核心功能完整，再考虑拓展