# 模块索引

> 本文档是《采蘑菇的小姑娘》游戏架构的总索引，帮助开发者快速找到需要的模块文档。

---

## 模块关系图

见上方可视化图表：游戏模块架构索引图

---

## 模块列表

| 编号 | 模块名称 | 文件 | 职责一句话 |
|------|----------|------|-----------|
| 01 | 世界观与叙事 | [01-world-setting.md](modules/01-world-setting.md) | 背景故事、角色设定、游戏目标 |
| 02 | 探索与关卡 | [02-exploration.md](modules/02-exploration.md) | 地图移动、关卡设计、收集点分布 |
| 03 | 角色与状态 | [03-character.md](modules/03-character.md) | 血量、移动、状态效果、关卡继承 |
| 04 | 收集与图鉴 | [04-collection.md](modules/04-collection.md) | 蘑菇采集、宝箱、金币、图鉴解锁 |
| 05 | 背包与物品 | [05-inventory.md](modules/05-inventory.md) | 快捷栏、背篓、物品使用、容量管理 |
| 06 | 烹饪合成系统 | [06-cooking.md](modules/06-cooking.md) | 烹饪+合成=同一系统：回血食物制作与升级 |
| 07 | 炼金与对战系统 | [07-alchemy.md](modules/07-alchemy.md) | 防护道具 + 对战（驱赶/削弱/消灭敌人）|
| 08 | NPC 与事件 | [08-npc-events.md](modules/08-npc-events.md) | NPC 对话、任务、随机事件、商人交易 |
| 09 | 环境与危险 | [09-environment.md](modules/09-environment.md) | 天气系统、危险区域、环境交互 |

---

## 核心文档

| 文档 | 说明 |
|------|------|
| [game-architecture.md](game-architecture.md) | 总体技术架构（代码结构、数据流、分层边界）|
| [mushroom-bestiary.md](mushroom-bestiary.md) | 云南菌菇图鉴（20 种真实菌菇 + 游戏设计）|

---

## 阅读顺序建议

**新手开发者**：
1. 先读 [01-world-setting.md](modules/01-world-setting.md) 了解游戏背景
2. 再读 [02-exploration.md](modules/02-exploration.md) 了解关卡怎么设计
3. 然后读 [03-character.md](modules/03-character.md) 了解角色系统
4. 按需查阅其他模块

**内容设计师**：
1. [mushroom-bestiary.md](mushroom-bestiary.md) —— 蘑菇图鉴
2. [02-exploration.md](modules/02-exploration.md) —— 关卡数据格式
3. [04-collection.md](modules/04-collection.md) —— 收集物设计
4. [08-npc-events.md](modules/08-npc-events.md) —— NPC 对话和任务

**程序开发者**：
1. [game-architecture.md](game-architecture.md) —— 技术架构总览
2. 按需查阅各模块的数据格式和接口

---

## 模块间依赖关系

```
玩家输入
    ↓
玩法内核（状态/规则/命令）
    ↓
┌─────────────────────────────────────┐
│  01 世界观  │  02 探索  │  03 角色  │  09 环境  │
│     ↓      │     ↓     │     ↓    │     ↓     │
│  08 NPC    │  04 收集  │  05 背包  │  07 炼金  │
│            │     ↓     │     ↓    │           │
│            │  06 烹饪  │           │           │
└─────────────────────────────────────┘
    ↓
内容数据层（JSON 配置）
    ↓
表现层（3D 渲染 / UI / 动画）
```

---

## 快速查找

**我想改蘑菇的属性** → [mushroom-bestiary.md](mushroom-bestiary.md)

**我想加一个新关卡** → [02-exploration.md](modules/02-exploration.md)

**我想调整血量规则** → [03-character.md](modules/03-character.md)

**我想加一个新配方** → [06-cooking.md](modules/06-cooking.md)

**我想加一个新道具** → [07-alchemy.md](modules/07-alchemy.md)

**我想加一个新 NPC** → [08-npc-events.md](modules/08-npc-events.md)

**我想改天气效果** → [09-environment.md](modules/09-environment.md)

**我想改背包容量** → [05-inventory.md](modules/05-inventory.md)
