# 🚀 飞机大战 (Cocos Creator Demo)

基于 **Cocos Creator 3.8.8** 的俯视角 Boss Rush 飞机大战，纯代码驱动，图片/音效可选替换。

## 🎬 演示

![演示动画](assets/preview/演示.gif)

▶ [下载完整演示视频](assets/preview/演示.mp4)

| 标题界面 | 游戏画面 |
|---------|---------|
| ![标题界面](assets/preview/标题界面.png) | ![游戏画面](assets/preview/游戏画面.png) |

| 胜利画面 | 失败画面 |
|---------|---------|
| ![胜利画面](assets/preview/胜利画面.png) | ![失败画面](assets/preview/失败画面.png) |

## 🎮 游戏功能

### 操作方式
| 操作 | 说明 |
|------|------|
| 方向键 / WASD | 移动飞机 |
| 鼠标按住拖动 / 触摸 | 飞机跟随光标/手指 |
| ESC | 暂停/继续（游戏中）/ 返回主菜单（结束画面） |
| 空格 | 开始游戏 / 重新开始 |
| ← → | 暂停时调节音量 |

### 核心系统
| 系统 | 说明 |
|------|------|
| **Boss 系统** | 3 个 Boss，每 30s 出现一个，各有不同弹幕模式和移动方式 |
| **3 阶段敌人** | 普通敌机(HP3) → 缓慢扇形(HP8) → 弧线小型(HP1)，随 Boss 死亡阶段累积出现 |
| **玩家 HP** | 初始 3 心，击败 Boss 上限 +1，受伤 0.5s 无敌闪烁 |
| **道具系统** | 🔷 蓝（子弹排数）· 🔴 红（子弹尺寸+威力）· 💗 爱心（回血） |
| **星空背景** | 星星向后流动 + 碎石随阶段增加 |
| **爆炸特效** | 粒子扩散爆炸效果 |
| **Boss 受击** | 上下震动反馈 |
| **屏幕适配** | 动态屏幕尺寸 + 速度等比缩放 |

### Boss 详情
| Boss | 出现 | HP | 移动 | 弹幕 | 击败效果 |
|------|------|-----|------|------|---------|
| Boss 1 | 30s | 30 | 上半区水平 | 平行多排 | 掉落红道具+爱心，HP上限+1 |
| Boss 2 | 60s | 75 | 上半区水平 | 扇形散射 | 掉落红道具+爱心，HP上限+1 |
| Boss 3 | 90s | 160 | 斜向反弹 | 平行+散射反弹 | 掉落红道具+爱心，HP上限+1，胜利 |

### 音频
| 类型 | 说明 |
|------|------|
| BGM | 普通 + Boss 战自动切换 |
| SFX | 射击 / 爆炸 / Boss爆炸 / 受击 / 拾取道具 / 回血 / 胜利 / 失败 |

## 🏗️ 架构

```
assets/scripts/
├── Config.ts              # 所有可调参数（唯一入口）
├── MainScene.ts           # 场景搭建、全部 UI、事件绑定
├── GameManager.ts         # 核心逻辑：Boss 调度、3 阶段生成、碰撞、暂停
├── PlayerController.ts    # 输入（键盘+鼠标/触摸）、移动、多排射击、HP
├── EnemyController.ts     # 3 种敌机：移动、射击、HP
├── BossController.ts      # 3 种 Boss：移动、弹幕、血条、受击动画
├── BulletController.ts    # 子弹：直线/角度/反弹 3 模式、威力
├── PowerUpController.ts   # 3 种道具：下落、存活计时
├── AudioManager.ts        # BGM + SFX：预加载、切换、音量
├── ExplosionEffect.ts     # 粒子爆炸特效
└── StarFieldController.ts # 星空背景 + 碎石
```

## 🚀 快速开始

1. 用 **Cocos Creator 3.8.x** 打开项目根目录
2. 点击编辑器顶部的 **运行** 按钮即可预览

### 添加图片（可选）

将 PNG 放入 `assets/resources/textures/`：

| 文件名 | 对应角色 |
|--------|---------|
| `player.png` | 玩家飞机 |
| `enemy_normal.png` / `enemy_slow.png` / `enemy_arc.png` | 3 种敌机 |
| `boss1.png` / `boss2.png` / `boss3.png` | 3 个 Boss |
| `bullet_player.png` / `bullet_enemy.png` | 子弹 |
| `powerup_blue.png` / `powerup_red.png` / `powerup_heart.png` | 道具 |

放入后自动替换 Graphics 绘制，不放也能正常运行。

### 添加音效（可选）

将 MP3 放入 `assets/resources/sounds/`：

| 文件名 | 用途 |
|--------|------|
| `bgm.mp3` / `boss_bgm.mp3` | 背景音乐 |
| `explosion.mp3` / `boss_explosion.mp3` | 爆炸 |
| `shoot.mp3` | 射击 |
| `player_hurt.mp3` | 玩家受伤 |
| `powerup_pickup.mp3` / `heal.mp3` | 拾取道具 / 回血 |
| `win.mp3` / `lose.mp3` | 胜利 / 失败 |

## ⚙️ 参数调节

所有参数集中在 [Config.ts](assets/scripts/Config.ts)，修改后重新运行即可生效：

- 敌机/Boss 血量、速度、射击间隔
- 子弹速度、威力、排数
- 道具掉落时机、概率、叠加上限
- 难度递增范围
- 玩家 HP、无敌时间
- 音效/音乐音量
- 敌机阶段生成频率

## 🛠️ 技术栈

- **引擎**: Cocos Creator 3.8.8
- **语言**: TypeScript
- **渲染**: Graphics API + Sprite（可选）
- **音频**: AudioSource + playOneShot
