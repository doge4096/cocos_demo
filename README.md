# 🚀 飞机大战 (Cocos Creator Demo)

基于 **Cocos Creator 3.8.8** 的俯视角飞机大战小游戏，纯代码驱动，无外部图片依赖。

## 🎮 游戏功能

| 功能 | 说明 |
|------|------|
| **玩家控制** | 方向键 / WASD 控制飞机移动，自动射击 |
| **敌机系统** | 从顶部随机位置生成，向下移动并自动射击 |
| **碰撞检测** | AABB 包围盒检测（玩家子弹↔敌机、敌机子弹↔玩家、机体碰撞） |
| **分数系统** | 击毁敌机 +10 分，左上角实时显示 |
| **难度递增** | 随游戏时间逐步加快敌机生成频率、移动速度、子弹速度、射击频率 |
| **道具系统** | 🔷 蓝色菱形（射速提升，最多 3 层） · 🔴 红色圆形（子弹变大，最多 2 层） |
| **暂停/音量** | ESC 暂停，← → 调节背景音乐音量 |
| **游戏结束** | 死亡后显示最终分数，按空格重新开始 |

## 🏗️ 实现方法

### 架构总览

```
assets/scripts/
├── Config.ts              # 所有可调参数（唯一入口）
├── MainScene.ts           # 场景搭建、UI 创建、事件绑定
├── GameManager.ts         # 核心逻辑：生成、碰撞、难度、暂停
├── PlayerController.ts    # 玩家输入、移动、射击、道具叠加
├── EnemyController.ts     # 敌机移动、射击、出界销毁
├── BulletController.ts    # 子弹移动、出界销毁、动态尺寸
├── PowerUpController.ts   # 道具下落、存活计时、类型标记
└── AudioManager.ts        # BGM 播放/暂停、音量调节（单例模式）
```

### 关键技术点

- **纯代码绘制** — 所有实体（玩家、敌机、子弹、道具）均使用 `Graphics` API 绘制，无需预制体（prefab）或外部图片资源
- **AABB 碰撞检测** — 用包围盒（Axis-Aligned Bounding Box）做碰撞判断，简单高效
- **难度曲线** — 所有参数在 `Config.ts` 中集中管理，通过 `lerp()` 根据游戏运行时间线性插值
- **道具叠加机制** — 通过 `fireRateMultiplier` 和 `bulletScaleMultiplier` 实现层数叠加，直接修改射击间隔和子弹尺寸
- **AudioManager 单例** — 全局管理背景音乐播放、暂停和音量调节
- **BulletController 显式初始化** — 使用 `init()` 模式在子弹创建后设置属性，避免 `onLoad` 中属性未赋值的问题

## 🚀 快速开始

1. 用 **Cocos Creator 3.8.x** 打开项目根目录
2. 在编辑器中打开 `assets/scenes/main.scene` 场景
3. 点击编辑器顶部的 **运行** 按钮即可预览

> 💡 如需添加背景音乐，在编辑器中选中 `AudioManager` 节点，将 MP3 文件拖入 `bgmClip` 属性即可。

## ⚙️ 参数调节

所有游戏参数集中在 [Config.ts](assets/scripts/Config.ts)，修改后立即生效：

- 敌机生成间隔 / 移动速度
- 子弹飞行速度
- 敌机射击间隔
- 道具掉落概率 / 存活时间
- 难度递增范围（起始值 → 最大值）

## 🛠️ 技术栈

- **引擎**: Cocos Creator 3.8.8
- **语言**: TypeScript
- **渲染**: Graphics API（2D 绘图）
- **音频**: AudioSource 组件
